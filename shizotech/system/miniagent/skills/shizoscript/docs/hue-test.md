# Philips Hue (HueEntertainment): test on Windows and macOS

Goal: VibeVJ plays on Philips Hue lamps live, like Hue Sync: the lamps of an entertainment area follow the picture (or
colours of their own) over the Hue Entertainment stream. Branch `claude/jolly-ride-993lnl`.

Built and checked in a Linux container: the native package `hue` (new C++ module `modules/shzmodule_hue`, OpenSSL),
the asset `_shizoengine3/assets/Generators/Network/HueEntertainment.asset`, against a simulated bridge
(`modules/shzmodule_hue/test/fake_bridge`: HTTPS API + DTLS PSK server on 127.0.0.1). Not shown there: a real Hue
Bridge (its certificate, its timing, Zigbee to the lamps), the Windows sockets / Winsock code and the MSVC link with the
vcpkg OpenSSL, the macOS *Local Network* permission (mDNS and LAN access of an app), several network cards.
C++ changed: a build is needed on both machines.

## What changed

| Part | What |
|---|---|
| `modules/shzmodule_hue/hue_net.*` | HTTPS client (OpenSSL on memory BIOs, non-blocking sockets), mDNS + discovery.meethue.com, HueStream v2 packets, the streamer thread (DTLS 1.2 PSK, `PSK-AES128-GCM-SHA256`, UDP 2100) that starts / stops the area itself and starts again after an error |
| `modules/shzmodule_hue/shz_hue.cpp` | script package `hue`: `hue.request`, `hue.discover`, `hue.stream` |
| Build files | `shzmodule_hue.vcxproj`, `shzmodule_hue_linux`, `shizoscript3.slnx`, `shz_add_module(hue)` in `shzscript_macos/CMakeLists.txt`, `EXPECTED` of `check_libcxx_linux.sh`, `build.ps1` (`$dynModules`: the dynamic vcpkg OpenSSL), `linux_app/build.sh`, `setup_mac.sh` (runs `test/run.sh`) |
| Asset `HueEntertainment` | Find / Bridge IP, Pair (link button), area list (one area is taken by itself), Stream, Source Picture (video router) / Colours, Up the picture (Height / Depth), Brightness, Saturation, Smoothing, Updates a second, a colour row per channel. Control IDs: `BRIDGE IP`, `STREAM`, `SOURCE`, `VERTICAL`, `BRIGHTNESS`, `SATURATION`, `SMOOTHING`, `RATE`, `COLOR` of groups `ch0`..`ch19`. The keys are saved with the project (save_state) |
| Asset `HueSwitch` (2026-11-26) | Any Hue light or plug on / off (on / off lamps cannot be in an entertainment area): Find / Bridge IP / Pair as above (the pairing is shared), a linkable button per light (`light_<id>@ON`), *All*, the blackout switches them off. REST `PUT /clip/v2/resource/light/<id>`, one command per 100 ms, the latest state wins |
| Docs | wiki `Output-and-Devices.md#philips-hue`, glossary `philips hue`, `modules/shzmodule_hue/README.md`, Network README, skill `vibevj_live` |

## Checked on Linux (2026-11-23)

- `modules/shzmodule_hue/test/run.sh`: passed, also with `SANITIZE=thread`, `SANITIZE=address,undefined` and `CXX=clang++`
- `_testing/hue_package.shio`, `_testing/hue_fake_bridge.shio` with the Linux build and with the clang + libc++ build of
  `check_libcxx_linux.sh` (module `hue` built there)
- `check_msvc_linux.sh --only hue`: 37 files ok
- `run_tests.sh --no-gui`: 192 passed, 3 failed (`check_libcxx_flags_957`, `tracked_outputs_959`,
  `vibevj_compact_json`: they fail on main the same way)
- App under Xvfb against the fake bridge: Pair, the area, Stream; a test picture red | green over blue gave the lamps
  top-left red, top-right green, bottom blue (Height), Saturation 0 grey, Blackout (Ctrl+B) black and back, project
  saved and loaded again (pairing, picture and stream come back), closing the generator stops the area at the bridge
