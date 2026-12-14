# Drift walkthroughs

The showcase uses the local Angular library build and fictional music data.
There is no music playback or external media. The clock simulates a track in progress.
[Field notes](notes.html) registers a page action and [the player](player.html)
uses three different controls.

- A custom queue handle displays a count and folds down to a list icon.
- A persistent album cover travels between the player and the toolbar.
- The playback row moves between two empty slots in normal document flow.

## Record

Use the workspace's existing dependencies, Stop Motion UI 0.5.0 with Chromium,
FFmpeg, FFprobe, and the local Daxur Kokoro voice `af_heart`. Point
`STOP_MOTION_UI_ROOT` at the installed package folder or built checkout.
Run from the Portal Layout root. The browser fixture intercepts requests for the
built app, so no development server is required.

```powershell
npm run build:showcase
$cli = Join-Path $env:STOP_MOTION_UI_ROOT 'bin/stop-motion-ui.mjs'
$env:DRIFT_VIEW = 'desktop' # or 'phone'
node $cli doctor demos/drift.video.mjs --codec h264 --json
# After a successful doctor check, use the machine's exclusive capture queue.
node $cli run demos/drift.video.mjs --codec h264 --out "artifacts/videos/drift/$env:DRIFT_VIEW" --json
```

Each run creates a local folder with `demo.mp4`, diagnostics and review frames.
For a smaller HEVC copy, use the installed FFmpeg with Daxur. Verify the output
exists and contains both video and audio before sharing it.

```powershell
$env:FFMPEG_BIN = (Get-Command ffmpeg -CommandType Application).Source
$run = Get-ChildItem "artifacts/videos/drift/$env:DRIFT_VIEW" -Directory -Filter 'run-*' |
  Sort-Object LastWriteTime -Descending | Select-Object -First 1
daxur --agent compress "$($run.FullName)/demo.mp4" --quality 29 --preset medium
ffprobe -v error -show_entries stream=codec_name:format=duration,size "$($run.FullName)/demo.min.mp4"
```

The [desktop](media/desktop.mp4) and [phone](media/phone.mp4) clips are the two
approved README copies. Keep the H.264 originals and all capture output under
the ignored `artifacts/videos/drift/` tree. Use the originals for local playback
on devices without HEVC support.
