# Display outputs and GL contexts (#939): test on Windows and macOS

[#939](https://github.com/shizotech/shizoscript3_source/issues/939): "display outputs have their own GL context, but
shader FBOs / VAOs are made and deleted in whichever context is current". Branch
`claude/auto-939-gl-context-outputs`. Built and checked on Linux in a container (g++, Mesa llvmpipe under Xvfb). The
container has no projector and no real GPU driver: Mesa shows the wrong object names (a shader made between the frames
rendered black with `GL_INVALID_OPERATION`, see the test below), a real driver may show other symptoms (a frozen or
black output, growing GPU memory). That is this checklist.

**C++ changed** (`modules/shzmodule_nanogui`): nanogui has to be built. No script, save key or asset changed.

Write the results into *Results* at the end of this file, or as a comment on the PR.

---

## What changed

| File | What |
|---|---|
| `screen.h/.cpp` | `shz_screen` remembers which screen's context is current (`current_gl_screen()`); `main_screen()` / `make_main_context_current()`; `shz_gl_context_scope` binds the context of a widget's screen for a scope and the one before after it (only when it is another context) |
| `screen.cpp` `~shz_screen` | the screen's own context is made current first, its widgets are deleted while it is current (before the window goes), then its depth / stencil texture, its NanoVG context (root screens: it leaked before), its cursors; afterwards the main context is current |
| `context.h` | after the events and after the frame the main window's context is current again, not the one of the output drawn last |
| `shader.cpp` | `ensure_resources`, `ensure_rendered`, `render()`, `save_png` and the destructor run in the context of the shader's screen; the destructor frees the shader's two NanoVG images; the output textures are no longer made again every frame for formats GL stores as another one (`float64`, `int64`, `uint64`, depth) |
| `screen.cpp`, `context_nano.cpp` | `nanogui.fullscreen()` / a monitor screen with no monitor connected: None / a window instead of a null dereference |

## Checked on Linux (container, Mesa llvmpipe, Xvfb)

- `_testing/nanogui/display_output_context.shio` (new): main window + two outputs; a shader made between the frames
  (`has_uniform` right away) renders and can be deleted without breaking another shader; output 1 closes, output 2
  stays live; an output opened and closed three times. On `main` "shader b made between the frames renders" fails
  (black, `Error 00000502`); with the branch all checks pass and no GL error is printed.
- `_testing/nanogui/shader_output_format_feedback.shio` (new): a feedback shader adds up in `float64` (failed on `main`:
  a cleared frame every time), `bgr`, `bgra`, `rgba`.
- `_testing/run_tests.sh --gui`: everything passes except the FFmpeg video tests (no FFmpeg 9 in the container, the
  same on `main`).
- macOS check (`check_libcxx_linux.sh`) and MSVC check (`check_msvc_linux.sh --only exe,nanogui`), see the PR.

## Phase 0: get the branch

- Windows: build (`_testing/windows_app/build.ps1 -Only nanogui`), then `_testing/windows_app/testcopy.ps1 -Name pr939 -Binaries <build out>`.
- macOS: `sh shzscript_macos/setup_mac.sh --build`.

## Phase 1: the tests (automatic)

- [ ] `shz _testing/nanogui/display_output_context.shio` prints `PASSED` (needs a monitor: without one it prints
      `SKIPPED`).
- [ ] `shz _testing/nanogui/shader_output_format_feedback.shio` prints `PASSED`.
- [ ] `_testing/run_tests.sh` with the GUI tests: no new failures (`child_screen.shio`, `ndi_screen_*.shio` pass).

## Phase 2: VibeVJ with a projector or a second monitor (a person)

- [ ] Open a display output (shader generator *Monitor* / MapLab output) on the second monitor. Add a new shader
      generator, delete an older one: the output and the generators in the main window keep their pictures.
- [ ] Two outputs open (two monitors, or MapLab with two outputs). Switch the first one off and on five times: the other
      output never freezes or goes black.
- [ ] Switch an output off and on twenty times and watch the GPU memory (Task Manager *GPU* / Activity Monitor): it
      does not grow with each switch.
- [ ] Close VibeVJ with an output open: it ends cleanly (no crash dialog, no hang).
- [ ] Unplug the projector while an output is open and open a new output: no crash (an error in the log, no window).

## Results

### Windows (<date>)

Machine, GPU / driver, monitors. Phase 1 / 2: pass / fail per item, screenshots of anything wrong.

### macOS (<date>)

Machine, macOS version, monitors. Phase 1 / 2: pass / fail per item.