- `app.sh check __init__.shio`, `check_assets.sh` (98 passed), `wiki/check_links.py` (0 broken)

## Phase 0: get the branch

- Windows: `& .\_testing\windows_app\build.ps1` (the module `hue` is built with the dynamic vcpkg packages), then
  `& .\_testing\windows_app\testcopy.ps1 -Name hue -Binaries <build out>`
- macOS: `sh shzscript_macos/setup_mac.sh --build` (runs `modules/shzmodule_hue/test/run.sh` too)

## Phase 1: without a bridge

- [ ] The build has `shzmodule_hue` (Windows: `shzmodule_hue.dll` next to the OpenSSL DLLs of vcpkg; macOS:
  `libshzmodule_hue.dylib`, OpenSSL static inside)
- [ ] `shz _testing/hue_package.shio` prints PASSED
- [ ] macOS: `sh modules/shzmodule_hue/test/run.sh` passes (setup_mac.sh does it); `_testing/hue_fake_bridge.shio`
  PASSED (it needs `/tmp/hue_test_fake_bridge` from run.sh). Windows has no build of the fake bridge (POSIX only)
- [ ] VibeVJ: `Generators` › `Network` › *HueEntertainment* opens without an error, the status says "Find the bridge
  or type its IP"

## Phase 2: a real Hue Bridge (needs the hardware and a person)

Needs a Hue Bridge v2 (square) with an entertainment area made in the Hue app (*Settings* › *Entertainment areas*),
on the network of the computer.

- [ ] *Find* lists the bridge within 3 s with its name ("Hue Bridge - XXXXXX") and IP. macOS: the first time macOS asks
  for *Local Network* access: allow it (without it *Find* and the stream find nothing: note what is seen)
- [ ] *Pair* before the button: the status asks to press the button. Press it: within a second "Paired", the area
  list fills, a single area is picked by itself, a *Channel* row per lamp
- [ ] *Stream* on with *Source* *Colours*: each lamp takes its colour row (set them red / green / blue); *Brightness*
  dims all. Note the delay felt between a change and the lamps
- [ ] *Source* *Picture*, a shader with *Video router* on picked in the list: the lamps follow the picture; a lamp on
  the left of the area follows the left of the picture, a high lamp (Height) the top
- [ ] Blackout (Ctrl+B) takes the lamps to black, off brings them back
- [ ] *Stream* off: the lamps go back to what they showed before
- [ ] Start Hue Sync (or *Sync* in the Hue app) on the same area while streaming: the status says the bridge ended the
  stream and VibeVJ tries again (it takes the area back when the other app stops)
- [ ] Save the project, quit VibeVJ, start it, load the project: no new pairing, the lamps play again
- [ ] Windows: the firewall prompt for shz / VibeVJ on the first stream (UDP): what was asked, does it work after
  allowing it
- [ ] A computer with two network cards (Art-Net card + Wi-Fi): *Find*, and a typed IP, both work

## Phase 3: lamps that only switch on and off (HueSwitch, needs the bridge and a person)

- [ ] *HueSwitch* in `Generators` › `Network`: with the bridge of Phase 2 it is paired at once (same session), else Pair
- [ ] *Lights* lists every light and plug of the Hue app, each button shows what the light does now
- [ ] A button switches its lamp; note the delay felt (expected 0.1 to 0.3 s)
- [ ] *All* on / off switches every lamp
- [ ] A beat pulse linked into a button: the lamp follows at slow tempos; at fast ones it skips beats (expected, about
  10 commands a second for the whole bridge) and ends in the last state
- [ ] Blackout (Ctrl+B) switches them off, off again brings them back
- [ ] Save, quit, switch a lamp in the Hue app, start, load: the lamps are set as saved

## Results

### Windows (<date>)

Machine, build, per phase pass / fail, screenshots of anything wrong, fixes with their commit.

### macOS (<date>)

Machine, build, per phase pass / fail, screenshots of anything wrong, fixes with their commit.
