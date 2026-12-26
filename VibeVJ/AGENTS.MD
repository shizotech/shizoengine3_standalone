# VibeVJ (VVJ) — Agent Onboarding

A VJ (Video Jockey) application for live visual performances and creative video output, written in ShizoScript (`.shio`), GLSL (`.glsl`) and (on Windows) HLSL.

This file is the **primary onboarding document for any AI agent** working in this repository. Read it top-to-bottom before touching anything.

---

## ShizoScript 3: the language, and how to read its docs without the source repo

VibeVJ runs on **ShizoScript 3**, a custom language built for this engine — not Python, not Lua, not JS, not C++. Its source files are `.shio`; the visual layers are `.glsl` (and `.hlsl` on Windows). There is no package manager, no pip/npm, no third-party runtime: **the interpreter is the program itself.** `shz` (Windows `shz.exe`, Linux `shz`, macOS `shz`) is the complete runtime, and it carries its standard library in a folder `shizotech/` next to the exe. In a released VibeVJ build (`_shizoengine3/deploy.shio`) that runtime is renamed **`VibeVJ.exe` / `VibeVJ.out`** and the app lives in the folder `VibeVJ/` beside it.

An agent that has **only the released app** and no access to the ShizoScript source repository can still read the whole language and builtin reference from the command line, run in the folder of the exe:

| Command | What it produces |
|---|---|
| `VibeVJ.exe docs` | the complete reference of *this* build: a table of contents of every namespace and object type, then for every function its signature, description and examples (`std`, `math`, `json`, `fileio`, `bitmap`, `eigen`, `shizonet`, `shzdocs`, `win32`, plus every module found in `shizotech/packages`). Measured 51 KB / 1100 lines with the stdlib alone, more with the native modules — redirect it to a file. |
| `VibeVJ.exe docs <keyword>` | the same as a keyword search: the table of contents of everything matching `<keyword>` (`docs json`, `docs nanogui`, `docs sin`). A dotted path is not a keyword — `docs math.sin` lists nothing. |
| `VibeVJ.exe mcpdocs` | the reference as an **MCP server** on `http://localhost:13338`: `shizoscript_help` (the syntax guide for agents), `shizoscript_docs` (exact namespace/class/path lookup, `compact`), `shizoscript_search_keywords`, `shizoscript_syntax_checker` (`--check`), `shizoscript_debugger` (`--testrun`), `shizoscript_resolve_include`, `shizoscript_system_paths`. It serves until you stop it and needs the native `webserver` + `tempfile` packages. |
| `VibeVJ.exe --help` | the interpreter CLI: `--check`, `-p "<code>"` (run a snippet), `--interactive`, `--testrun <s>`, `--find`, `--paths`, `--verbose`. |

`shz` is the same executable under its own name, so `shz docs`, `shz mcpdocs` and `shz --check <file>` (compile without running) behave identically everywhere ShizoScript is installed — a VibeVJ script with `import nanogui;` needs the `nanogui` module next to the interpreter, see *Pitfalls*.

Files that carry the docs at run time (paths relative to the folder of the exe):

```
shizotech/system/miniagent/skills/shizoscript/SKILL.md   the language guide for AI agents (syntax, hard rules)
shizotech/system/miniagent/skills/shizoscript/docs/      the deep dives: nanogui.md, kernels.md, shizonet.md, video.md
shizotech/system/<name>/__init__.shio                    the source of every system module - the docs commands included
shizotech/includes/mcp/README.md, .../openai/README.md   the two include libraries (MCP server, OpenAI client)
shizotech/packages/<module>/src/                         the script side of a native module
```

**`shz <name>` — and the one case where the argument does not reach the stdlib.** `shz docs` runs `shizotech/system/docs/__init__.shio`: the argument is a *script path*, resolved through the search path list (printed by `shz --paths`) — **current working directory first**, then `<exe_dir>`, `<exe_dir>/shizotech/includes`, `.../packages`, `.../system`; first hit wins, and the entry point of a directory is `<dir>/__init__.shio`. The argument **does** work for a standalone app — measured with `--find` (`-f`, prints the resolved file and exits) in a shipped standalone folder:

