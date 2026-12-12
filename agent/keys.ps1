<#
  Keyboard and mouse agent for the gaming PC: tells the hub which keys and mouse buttons are held, so the
  keys overlay can light them up. It only reports while Rocket League is the focused window; alt-tabbed
  (chat, browser, password fields) it sends nothing. Mouse movement is never read, only buttons and the wheel.

  Cost: one key-state check per input every ~10 ms on a background loop, plus a mouse hook that only
  notes wheel ticks. Well under 1% of one core; messages go out only when something changes.

  Run with Windows PowerShell 5.1:
    powershell -NoProfile -ExecutionPolicy Bypass -File agent\keys.ps1 -Hub http://<linux-box>:8787
  Options:
    -Token <HUB_TOKEN>  if the hub has one
    -NoWheel            skip the mouse hook (wheel up/down then never light up)
    -AnyWindow          report even when Rocket League is not focused (for testing only)
    -DryRun             print the held keys instead of sending them
#>
param(
  [string]$Hub = "http://127.0.0.1:8787",
  [string]$Token = "",
  [switch]$NoWheel,
  [switch]$AnyWindow,
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Net.WebSockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class KeysAgent {
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vKey);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int idHook, HookProc fn, IntPtr hMod, uint threadId);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int code, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern int GetMessage(out MSG msg, IntPtr hWnd, uint min, uint max);
  [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string name);

  delegate IntPtr HookProc(int code, IntPtr w, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public int x; public int y; }
  [StructLayout(LayoutKind.Sequential)] struct MSLLHOOKSTRUCT { public int x; public int y; public uint mouseData; public uint flags; public uint time; public IntPtr extra; }

  static readonly string[] Names;
  static readonly int[] Codes;
  static readonly Stopwatch Clock = Stopwatch.StartNew();
  static long wheelUpUntil = -1, wheelDownUntil = -1;
  static HookProc hookRef; // kept alive: the hook must not be garbage collected
  static volatile bool stop;
  static IntPtr lastHwnd = IntPtr.Zero;
  static bool lastIsGame;

  static KeysAgent() {
    var map = new List<KeyValuePair<string, int>>();
    for (char c = 'A'; c <= 'Z'; c++) map.Add(new KeyValuePair<string, int>(c.ToString(), c));
    for (char c = '0'; c <= '9'; c++) map.Add(new KeyValuePair<string, int>("D" + c, c));
    string[] n = { "Space", "Tab", "CapsLock", "LShift", "RShift", "LCtrl", "RCtrl", "LAlt", "Backspace", "Enter", "Left", "Up", "Right", "Down", "MouseLeft", "MouseRight", "MouseMiddle", "Mouse4", "Mouse5" };
    int[] v = { 0x20, 0x09, 0x14, 0xA0, 0xA1, 0xA2, 0xA3, 0xA4, 0x08, 0x0D, 0x25, 0x26, 0x27, 0x28, 0x01, 0x02, 0x04, 0x05, 0x06 };
    for (int i = 0; i < n.Length; i++) map.Add(new KeyValuePair<string, int>(n[i], v[i]));
    Names = new string[map.Count]; Codes = new int[map.Count];
    for (int i = 0; i < map.Count; i++) { Names[i] = map[i].Key; Codes[i] = map[i].Value; }
  }

  static bool GameFocused() {
    IntPtr h = GetForegroundWindow();
    if (h == lastHwnd) return lastIsGame;
    lastHwnd = h;
    lastIsGame = false;
    try {
      uint pid; GetWindowThreadProcessId(h, out pid);
      lastIsGame = Process.GetProcessById((int)pid).ProcessName.Equals("RocketLeague", StringComparison.OrdinalIgnoreCase);
    } catch { }
    return lastIsGame;
  }

  /** the held inputs as "W,Space,MouseLeft"; empty when the game is not focused */
  public static string Held(bool anyWindow) {
    if (!anyWindow && !GameFocused()) return "";
    var sb = new StringBuilder();
    for (int i = 0; i < Codes.Length; i++) {
      if ((GetAsyncKeyState(Codes[i]) & 0x8000) == 0) continue;
      if (sb.Length > 0) sb.Append(',');
      sb.Append(Names[i]);
    }
    long now = Clock.ElapsedMilliseconds;
    if (now < Interlocked.Read(ref wheelUpUntil)) { if (sb.Length > 0) sb.Append(','); sb.Append("WheelUp"); }
    if (now < Interlocked.Read(ref wheelDownUntil)) { if (sb.Length > 0) sb.Append(','); sb.Append("WheelDown"); }
    return sb.ToString();
  }

  /** a low-level mouse hook that only notes wheel ticks (a tick shows as held for 150 ms) */
  public static void StartWheel() {
    var t = new Thread(() => {
      hookRef = (code, w, l) => {
        if (code >= 0 && w.ToInt32() == 0x020A) {
          var data = (MSLLHOOKSTRUCT)Marshal.PtrToStructure(l, typeof(MSLLHOOKSTRUCT));
          short delta = (short)((data.mouseData >> 16) & 0xFFFF);
          long until = Clock.ElapsedMilliseconds + 150;
          if (delta > 0) Interlocked.Exchange(ref wheelUpUntil, until);
          else if (delta < 0) Interlocked.Exchange(ref wheelDownUntil, until);
        }
        return CallNextHookEx(IntPtr.Zero, code, w, l);
      };
      SetWindowsHookEx(14, hookRef, GetModuleHandle(null), 0);
      MSG msg;
      while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) { }
    });
    t.IsBackground = true;
    t.Start();
  }

  static void Send(ClientWebSocket ws, string text) {
    var bytes = Encoding.UTF8.GetBytes(text);
    ws.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None).Wait(3000);
  }

  public static void Run(string url, bool anyWindow, bool dryRun) {
    Console.CancelKeyPress += (s, e) => { stop = true; e.Cancel = true; };
    if (dryRun) {
      string shown = null;
      while (!stop) {
        string held = Held(anyWindow);
        if (held != shown) { Console.WriteLine(held.Length > 0 ? held : "(nothing)"); shown = held; }
        Thread.Sleep(10);
      }
      return;
    }
    while (!stop) {
      try {
        using (var ws = new ClientWebSocket()) {
          ws.ConnectAsync(new Uri(url), CancellationToken.None).Wait(5000);
          if (ws.State != WebSocketState.Open) throw new Exception("could not connect");
          Console.WriteLine("connected to the hub");
          // drain the socket so close frames and pings are handled
          var drain = new Thread(() => {
            var buf = new ArraySegment<byte>(new byte[256]);
            try { while (ws.State == WebSocketState.Open) ws.ReceiveAsync(buf, CancellationToken.None).Wait(); } catch { }
          });
          drain.IsBackground = true;
          drain.Start();
          string last = null;
          long lastSent = 0;
          while (!stop && ws.State == WebSocketState.Open) {
            string held = Held(anyWindow);
            long now = Clock.ElapsedMilliseconds;
            // on every change, and every 2 s as a heartbeat
            if (held != last || now - lastSent > 2000) { Send(ws, held); last = held; lastSent = now; }
            Thread.Sleep(10);
          }
        }
      } catch (Exception e) {
        Console.WriteLine("hub unreachable (" + e.GetBaseException().Message + "), retrying in 3 s");
      }
      if (!stop) Thread.Sleep(3000);
    }
  }
}
"@

$ws = $Hub -replace '^http', 'ws'
$url = "$($ws.TrimEnd('/'))/agent/keys"
if ($Token) { $url += "?token=$([Uri]::EscapeDataString($Token))" }

if (-not $NoWheel) { [KeysAgent]::StartWheel() }
if ($DryRun) { Write-Host "keys agent, dry run (Ctrl+C to stop)" }
else { Write-Host "keys agent -> $Hub (Ctrl+C to stop)" }
if (-not $AnyWindow) { Write-Host "reports only while Rocket League is the focused window" }
[KeysAgent]::Run($url, $AnyWindow.IsPresent, $DryRun.IsPresent)
