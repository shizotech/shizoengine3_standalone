# Source Code

The `src/` directory contains the main application source code.

## Overview

The source code implements the menu-specific application logic, the entire layout UI of VibeVJ, and the core functionality of the VJ application.

## The language: ShizoScript 3 (docs come with the app, not with this repo)

Every file in `src/` is **ShizoScript 3** (`.shio`) driving the `nanogui` bindings — a custom language,
so there is no external documentation site to guess from. The interpreter that runs it prints its own
reference; run it in the app folder (`_shizoengine3/` in a checkout, the folder of `VibeVJ.exe` in a
released build):

```
shz docs                 every namespace, object type and function of this build, with examples
shz docs <keyword>       searched by plain keyword (nanogui, json, tooltip, …)
shz mcpdocs              the reference as an MCP server on http://localhost:13338
shz --check __init__.shio   compile check of the whole app, no GUI, no run
```

A name like `docs` is resolved with the current folder first, so `shz docs` runs
`shizotech/system/docs/__init__.shio` unless a folder of that name sits next to the exe (then:
`shz shizotech/system/docs`). Rules, the stdlib layout and the measurements:
[`../AGENTS.MD`](../AGENTS.MD), section *ShizoScript 3*.

## Directory Structure

```
src/
├── defs.shio                 # Core definitions file
├── README.md                 # This file
└── menu/                     # Menu system code
    ├── menu.shio             # Main menu implementation (class main_menu)
    ├── toolwindow.shio       # Floating window over the program (class toolwindow): the settings window
    ├── assetbrowser/         # Asset browser component
    ├── generators/           # Generator UI components (tabbed singleview)
    ├── timeline/             # Timeline UI component (bottom panel)
    ├── mainview/             # Main view component (currently empty)
    ├── midi/                 # MIDI input handling (currently empty)
    └── outputs/              # Output configuration UI (currently empty)
```

## Components

### Core
- **defs.shio** - Central definitions and configurations

### Menu System
- **menu.shio** - Main menu implementation (class `main_menu`)
- **toolwindow.shio** - A floating window with pages listed at its side (class `toolwindow`). The settings window is one; it is built in `assetbrowser/assetbrowser.shio` and opened from the top bar
- **assetbrowser/** - The sidebar: Projects tab (`projects_menu.shio`: project actions, overview of the open project, all projects and templates), asset browsing and selection UI (fixtures / artnet / shizonet / chat / mcp)
- **generators/** - Generator management UI (tabbed `singleview`)
- **timeline/** - Timeline editor UI (bottom panel, BPM/phase nudge logic; `timeline_clips.shio`: clips on lanes, the lane blending, the envelopes of the lanes, the loop, the AI queries of the live_path `timeline`, one class for the main timeline and each loop timeline, #680; `loops.shio`: the Loops view, each loop with a timeline of its own; `shows.shio`: the songs of a show, each a timeline of its own, picked by hand, MIDI or timecode; `cues.shio`: what the cues on the ruler run and their editor; `timecode.shio`: MTC / MIDI clock / LTC chase and output)
- **mainview/** - Main view component (empty placeholder directory)
- **midi/** - MIDI input handling (empty placeholder directory)
- **outputs/** - Output configuration UI (empty placeholder directory)

## Main UI Layout

The VibeVJ interface is a vertical split arrangement orchestrated by `menu.shio` (class `main_menu`), which instantiates three top-level menus: `assetbrowser`, `generators`, and `timeline`.

- **Left column (fixed width):** The **AssetBrowser** (`menu/assetbrowser/assetbrowser.shio`) is the leftmost panel (the sidebar), hosting the Projects tab, asset browsing / fixtures / artnet / shizonet / chat / MCP menus.
- **Top-right:** The **GeneratorView & files** panel (`menu/generators/generators.shio`) is anchored to the right of the asset browser, at the top. It holds a tabbed `singleview` for displaying generator views, with a fixed height of `screen.height() - 350`.
- **Bottom (right of the asset browser column):** The **Timeline** (`menu/timeline/timeline.shio`) is anchored to the bottom with a fixed height of ~350px. Dragging the timeline's top edge resizes both the generators panel above it and the timeline itself, keeping the two stacked without overlap.

In short: a vertical split of `[AssetBrowser | GeneratorView & files]` on top, with the `Timeline` along the bottom.

## File Types

- **.shio** - Application-specific source files
- Code organization follows module-based architecture

## Contracts (#202)

The engine calls generator modules through the contracts in `../engine/contracts/`:

- **`GeneratorModule`** — required `build(generator, node)`; optional `save_state`, `load_state`, `save_view`,
  `load_view`, `active`, `on_free`, `hooks`, `update`, `update_pre`, `update_post`, `dispatch`. The mixins
  `VideoIO`, `Transitionable`, `ItemStack` and `TimelineClip` supply command methods.
- **`LegacyModule`** — adapts the optional legacy functions (`save_state`, `load_state`, `save_view`,
  `load_view`, `dispatcher`, `on_free`) behind the same methods. `entry` and the update hooks
  (`update`, `update_pre`, `update_post`) are still run by the extension loader, not by `LegacyModule`.
- **`contract.shio`** — `contract_missing` / `contract_error`: a class asset's module object is checked by the names
  of its methods when it loads, so a missing required method is a clear log error, not a failure deep in a frame.

Class assets export `create(generator, node)` and derive from `GeneratorModule`; old asset/loader modules export
`entry` (or `native_entry` / `ffgl_entry`) and are wrapped by the engine. The app code in `src/menu/generators/generators.shio` still wires layout callbacks through
`engine.env`; the `LayoutHost` contract (plan PR 4.2) is not implemented yet.

## Notes

- Source files are compiled/interpreted by the engine
- The menu system provides the primary user interface
- Components are organized by functional area
- Cross-references between components are managed by the engine

## Navigation

- [Agent Onboarding (ROOT)](../AGENT_README.md)
- [Engine Code](../engine/README.md)
- [Assets Overview](../assets/README.md)
- [Asset Guide](../assets/ASSET_GUIDE.MD)
- [Shader Guide](../assets/Shaders/SHADER_GUIDE.MD)
