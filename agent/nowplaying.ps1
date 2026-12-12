<#
  Now-playing agent for the gaming PC. Reads Windows' system media session (the same one the volume
  flyout shows: Spotify, browsers, any player) and posts the current track to the hub.

  Run with Windows PowerShell 5.1 (powershell.exe, not pwsh: PowerShell 7 cannot load WinRT types):
    powershell -NoProfile -ExecutionPolicy Bypass -File agent\nowplaying.ps1 -Hub http://<linux-box>:8787
  Add -Token <HUB_TOKEN> if the hub has one. -DryRun prints instead of posting.
#>
param(
  [string]$Hub = "http://127.0.0.1:8787",
  [string]$Token = "",
  [int]$IntervalSeconds = 2,
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1

function Wait-Op($op, [Type]$type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  $null = $task.Wait(5000)
  if ($task.IsCompleted -and -not $task.IsFaulted) { return $task.Result }
  return $null
}

$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
$manager = Wait-Op ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
if (-not $manager) { throw "Windows media session manager is not available." }

function Get-Art($props) {
  if (-not $props.Thumbnail) { return $null }
  try {
    $stream = Wait-Op ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    if (-not $stream) { return $null }
    $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
    $memory = New-Object System.IO.MemoryStream
    $netStream.CopyTo($memory)
    $bytes = $memory.ToArray()
    $netStream.Dispose()
    if ($bytes.Length -eq 0 -or $bytes.Length -gt 280000) { return $null }
    $type = if ($stream.ContentType) { $stream.ContentType } else { "image/jpeg" }
    return "data:$type;base64," + [Convert]::ToBase64String($bytes)
  } catch { return $null }
}

$headers = @{}
if ($Token) { $headers["x-hub-token"] = $Token }
$lastKey = ""
$art = $null
$artSentFor = ""
Write-Host "now-playing agent -> $Hub (Ctrl+C to stop)"

while ($true) {
  try {
    $session = $manager.GetCurrentSession()
    $body = @{ title = ""; artist = ""; album = ""; app = ""; playing = $false }
    if ($session) {
      $props = Wait-Op ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      if ($props) {
        $body.title = [string]$props.Title
        $body.artist = [string]$props.Artist
        $body.album = [string]$props.AlbumTitle
        $body.app = [string]$session.SourceAppUserModelId
        $body.playing = ($session.GetPlaybackInfo().PlaybackStatus -eq "Playing")
        $key = "$($body.app)|$($body.artist)|$($body.title)"
        if ($key -ne $lastKey) { $art = Get-Art $props; $lastKey = $key }
        # the cover rides along once per track; the hub keeps it, heartbeats stay small
        if ($art -and $artSentFor -ne $key) { $body.art = $art; $artSentFor = $key }
      }
    }
    $json = $body | ConvertTo-Json -Compress
    if ($DryRun) {
      Write-Host ([pscustomobject]$body | Select-Object title, artist, app, playing | ConvertTo-Json -Compress) "art:" ([bool]$art)
    } else {
      Invoke-RestMethod -Uri "$Hub/api/nowplaying" -Method Post -ContentType "application/json; charset=utf-8" `
        -Headers $headers -Body ([System.Text.Encoding]::UTF8.GetBytes($json)) -TimeoutSec 5 | Out-Null
    }
  } catch {
    Write-Host "hub unreachable: $($_.Exception.Message)"
  }
  Start-Sleep -Seconds $IntervalSeconds
}
