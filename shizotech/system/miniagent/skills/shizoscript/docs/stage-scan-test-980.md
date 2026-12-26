# Scan the venue with a phone (#980): test on Windows and macOS

[#980](https://github.com/shizotech/shizoscript3_source/issues/980) (the stage in 3D, scans of the venue): a phone films
the room on the page `/scan` of the web remote, VibeVJ builds a Gaussian splat scan from the film and puts it on the
stage (wiki `Stage`, *Scan the venue with a phone*; `_shizoengine3/engine/stage/stage_scan.shio`,
`engine/stage/scan_build.py`, `engine/webremote/www/scan.*`). Branch `claude/zen-davinci-t38l8c`. Built and checked in
a Linux container (Mesa llvmpipe under Xvfb, headless Chromium as an iPhone 13).

What Linux could not show:

- **Brush, the trainer of the splats**, was never run: it needs a graphics card, and the container has none. Its
  download, the SHA-256 check and the unpacking were tried; its command line was taken from its source (v0.3.0). So
  the step "pictures -> real splats" is untested. A stand-in trainer took its place in the tests.
- A real phone: the camera app handing a video to the page (iOS Safari, Android Chrome), the page playing that video
  (H.264 / HEVC), photos from the gallery (HEIC), the upload over Wi-Fi.
- A real room: whether COLMAP places the pictures of a film of a venue, and how good the floor and the size come out.
- Windows and macOS: the Python environment of the scan (pycolmap wheels for `win_amd64` and `macosx_14_0_arm64`),
  Brush for Windows (a `.zip`) and for the Mac (arm64), paths with `\`.

**No C++ changed**: scripts, Python, the web page, Markdown.

Write the results into *Results* at the end of this file, or as a comment on the PR.

---

## What changed

| Area | Files | What |
|---|---|---|
| The jobs | `engine/stage/stage_scan.shio` | receive pictures / a file, the scan tools, the build on a thread, the result onto the stage |
| The build | `engine/stage/scan_build.py/` | pycolmap (poses), the frame (floor at 0, z up, metres from a camera height of 1.5 m), Brush |
| The web remote | `engine/webremote/webremote.shio`, `www/scan.html`, `scan.js`, `scan.css` | `/scan`, `/api/scan*`, the setting `scan` in `configs/web_remote.json` (off by default); a request may be 4 MB now (was 1 MB) |
| VibeVJ | `src/menu/assetbrowser/webremote_menu.shio`, `engine/menus/stage/stage_editor.shio` | the page *Scan* of the window *Web remote*; Stage › *Add* › *Scan with a phone…* |
| Queries | `engine/stage/stage_ai.shio`, `webremote_menu.shio` | `list_stage_scans`, `build_stage_scan`, `stop_stage_scan`, `install_stage_scan_tools`, `set_web_remote_scan` |

Projects: nothing of the project files changed. A scan on the stage is an object of kind `splat`, as before.

## Checked on Linux

- `shz _testing/stage_scan.shio --install`: ALL PASSED (the uv environment with pycolmap 4.2.1 built in 15 s; 24
  rendered pictures of a room of 8 x 6 x 3 m: all 24 placed, the scan 8.4 x 6.3 x 3.0 m with its floor at -0.05 m).
- `smoke.py stagescan` with `SMOKE_SCAN_PYTHON`: passed, with `scan_check.js` (a video, the camera in the page, a `.ply`
  as `.splat`, a cloud of points). `smoke.py webremote`: passed.
- The download of Brush v0.3.0 for Linux: the SHA-256 matches, a wrong SHA-256 is refused, nothing is left behind.

## Phase 0: get the branch

Windows: `& .\_testing\windows_app\testcopy.ps1 -Name scan`. macOS: `sh shzscript_macos/setup_mac.sh --build`.
A graphics card with Vulkan, DirectX 12 (Windows) or Metal (Mac), internet, a phone in the same network.

## Phase 1: the test without the app

- [ ] `shz _testing/stage_scan.shio --install`: ALL PASSED. It builds the environment of the scan (about 100 MB) in
  the cache of VibeVJ (Windows `%LOCALAPPDATA%\VibeVJ\python`, macOS `~/Library/Caches/VibeVJ/python`). Note the time.

## Phase 2: the tools and Brush (needs the graphics card)

1. [ ] Stage menu › *Add* › *Scan with a phone…*: the window *Web remote* opens on its page *Scan*. *Scan tools* says
   *Not installed*.
2. [ ] *Install the scan tools…*, *Yes*: the line shows the progress (Python, pycolmap, *Downloading Brush* with MB),
   then *Installed.* VibeVJ stays usable meanwhile. No console window opens on Windows.
3. [ ] The cache has `tools/brush-v0.3.0/installed.json` and `brush_app.exe` (Windows) / `brush_app` (Mac, Linux) in
   it or one folder below. macOS: does Gatekeeper let the downloaded `brush_app` run? (It is started by Python, not by
   the Finder.) Write down what happens.
4. [ ] `brush_app --help` in a terminal: it lists `--total-steps` (or `--total-train-iters`), `--export-every`,
   `--export-path`, `--export-name`, `--sh-degree`, `--max-splats`, `--max-resolution`. Write down the ones missing.

## Phase 3: a scan from a film (needs a phone and a room)

1. [ ] Switch the web remote on (a network the phone is in), *Phones can send scans*. Scan the QR code with the phone:
   the page *Scan the venue* opens and is paired (no PIN to type).
2. [ ] *Film the room*: the camera of the phone opens in video mode. Film 60 to 90 s as the page says, use the video.
   The page shows *Taking the pictures from the video*, small pictures of the film, then the scan in its list.
   iPhone (Safari) and an Android phone (Chrome), each once. Note how many pictures came and how long it took.
3. [ ] VibeVJ: the row of the scan shows *Looking at the … pictures*, *Comparing the pictures*, *Finding where the
   camera was n/N*, *Training the splats … %* (in steps of 10 %), then *on the stage*. The phone shows the same.
   Note the time of each phase, the graphics card, and the frame rate of VibeVJ while it trains.
4. [ ] The Stage shows the room as splats (not single points): recognisable walls, floor and things. Its floor is
   near height 0 and level, it stands upright, its long side along x. Measure a known length with *Measure: click 2
   points*: how far off is the size (it assumes the phone at 1.5 m)?
5. [ ] *Stop* while it trains: the row says *stopped* within a few seconds, no `brush_app` process is left
   (Task Manager / Activity Monitor). *Build again*: it builds.
6. [ ] Close VibeVJ while it trains: no `brush_app` and no `python` process of it is left after a few seconds.
7. [ ] *Quality* *Fast* and *Fine* on the same film (*Photos or a video from the phone* › the video again): both
   build; note the times and the number of splats (the inspector of the scan).
8. [ ] A film that cannot work (20 s of a white wall, or the phone panned on the spot): the row turns red with a
   sentence that says what to do, nothing crashes.

## Phase 4: the other ways in

- [ ] *Photos or a video from the phone* with 40 or more photos (iPhone: HEIC): they are sent, the scan builds.
- [ ] *A finished scan (.ply, .splat)* with an export of Scaniverse or Polycam (a `.ply` of some hundred MB): the page
  says *… thousand splats sent*, the scan is on the stage at once and looks as in the app that made it (colours,
  sharpness). The file in `assets/Stage/Scans` is a `.splat` of 32 bytes a splat.
- [ ] *Phones can send scans* off: the page says so; on again: it works without pairing again.
- [ ] Show mode (Ctrl + L): the page says *VibeVJ is in show mode: no scans now*.
- [ ] A computer without a graphics card Brush can use (or a VM): the scan is built as a cloud of points, the row
  says why in its tooltip.

---

## Results

(machine, graphics card, phone and browser; per phase pass / fail; the times of the install and of each phase of a
build; screenshots of the scan on the stage; what `brush_app --help` listed)
