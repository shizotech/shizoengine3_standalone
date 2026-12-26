# Generator Extension Loaders (`engine/generators/extensions/`)

This directory holds the **per-extension "loaders"** that give each generator
its actual behavior. `generatoritem.shio` auto-detects the asset's file
extension, then loads `engine/generators/extensions/<ext>/__init__.shio`
and calls its `load_extension(generator)` entry point.

```
engine/generators/extensions/
├── asset/
│   └── __init__.shio            # Loader for .asset directories (src/__init__.shio entry point)
├── ffgl/
│   ├── __init__.shio            # Loader for FFGL plugins (.dll, .bundle, .so), #428
│   ├── ffgl_loader.shio         # shader_loader + the nanogui ffgl host, parameters as controls
│   └── passthrough.glsl         # the shader generator around the plugin reads it from here
├── glsl/
│   ├── __init__.shio            # Loader for .glsl directories (src/__init__.glsl entry point)
│   ├── shader_loader.shio
│   └── annotation_controls.shio # the controls of a //@ (and #@) annotation type: shared with the py loader
├── py/
│   ├── __init__.shio            # Loader for Python scripts (.py file, or Name.py/src/__init__.py), #853
│   ├── py_generator.shio        # controls from the #@ annotations, the Python server (in the uv venv of the asset,
│   │                            # engine/python/py_env.shio), the frame loop, errors
│   ├── py_annotations.shio      # the parser of the #@ annotations (no GUI)
│   └── py_asset_runner.py       # the Python side: loads the script, sets its variables, calls process()
│   └── shader_loader.shio       # also shader_annotation_control(): the control of a //@ annotation
├── native/
│   ├── __init__.shio            # Loader for native assets (src/__init__.native: a C ABI plugin, #201)
│   ├── native_loader.shio       # shader_loader + the plugin's controls, values, inputs, picture, reload
│   ├── native_asset.shio        # the part without a window: the spec, the import, the annotations, the passthrough
│   │                            # source with the inputs, std.native_reload (tested headless)
│   └── passthrough.glsl         # the shader around the plugin's picture
├── png/
│   ├── __init__.shio            # Loader for picture generators: .png, .jpg, .jpeg, .bmp, .tga
│   └── image_module.shio
├── txt/
│   ├── __init__.shio            # Loader for .txt text generators
│   └── text_module.shio
└── video/
    ├── __init__.shio            # Loader for video files (.mp4, .mov, .mkv, ...)
    └── video_module.shio        # nanogui.video player + transport controls
```

## Loader Contract

Every loader subfolder contains an `__init__.shio` that **must** export:

- `load_extension(generator)`. It must:
  - load the module of the asset into `generator.module` (a `std.module()`);
  - run the module's entry (`entry`, `native_entry` or `ffgl_entry`) if it has one, which builds the controls
    into `generator.node`; for a class asset the `asset` loader sets `generator.impl = create(generator, node)`;
  - register update callbacks: the `asset` loader registers `update`, `update_pre` and `update_post`;
    `native`, `ffgl`, `py` and `video` register `update`; `glsl`, `png` and `txt` currently register none;
  - set `generator._was_loaded = true`.

  The `asset`, `native` and `py` loaders return false (or propagate `call_error()`) on a failed call. The `glsl`,
  `png`, `txt`, `video` and `ffgl` loaders currently do not check `generator.module.call_error()`, so a module
  error can still leave the generator loaded (#202).

The loader itself exports nothing else. The engine calls `generator.impl`: for a class asset it is the object returned
by `create`; for a legacy module it is a `LegacyModule` around `generator.module` (the asset module or the loader
module, e.g. `shader_loader.shio`). `generator.impl` is an object of the contract `GeneratorModule`
(`engine/contracts/`, #202):

- A **class asset** exports `create(generator, node)`. The `asset` loader sets `generator.impl` to what it returns.
  The generator then:
  - checks it against the contract by the names of its methods;
  - calls `build(generator, node)`;
  - runs the hooks `hooks()` names.
- **Every other module** is wrapped in a `LegacyModule`. Its functions, each one optional, keep working as before:
  - `save_state()` / `load_state(state.data)`: the generator's own data;
  - `save_view()` / `load_view(state.view)`: view-only data;
  - `dispatcher(generator, cmd, value)`: what the ACT button and other dispatches route through;
  - `on_free()`: called before the module goes.

See `engine/contracts/README.md`.

## How Extension Detection Works

`generatoritem.shio` inspects the asset path:

1. If the path has an explicit file extension (`.png`, `.txt`, `.glsl`, `.py`, `.dll`, `.bundle`, `.so`, ...)
   it uses that. `.preset` is not a loader: it is a saved-state file whose parent asset folder is resolved first,
   then that asset's extension chooses the loader. Video containers (`.mp4`, `.mov`, `.m4v`,
   `.mkv`, `.webm`, `.avi`, `.mxf`, `.mpg`, `.mpeg`, `.ts`, `.wmv`) all map to
   the `video` loader (see `docs/video.md` in the repository root).
2. Otherwise (a bare directory), it checks for `path/src/__init__.shio`
   (→ `asset`), `path/src/__init__.glsl` (→ `glsl`) or `path/src/__init__.native`
   (→ `native`, a native asset: `core/shizoscript3_core_cabi/README.md`, *A native VibeVJ asset*).
3. It then loads `engine/generators/extensions/<ext>/__init__.shio` into a
   `std.module()` and calls `load_extension(this)`.

## Adding a New Extension

To support a brand-new asset extension (e.g. `.myext`):

1. Create `engine/generators/extensions/myext/__init__.shio` exporting
   `load_extension(generator)`, which loads the module of the asset into
   `generator.module` (with the optional functions above, or a class asset's
   `create()`).
2. Update the extension-detection logic in `engine/generators/generatoritem.shio`
   so the new extension is recognised. This touches engine code — treat with
   care (see DO NOT CHANGE callouts in `engine/README.md`).

## Navigation / Quick Links

- [`../../../AGENT_README.md`](../../../AGENT_README.md) — Primary AI-agent onboarding (core principle + directory map)
- [`../README.md`](../README.md) — Generator views + universal wrapper
- [`../../../assets/README.md`](../../../assets/README.md) — User-facing generator assets
- [`../../../assets/ASSET_GUIDE.MD`](../../../assets/ASSET_GUIDE.MD) — How to create/author generator assets
- [`../../../assets/Shaders/SHADER_GUIDE.MD`](../../../assets/Shaders/SHADER_GUIDE.MD) — GLSL shader authoring guide
