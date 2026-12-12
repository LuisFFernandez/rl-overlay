/* Keys overlay: draws the left half of a keyboard and a mouse, lights what the PC agent says is held,
   and prints what each bound key does when the tablet expands it. Live from the hub's websocket;
   keys.html?demo plays a sample run (&expanded starts big, &preview adds the game screenshot). */
(() => {
  "use strict";
  const { ACTIONS, KEYS, isMouse } = window.KEYMAP;
  const STAGE_W = 1920, STAGE_H = 1080;
  const $ = (s, r = document) => r.querySelector(s);
  const stage = $("#stage"), board = $("#board"), kb = $("#kb"), legend = $("#mouse-legend");

  const fit = () => stage.style.setProperty("--s", Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H));
  addEventListener("resize", fit);
  fit();

  /* the left half of a keyboard: where a KBM player's hand lives. [code, width in keys] */
  const LAYOUT = [
    [["D1"], ["D2"], ["D3"], ["D4"], ["D5"]],
    [["Tab", 1.5], ["Q"], ["W"], ["E"], ["R"], ["T"]],
    [["CapsLock", 1.75], ["A"], ["S"], ["D"], ["F"], ["G"]],
    [["LShift", 2.25], ["Z"], ["X"], ["C"], ["V"], ["B"]],
    [["LCtrl", 1.5], ["LAlt", 1.25], ["Space", 4.25]],
  ];
  const IN_LAYOUT = new Set(LAYOUT.flat().map(([c]) => c));

  function makeKey(code, w = 1) {
    const el = document.createElement("div");
    el.className = "key";
    el.dataset.code = code;
    if (w !== 1) el.style.setProperty("--w", w);
    const label = KEYS[code]?.label ?? code;
    if (label.length > 1) el.classList.add("wide");
    el.innerHTML = `<span class="cap"></span><span class="act"></span>`;
    el.firstChild.textContent = label;
    return el;
  }
  for (const row of LAYOUT) {
    const r = document.createElement("div");
    r.className = "kb-row";
    for (const [code, w] of row) r.append(makeKey(code, w));
    kb.append(r);
  }

  /* ---------------------------------------------------------------- binds */
  let binds = {};
  let down = new Set();
  const els = () => board.querySelectorAll("[data-code]");

  function applyBinds(next) {
    binds = next ?? {};
    const actionsOf = new Map();
    for (const a of ACTIONS) for (const code of binds[a.id] ?? []) {
      if (!actionsOf.has(code)) actionsOf.set(code, []);
      actionsOf.get(code).push(a.es);
    }
    // bound keys outside the drawn half get a row of their own
    kb.querySelector(".extra")?.remove();
    const extra = [...actionsOf.keys()].filter((c) => !IN_LAYOUT.has(c) && !isMouse(c) && KEYS[c]);
    if (extra.length) {
      const r = document.createElement("div");
      r.className = "kb-row extra";
      for (const c of extra) r.append(makeKey(c, KEYS[c].label.length > 2 ? 1.75 : 1));
      kb.append(r);
    }
    for (const el of els()) {
      const acts = actionsOf.get(el.dataset.code);
      el.classList.toggle("bound", Boolean(acts));
      const act = $(".act", el);
      if (act) act.textContent = acts ? acts.join(" · ") : "";
    }
    // mouse inputs are too small to print on, so the big view lists them under the mouse
    legend.innerHTML = "";
    for (const [code, acts] of actionsOf) {
      if (!isMouse(code)) continue;
      const li = document.createElement("li");
      li.dataset.code = code;
      li.innerHTML = "<b></b><span></span>";
      li.firstChild.textContent = KEYS[code]?.label ?? code;
      li.lastChild.textContent = acts.join(" · ");
      legend.append(li);
    }
    applyDown([...down]);
    place();
  }

  function applyDown(list) {
    down = new Set(list);
    for (const el of els()) el.classList.toggle("down", down.has(el.dataset.code));
  }

  /* the big view sits centred above the bottom edge; the transform keeps the corner as its origin */
  function place() {
    const scale = Number(getComputedStyle(board).getPropertyValue("--big")) || 1.3;
    const w = board.offsetWidth, left = board.offsetLeft;
    board.style.setProperty("--to-x", `${(STAGE_W - w * scale) / 2 - left}px`);
    board.style.setProperty("--to-y", "-40px");
  }

  let shown = false, online = false;
  function view({ show = true, expanded = false } = {}) {
    shown = show;
    board.classList.toggle("expanded", Boolean(expanded));
    visible();
  }
  function visible() {
    const on = shown && online;
    if (on) board.hidden = false;
    board.classList.toggle("off", !on);
    place();
  }

  /* ---------------------------------------------------------------- demo */
  const q = new URLSearchParams(location.search);
  if (q.has("demo")) {
    if (q.has("preview")) {
      document.body.classList.add("preview");
      document.body.style.backgroundImage = 'url("dev/preview-bg.webp")';
    }
    online = true;
    applyBinds({
      throttle: ["W"], reverse: ["S"], steerLeft: ["A"], steerRight: ["D"], jump: ["Space", "WheelDown"], boost: ["MouseLeft"],
      powerslide: ["LShift"], airRoll: ["LShift"], airRollLeft: ["Q"], airRollRight: ["E"], ballCam: ["F"], useItem: ["R"], scoreboard: ["Tab"],
    });
    view({ show: true, expanded: q.has("expanded") });
    const hold = q.get("hold");
    if (hold) applyDown(hold.split(","));
    else {
      // a little kickoff: hold W and boost, flip with the wheel, air roll, land and steer
      const script = [["W", "MouseLeft"], ["W", "MouseLeft", "WheelDown"], ["W", "MouseLeft"], ["W", "Space"], ["W", "LShift", "D"], ["W", "D"], ["W"], ["W", "F"], ["W", "A"], []];
      let i = 0;
      setInterval(() => applyDown(script[i++ % script.length]), 420);
    }
    return;
  }

  /* ---------------------------------------------------------------- live */
  const url = new URL("/ws", location.href);
  url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const on = {
    snapshot: (d) => {
      online = Boolean(d.keys?.online);
      applyBinds(d.settings?.keys?.binds);
      applyDown(d.keys?.down ?? []);
      view(d.settings?.keys);
    },
    settings: (d) => { applyBinds(d.keys?.binds); view(d.keys); },
    status: (d) => {
      online = Boolean(d.keys);
      if (!online) applyDown([]);
      visible();
    },
    keys: (d) => applyDown(d.down ?? []),
  };
  const connect = () => {
    const ws = new WebSocket(url);
    ws.onmessage = (e) => {
      try { const { t, d } = JSON.parse(e.data); on[t]?.(d); } catch (err) { console.warn("[hub]", err); }
    };
    ws.onclose = () => setTimeout(connect, 2000);
  };
  connect();
})();