```
miniagent_standalone> miniagent.exe -f docs        →  <root>\shizotech\system\docs\__init__.shio
miniagent_standalone> miniagent.exe -f mcpdocs     →  <root>\shizotech\system\mcpdocs\__init__.shio
miniagent_standalone> miniagent.exe -f miniagent   →  <root>\miniagent\__init__.shio     ← the app, not the module
```

The last line is the rule to respect: **a folder (or file) with the same name in the app's own directory wins and the system module is never reached**, because the app directory is search path #1. `VibeVJ.exe docs` is safe — the VibeVJ standalone root is `VibeVJ.exe` + `shizotech/` + the app in `VibeVJ/`, and nothing is named `docs`. The DJ Watch build is the counter-example: its root has a `docs/` folder of screenshots and `_standalones/djwatch_standalone/deploy.shio` deletes `shizotech/system` from that build, so `DJWatch.exe docs` finds the pictures and runs nothing. When a name is shadowed, run the module by path from the app root:

```
VibeVJ.exe shizotech/system/docs        ← the path form; the CWD is the first search path
```

Names that resolve in the shipped stdlib: `docs`, `mcpdocs`, `editor`, `aicmd`, `help`; `miniagent` resolves to the stdlib module only where no app folder of that name sits next to the exe. `fastapi` and `nettask` have no `__init__.shio` and are not commands. Starting a standalone app **without** an argument runs the app itself (the `<exe_name>/__init__.shio` default) and hides the console window on Windows; with an argument the console stays, so the docs commands are always run with the argument.

The same rule is why VibeVJ's `#include "src/defs.shio"` paths and its `assets/` are app-root relative: run it from its app root (see *Pitfalls* below).

---

## Core Principle: "Everything is a Generator"

The entire program is built on one universal building block: the **generator**.

