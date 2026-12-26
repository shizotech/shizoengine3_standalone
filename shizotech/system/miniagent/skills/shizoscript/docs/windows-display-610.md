# Windows test of #604 / #610: Settings › Display and interface size

Machine: Windows 11 Enterprise 10.0.22631, one display `Generic PnP Monitor` 2560 × 1440
(16:9), 165 Hz, system scale 125 %. Commit: `origin/main` `0339f183`. MSVC build from
`_testing/windows_app/build.ps1` (17 parts, including `nanogui`, all `ok`).

## Build / controltext

- `modules/shzmodule_nanogui` built on MSVC with the #604 C++ (`context_nano.cpp`,
  `screen.cpp`, `slider.cpp`, `midicontroltext.cpp`): `nanogui ok`.
- `_testing/nanogui/controltext_empty.shio` on the branch-built MSVC DLL: `ALL PASSED`, exit 0.

## Settings › Display

Before the fix the page opened with **"The system reports no display"** although the machine
has one. Clicking *Detect displays* then listed it. Cause: `displays_manager` calls `refresh()`
during script start, before the first frame sets `nanogui.current_context()`; the
`display_settings` page was built from that empty list. Fix in commit: the page calls
`engine.displays.refresh()` before `rebuild()`.

After the fix, opening Settings › Display lists:

```
Display 1 · Generic PnP Monitor · VibeVJ is here
Runs at 2560 × 1440 (16:9), 165 Hz, system scale 125 %
```

Role *Output* selected: `style.json` keeps `displays: {"Generic PnP Monitor": {"role":
"output"}}`; the page reports `Picture size of the outputs: 2560 × 1440 (16:9), from Generic
PnP Monitor`. After a restart the role is still Output, the display is still listed, and
Settings › Project shows `Size from: Output displays`, `Target width 2560`, `Target height
1440`.

## Settings › Appearance › Interface size

The slider shows 50–200 % with `%`; releasing at 150 % writes `ui_scale = 1.5` to
`style.json` and the caption changes from `Size (auto)` to `Size`. Clicking *Auto* writes
`ui_scale = "auto"` and the caption returns to `Size (auto)`. The value survives a restart
(`style.json` is read at startup).

## Not checked here

One 2560 × 1440 display only: the 3440 × 1440 / 4K scaling cases, a second monitor at start,
plugging a display in or out within ~2 s, two displays of one model, and a real projector.
The shader `output` page, MapLab output and Spout names were not opened; no custom resolution
was selected through the resolution combobox. These stay with the real rig (#611) or a later
Windows run.

## Result

The Windows build and `controltext_empty` pass. The display page now lists the connected
display without pressing *Detect displays*; role, resolution auto and project size follow it
and survive a restart on this machine.