- A generator is a self-contained visual/logic unit that the engine loads, wraps in its own window, and manages end-to-end.
- Every visual effect, audio source, network input, output configuration, and utility is a generator. There is no separate "effect" vs. "generator" distinction — they all implement the same generator module contract: a class asset derives from `GeneratorModule`, an old asset is wrapped in `LegacyModule` (#202).

### The generator class

The base generator class lives in:

- `engine/generators/generatoritem.shio`

This class is a **universal wrapper** for any generator. When instantiated it:
- Creates a nanoGUI `window` + a `matrixnode` for the generator's UI.
- Provides the **power** button (`active_btn`, MIDI control ID `ACT`) that gates whether the generator runs.
- Provides the **⋯ menu** (*Copy settings*, *Paste settings*, *Save preset…*, *Reload module*, *Hide header (E)*), the **collapse chevron** (top left), the **link** button (*Always draw links*) next to power, and on the right **maximize** and **close**; the header has no separate minimize button.
- Handles **state save/load** (`save_state` / `load_state`) including window position, size, big/collapse state, and per-generator data.
- Detects the asset's **file extension**, then loads the matching **extension-specific loader** from `engine/generators/extensions/<ext>/__init__.shio` and calls its `load_extension(generator)` entry point.
- Loads the module (the asset module, or a loader module such as `shader_loader.shio`) into a `std.module()`. A **class asset** exports `create(generator, node)` and returns a `GeneratorModule`; the engine checks the contract by method names, calls `build(generator, node)` and the hooks named by `hooks()`. A **legacy asset** optionally exports `entry` and the optional old functions; the engine wraps the module in `LegacyModule`. See `engine/contracts/` (#202).

### Extension loaders

Generators get their actual behavior from a **loader** selected by file extension. Loaders live in:

```
engine/generators/extensions/
├── asset/__init__.shio    # Loads a .asset directory (src/__init__.shio)
├── ffgl/__init__.shio     # Loads FFGL plugins (.dll, .bundle, .so) + ffgl_loader.shio
├── glsl/__init__.shio     # Loads a .glsl directory (src/__init__.glsl) + shader_loader.shio
├── native/__init__.shio   # Loads native assets (src/__init__.native) + native_loader.shio
├── py/__init__.shio       # Loads Python assets (.py) + py_generator.shio
├── png/__init__.shio      # Loads a .png image generator + image_module.shio
├── txt/__init__.shio      # Loads a .txt text generator + text_module.shio
└── video/__init__.shio    # Loads video files (.mp4, .mov, .mkv, ...) + video_module.shio
```

Each `__init__.shio` **must** export a `load_extension(generator)` entry point that loads the module. For a legacy asset it runs its entry if present (`entry(generator, node)`, `entry(generator, node, path)` for `glsl`/`py`, `native_entry(...)` for `native`, `ffgl_entry(...)` for `ffgl`) and builds the controls into `generator.node`; for a class asset it sets `generator.impl = create(generator, node)`. `generatoritem.attach_module()` checks the contract and calls `build(generator, node)` for a class asset, and wraps a legacy module in `LegacyModule` without contract/build. The engine calls `generator.impl` in both cases: the class object returned by `create`, or a `LegacyModule` around `generator.module`; `LegacyModule` forwards to the module's optional functions:

- A **class asset** exports `create(generator, node)` and returns an object of `GeneratorModule` (`engine/contracts/generator_module.shio`): the engine checks the contract by method names, calls `build(generator, node)` and the hooks named by `hooks()`. The mixins `VideoIO`, `Transitionable`, `ItemStack` and `TimelineClip` provide command methods.
- A **legacy asset** optionally exports `entry` (the loader calls `entry(generator, node)` for `asset`/`png`/`txt`/`video` if present, `entry(generator, node, path)` for `glsl`/`py`, `native_entry(...)` for `native` and `ffgl_entry(...)` for `ffgl`) and optional `save_state()` / `load_state(state)` / `save_view()` / `load_view(view)` / `dispatcher(generator, cmd, value)` / `on_free()`; the engine wraps the module in `LegacyModule` (`engine/contracts/legacy_module.shio`). `update` / `update_pre` / `update_post` are still run by the loader.

### How a generator works end-to-end

1. **Asset directory with an extension** — e.g. `sinegenerator.asset` or `shader.glsl`. The directory holds a `src/` entry point:
   - `sinegenerator.asset -> src -> __init__.shio`
   - `shader.glsl -> src -> __init__.glsl`
2. **Extension auto-detection** — `generatoritem.shio` inspects the path:
   - With an explicit file extension (`.png`, `.txt`, `.glsl`, `.py`, `.dll`, `.bundle`, `.so`, etc.) it uses that. `.preset` is not a loader: it is a saved-state file whose parent asset folder is resolved first, then that asset's extension chooses the loader.
   - Without a file extension, it checks `path/src/__init__.shio` (=> `asset`), `path/src/__init__.glsl` (=> `glsl`) or `path/src/__init__.native` (=> `native`).
3. **Loader lookup** — `generatoritem.shio` loads `engine/generators/extensions/<ext>/__init__.shio` into a `std.module()` and calls `load_extension(this)`. The loader loads the module (the asset or a loader module such as `shader_loader.shio`), runs its entry if present (building controls) or sets `generator.impl` from a class asset's `create`; `generatoritem.attach_module()` then calls `build` for a class asset or wraps the legacy module.
4. **Window wrapping** — `generatoritem.shio` wraps the generator in a movable/resizable nanoGUI window with the header controls (chevron, power, link, ⋯ menu, maximize/close) and full state save/load.

### How to add a new generator

1. **Create the asset directory** with the correct extension, e.g. `assets/Generators/<Category>/<mymod>.asset` (or `.glsl` for shader-based generators).
2. **Add the entry point** inside `src/`:
   - For a ShizoScript generator: `src/__init__.shio` exporting `create(generator, node)` (class asset, `GeneratorModule`) or optionally the legacy `entry(generator, area)`. The `asset` loader's `load_extension` runs it if present.
   - For a shader generator: `src/__init__.glsl`.
   - For a native asset: `src/__init__.native`.
3. **Ensure a matching loader exists** in `engine/generators/extensions/<ext>/__init__.shio`. The supported extensions are `asset`, `ffgl`, `glsl`, `native`, `py`, `png`, `txt` and `video` (every video container extension maps to `video`, see `generatoritem.shio`). If you introduce a brand-new extension, a corresponding loader must be added (this touches engine code — see DO NOT CHANGE).
4. **Implement the asset entry**:
   - Class asset: derive from `GeneratorModule` (`engine/contracts/generator_module.shio`), implement `build(generator, node)` (required), optionally the other contract methods, and export `create(generator, node)`.
   - Legacy asset: optionally implement `entry(generator, area)` plus optional `update` / `update_pre` / `update_post` / `dispatcher` / `save_state` / `load_state` / `save_view` / `load_view` / `on_free`.
   The loader's `load_extension` loads `generator.module` and runs the legacy `entry` if present, or sets `generator.impl` from `create`; `generatoritem.attach_module()` calls `build` and checks the contract for a class asset, or wraps the legacy module.
5. **Test** with `shizoscript_syntax_checker` / `shizoscript_debugger`.

See `assets/ASSET_GUIDE.MD` for the full asset authoring guide and `assets/Shaders/SHADER_GUIDE.MD` for shader authoring.

---

## Core Concept: "Design Your Own UI"

The second core idea of VibeVJ is that **users design their own UI**. Instead of a fixed, hardcoded layout, the interface is built by **dragging a view and dropping it into another view** to nest and compose individual, reusable setups. The four composable view containers make this possible:

- `generatorview.shio` — holds a free-floating group of generator windows in a scroll area (drag/drop handlers at `area.content().on_dragdrop_hover` ~lines 23-25 and `on_dragdrop` ~lines 27-33, which calls `add_generator`).
- `clipview.shio` — the clip/timeline view (drag/drop handlers `on_dragdrop_hover` ~lines 101-103, `on_cell_drop` line 105, and `begin_dragdrop` for dragging clips and stacking effects at line 866).
- `clipstackview.shio` — the clip stack view, which can itself be dragged into the clipview to stack effects onto sources (`on_dragdrop_hover` ~lines 25-27, `on_dragdrop` ~lines 29-38; see the TODO at line 4).
- `singleview.shio` — one area of the layout of a view tab. It holds one generator or view and has a header, a menu and the picker of an empty area. Its drop handlers are in `take_drops`: a drop on an edge splits the area (`split`), in the middle it adds a tab (`add_as_tab`), and a view dragged by its header or tab moves in (`drop_view`). The view tabs themselves are in `src/menu/generators/generators.shio`.

The engine wires `on_dragdrop` / `on_dragdrop_hover` handlers on each of these views so they can be nested and composed by the user. See `engine/generators/README.md` for the view-container overview and `assets/Views/README.md` for the user-facing view assets.

---

## Directory Map

```
.
├── AGENT_README.md            # This onboarding doc (primary agent doc)
├── __init__.shio             # Program entry point
├── deploy.shio               # Deployment script
├── test.shio                 # Test harness
├── prompt.txt                # Prompt/reference notes
├── preview.png               # Preview image
├── SPECIAL_CONTROLS.MD       # Special-key controls reference
├── VibeVJ (VVJ) Brand.md    # Branding notes
├── assets/                   # Actual generator assets (math, audio, network, utility, shaders, fixtures, LED mapping, etc.)
│   ├── Shaders/              # GLSL shader definitions (Effects, Sources, Utilities)
│   ├── Generators/           # Generator asset definitions (Audio, Math, Network, Utility)
│   ├── Fixtures/             # Fixture definitions
│   ├── FixtureEffects/       # Fixture effect assets
│   ├── LEDMapping/           # LED mapping assets
│   ├── Textures/             # Image/texture assets
│   ├── Views/                # UI view assets
│   ├── ASSET_GUIDE.MD        # Asset authoring guide
│   └── README.md             # Assets orientation
├── engine/                   # Core engine code
│   ├── generators/           # "Views" + the universal generator wrapper (generatoritem.shio)
│   │   ├── generatoritem.shio   # Universal generator wrapper class
│   │   ├── generatorview.shio   # Generator view container
│   │   ├── clipview.shio        # Clip view container
│   │   ├── clipstackview.shio   # Clip stack view container
│   │   ├── singleview.shio      # Single generator view
│   │   └── extensions/        # Per-extension loaders (asset, ffgl, glsl, native, py, png, txt, video)
│   ├── contracts/            # GeneratorModule / LegacyModule contracts (#202)
│   │   ├── generator_module.shio  # GeneratorModule + mixins VideoIO, Transitionable, ItemStack, TimelineClip
│   │   ├── legacy_module.shio     # LegacyModule adapter for old assets
│   │   └── contract.shio          # contract_missing / contract_error, check by method names
│   ├── assets/              # ⚠ DO NOT CHANGE — engine-internal glue generators
│   │   ├── composition.glsl
│   │   ├── layerblend.glsl
│   │   └── shaderstack.asset
│   └── processes/           # ⚠ DO NOT CHANGE — subprocess functions
│       ├── audio_process.shio
│       └── monitor_process.shio
├── src/                      # Menu-specific code + the entire layout UI of VibeVJ
│   ├── defs.shio            # Core definitions
│   └── menu/               # Menu system (assetbrowser, generators, timeline, mainview, midi, outputs)
├── projects/                 # Project configuration and state files
└── configs/                  # Application configuration
```

---

## Documentation: every feature gets its user wiki page

Every new feature or UI change also adds or updates its page in the **user wiki** in the same PR: what it is for, how to use it
step by step, and a current screenshot or GIF. The user wiki is plain Markdown in `wiki/` (start page `wiki/README.md`), written
for VJs, not for developers. The pages for the existing features came with #295; a page still waiting for its picture
has a line `> Screenshot to add: …`.

- Use the same words as the UI and the design glossary (`../design/wiki/Glossary.md`). Mark planned features as planned.
- Link to the place that says more: `[Moving a view](The-Screen.md#moving-a-view)`. The Help window of the program shows
  the same pages, with these links (rules in `wiki/README.md`, *Writing a page*).
- A new control gets a tooltip. Words of `wiki/glossary.json` are written as `[[area]]` or `[[area|areas]]` in it, and a
  line `[[wiki:Page#heading]]` at its end leads into the wiki (also with F1 on the control). A new word gets its entry in
  `glossary.json`, with the `page` that explains it.
- UI rules (colours, notches, sizes, labels) are in `../design/README.md`; their meaning is explained in `../design/wiki/`. A
  change to a design rule updates both in the same PR.

---

## Pitfalls (learned from the first local build of the Shizo UI)

Things that compile in your head but fail at run time. Check them when you cannot run the app yourself.

**Shizoscript**
- There is no `while`. Use `for(condition)` instead.
- A JSON object has methods (`size()`, `has()`, `merge()`, …). A key with the same name must be read as `obj["size"]`, not
  `obj.size` (that returns the method).
- Number + string gives six decimals (`1 + ""` is `"1.000000"`). Format numbers explicitly where the text matters.
- An object can outlive the module that made it: the view that stays when its split dissolves (`singleview.dissolve`)
  was made by the split's module, which is freed then. Its methods still run, but the **globals** of that module read
  None (`"dir/" + ASSET_FILE` was `"dir/"`, `root.height()` "is not a function"). Engine code that such objects run
  (`asset_resolver`, the frame callbacks of `splitpanes`) uses literals and functions, not module globals, or checks
  them (2026-10).
- Since #569 a dot **read** `obj.size` of a JSON that has a key `size` warns once; a **call** `obj.size()` does not.
- A JSON literal key with the name of a JSON method (`key`, `size`, `copy`, `remove`, `filter`, `map`, `all`, ...) is
  hidden by the method: `[key = "x"].key` is the method. The log warns once ("the json key ... is hidden"). Use another
  name (`ref`).
- In a method, `name = ...` of a name that is a **member** of the class changes the member, it makes no local: a local
  `before = snapshot()` in a method of a class with a member `before` overwrote it (#719). Give locals names no member
  has.
- A function called before its definition needs a forward declaration `def name(params);` at the top. In an asset this
  is only a syntax error when the asset loads (`shz --check` of the asset shows it).

**Generators**
- An `update` / `update_pre` / `update_post` of an asset that raises a runtime error is dropped by the engine without a
  log line (`__init__.shio`, the callbacks of the frame): the generator silently stops updating. When a generator
  "freezes", wrap the body in `try {} catch(e) { std.error(...); }` for a moment to see the error.
- An inactive generator (its power off, a clip that is not live) gets no update calls, only `dispatcher` ("active").
- An `on_draw` of a generator can run once more after the generator was freed (a project loads): its widget globals
  are gone then (`size()` of one gives an int). Start such a draw function with `if(!widget) return;`.

**Checking scripts**
- `shz --check` needs `_shizoengine3/` as working directory and the nanogui module that matches the script version.
- Files without their own `import nanogui` (for example `src/menu/assetbrowser/assetbrowser.shio`) cannot be checked alone;
  check them through `__init__.shio`.

**nanogui (C++) script bindings**
- A script function with a getter branch (`params.empty()`) must be registered with a minimum of 0 parameters, else the
  getter is unreachable ("invalid parameter count").
- A MIDI control has two link hit buttons: `m_link_button` (input, left) and `m_out_button` (output notch, right). Anything
  that knows about the handle (drag start, drag cancel detection, hover, tooltips) must also know the output notch.

---

## ⚠ DO NOT CHANGE

- **`engine/assets/`** — engine-internal glue generators (`composition.glsl`, `layerblend.glsl`, `shaderstack.asset`) that tie the composition pipeline together. These are internal machinery, not user-facing assets. Do **not** modify or delete them.
- **`engine/processes/`** — code for specific functions that run in a subprocess (`audio_process.shio`, `monitor_process.shio`). Treat as read-only unless absolutely necessary.

Everything under `assets/`, `src/`, and `engine/generators/extensions/` is the area an agent typically works in.

---

## How the UI is laid out

The main layout is a vertical split:
- **Top** — a horizontal split of `[AssetBrowser | GeneratorView & files]`.
- **Bottom** — the **Timeline**.

The menu/UI code lives in `src/menu/`. See `src/README.md` for details.

---

## UI Controls (shizoscript nanogui)

The shizoscript nanogui API provides basic primitive UI controls like buttons etc,
But there is also a **special** class of controls, the 'widget.control*' controls.
E.g. widget.controlbutton, widget.controlslider, widget.control etc.
These controls are part of the global link system and can be freely routed into each other by the user.
They also need to obey special rules, which do not apply to primitive UI controls:

*** widget.control* special UI control rules ***

- Each control is has a **name** and a **group**
- The control's **full name** is its name+group combined
- Each control's **full name** must be ***unique*** across a single modmatrix node (but can be the same in other nodes)
- This ensure each control gets a unique **path** based on its modmatrixnode container and can be addressed by that

- You do **not need** to serialize these controls, as they are saved and restored by the global modmatrix system.
- You **do have to** make sure that when restoring dynamic controls from a saved state, that they get the exact same **full name** as they had when they were saved
- You can use the groupname parameter to give them **unique ids** to avoid double entries

Note this is only relevant when writing or editing shizoscript nanogui code/assets.

When creating assets, prefer the use of widget.control* advanced controls over primitive UI controls whenever possible.
Primitive UI controls are mainly used for static options and controls where it would make no sense to make them mappable/linkable.

A modmatrixnode is an UI Widget with a unique ID that can contain multiple widget.control* elements.
The elements of a modmatrixnode do NOT need to be direct children of the modmatrixnode, and can be part of sub-widgets within the modmatrixnode (they will recursively look upwards to find their modmatrixnode parent when created)

## Quick Links

### Navigation
- [Engine Code](engine/README.md)
- [Source Code](src/README.md)
- [Assets Overview](assets/README.md)

### Reference Guides
- **ShizoScript 3 language + builtin reference: `shz docs`, `shz mcpdocs`** (or `VibeVJ.exe docs` / `VibeVJ.exe mcpdocs` in a released app) — see the section *ShizoScript 3* at the top; the stdlib source of it is `shizotech/system/docs/__init__.shio`
- [Asset Authoring Guide](assets/ASSET_GUIDE.MD)
- [Shader Guide](assets/Shaders/SHADER_GUIDE.MD)
- [Shizo UI design system](../design/README.md) and its [design wiki](../design/wiki/README.md)
- [User wiki](wiki/README.md)

Always check directory specific README.md's

## Fixtures

Fixture definitions are located in assets/Fixtures using a simple json scheme
To get an overview of the exact format and possible channel definitions, look at assets/Fixtures/example.json which showcases all possibilities
You can create new fixtures there using regular file operation tools
You can also look up specific fixture definitions there when necessary