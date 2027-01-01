# VibeVJ — live visuals, show control and lighting

**VibeVJ** is a VJ (video jockey) and live-show application: live visuals, video clips, audio reactivity,
projection mapping, LED output, a lighting desk and 3D stage, driven by MIDI, a web remote and AI agents.
It is written in ShizoScript 3 and GLSL, is built on two core ideas:

- **Everything is a generator.** Every picture source, effect, audio input, light output, network feed and UI
  view is a generator. The engine loads each one, gives it a window or a clip and manages it end to end.
- **Design your own UI.** Split the screen into areas, place any view in an area, drag views into one another
  and save layouts and presets. The interface is composed by the user, not fixed.

## Quick links

- [User wiki](VibeVJ/wiki/README.md) — task-oriented docs, tutorials and screenshots
- [Agent onboarding](VibeVJ/AGENTS.MD) — architecture, contracts and extension guide
- Editable source version: [shizoengine3_dev](https://github.com/shizotech/shizoengine3_dev)
- Linux standalone: [shizoengine3_standalone_linux](https://github.com/shizotech/shizoengine3_standalone_linux)


![VibeVJ — Clipview with clips playing, beside the assets and the timeline](VibeVJ/preview.png)

## What it can do

| Area | What it gives you |
| --- | --- |
| **Live performance** | Play clips in a [Clipview](VibeVJ/wiki/Clipview.md) or [CueList](VibeVJ/wiki/CueList.md): layers, columns, Live/Next, Autoplay, transitions and master controls. The [timeline](VibeVJ/wiki/Timeline.md) adds BPM, tap tempo, loops, lanes, cues and shows; Show mode locks notches and edits. |
| **Generator graph** | A [Patchview](VibeVJ/wiki/The-Screen.md#views-and-tabs) is a node canvas: each generator is a window, links are drawn as cables. Put any picture/source/effect generator in it, arrange it, and link its controls into other generators. |
| **Control linking** | Any control with a notch can drive another: LFOs, audio analysis, buttons, clips, lights, MIDI and more. [Links](VibeVJ/wiki/Linking.md) include cable view, link options, envelopes and the Links overview. |
| **Video, audio and content** | Play video clips and use NDI, Spout/Syphon or camera inputs; draw text; audio input analysis gives beat, energy, break and drop. Visual generators can be GLSL shaders, FFGL plugins, Python scripts or native C ABI assets; [Python generators](VibeVJ/wiki/Python-Generators.md) and [shader assets](VibeVJ/wiki/Assets.md) are first-class. |
| **Projection mapping and LEDs** | [MapLab](VibeVJ/wiki/Output-and-Devices.md#maplab) maps several slices of inputs to outputs with warp grids, masks, edge blending and effects. LEDMapper draws strips, bars and matrices from a picture onto [Art-Net/DMX](VibeVJ/wiki/Output-and-Devices.md#art-net) or fixtures; LEDController and Philips Hue outputs are included. |
| **Lighting desk** | A [lighting desk](VibeVJ/wiki/Lighting-Desk.md) for physical and virtual lamps: programmer, palettes, cue stacks and executors. Virtual lamps can stand for MapLab slices or shader looks, so light and projection follow the same cues. Phaser effects, DJ phrases and cue triggers are built in. |
| **3D stage and fixtures** | Set up real and virtual lamps in the [fixture setup](VibeVJ/wiki/Output-and-Devices.md#fixtures) and see moving heads, pars and LED bars in its 3D view. The [Stage](VibeVJ/wiki/Stage.md) places the room, truss and set as 3D models (STEP, 3MF, STL, OBJ, GLB and point clouds/splats). |
| **DJ booth** | Read Pioneer Pro DJ Link through DJ Watch or a network card, and Denon StageLinQ players through a network card (*Source* › *Network card*): tempo, beats, bars, phrases, drops, cues, deck artwork and DJ mixer faders/EQ. Start cues at [DJ Link phrases](VibeVJ/wiki/Lighting-Desk.md#dj-link-phrases), send deck [timecode](VibeVJ/wiki/Timeline.md#timecode-from-the-decks) and [TCNet](VibeVJ/wiki/Timeline.md#tcnet) from the timeline, or output DJ events as [MIDI](VibeVJ/wiki/Output-and-Devices.md#dj-midi-out) (SoundSwitch). |
| **MIDI and web remote** | [MIDI learn/mapping](VibeVJ/wiki/MIDI.md) maps controllers to any notched control and feeds hardware back (motor faders, lights). A phone or tablet controls transport, blackout and clips through the [web remote](VibeVJ/wiki/Web-Remote.md). |
| **Agents and extension** | Connect an AI agent through the MCP server and `vibevj_*` tools; an agent can inspect and edit the graph, change controls, play clips and run the show. New generators are assets: ShizoScript 3 scripts and GLSL shaders, Python scripts, native C ABI plugins (C/C++/Rust/Zig) or FFGL plugins (`.dll`, `.bundle`, `.so`). |

## Gallery

| | |
| --- | --- |
| **Composable UI — split areas, any view, your layout**<br>![Composable UI](VibeVJ/wiki/media/overview.png) | **Patchview — the generator graph**<br>![Patchview node graph](VibeVJ/wiki/media/patchview-canvas.png) |
| **Control linking — cable view and Links overview**<br>![Links view](VibeVJ/wiki/media/links-view.png) | **MapLab — multi-slice projection mapping**<br>![MapLab projection mapping](VibeVJ/wiki/media/maplab.png) |
| **3D fixture view — lamps and beams**<br>![Fixture setup in 3D](VibeVJ/wiki/media/fixture-setup-3d.png) | **Lighting desk — programmer, palettes and cues**<br>![Lighting desk programmer](VibeVJ/wiki/media/lighting-desk-programmer.png) |
| **DJ Link phrases — Intro, Buildup, Drop and Break start cues**<br>![Executors with DJ Link phrases](VibeVJ/wiki/media/lighting-desk-executors.png) | **MIDI mapping — MIDI learn on any control**<br>![MIDI learn](VibeVJ/wiki/media/midi-learn.png) |
| **Stage — the room, set and fixtures in 3D**<br>![Stage menu](VibeVJ/wiki/media/stage-menu.png) | **Web remote — phone or tablet control**<br>![Web remote on a phone](VibeVJ/wiki/media/webremote-phone.png) |

## Run the standalone build

`VibeVJ.exe` at the repository root is the portable application — start it (double-click or run it from a terminal).
It needs no installation and no ShizoScript setup: the runtime and its standard library are bundled in `shizotech/`,
and the app source and wiki are in `VibeVJ/`.

If you want to change the source or write new generators, use the [editable development version](https://github.com/shizotech/shizoengine3_dev).
For usage, start with [Getting started](VibeVJ/wiki/Getting-Started.md), then [Tutorials](VibeVJ/wiki/Tutorials.md).


## Project structure

```
.
├── VibeVJ.exe             # portable runtime (Windows)
├── VibeVJ/                # app source: __init__.shio, assets/, engine/, src/, wiki/, projects/, ...
├── shizotech/             # bundled ShizoScript standard library and native modules
├── AGENTS.MD              # older onboarding copy (also VibeVJ/AGENT_README.MD)
└── README.md
```

`VibeVJ/` has the same layout as the source repository: `assets/` (generators, shaders, views, mapping, fixtures,
stage), `engine/` (generator wrapper and loaders), `src/` (menus and UI), `wiki/` (the visual manual shown by Help)
and `projects/`. `shizotech/` is the read-only bundled runtime; do not edit it.

## Documentation

- **User wiki** — [VibeVJ/wiki/README.md](VibeVJ/wiki/README.md) is the visual manual shown by the **?** button / F1: getting started,
  tutorials, linking, clips, MIDI, output, lighting, stage and troubleshooting. It is the best place to learn what a
  feature does and how to use it.
- **Agent onboarding** — [VibeVJ/AGENTS.MD](VibeVJ/AGENTS.MD) explains the architecture, generator contract, UI rules and
  scripting pitfalls for agents and developers. [VibeVJ/SPECIAL_CONTROLS.MD](VibeVJ/SPECIAL_CONTROLS.MD) lists special keys and controls.
- **Authoring guides** — [VibeVJ/assets/ASSET_GUIDE.MD](VibeVJ/assets/ASSET_GUIDE.MD) for generators and [VibeVJ/assets/Shaders/SHADER_GUIDE.MD](VibeVJ/assets/Shaders/SHADER_GUIDE.MD)
  for GLSL shaders.
- **Built-in reference** — `VibeVJ.exe docs` prints every namespace, type and function of this build; `VibeVJ.exe docs <keyword>` searches it; `VibeVJ.exe mcpdocs` serves the same reference as an MCP server. Run `VibeVJ.exe --help` for the CLI (`--check`, `-p "<code>"`, `--interactive`, `--testrun`, `--find`, `--paths`, `--verbose`). The language guide and deep dives live in `shizotech/system/miniagent/skills/shizoscript/` beside the exe (see [ShizoScript 3 section in onboarding](VibeVJ/AGENTS.MD)).

## Extend and automate

- **Write a generator** — add an asset under `VibeVJ/assets/Generators/`: a script asset (`<Name>.asset/src/__init__.shio`), a
  shader (`<Name>.asset/src/__init__.glsl`), a Python generator (`<Name>.py/src/__init__.py`), a native asset (`<Name>.asset/src/__init.native`,
  a C ABI plugin in C/C++/Rust/Zig) or an FFGL plugin (`.dll`, `.bundle` or `.so` in `VibeVJ/assets/FFGL/`). Textures
  (`.png`, `.jpg`), `.txt` files and videos (`.mp4`, `.mov`, `.mkv`, `.webm`, ...) are generators too. Script assets have two
  forms: class assets derive from `GeneratorModule` and export `create(generator, node)` (the required method is
  `build(generator, node)`); legacy assets use the optional hooks (`entry`, `dispatcher`, `save_state`, `load_state`, ...).
  Extension loaders live in `VibeVJ/engine/generators/extensions/`; the contract and examples are in the
  [authoring guides](VibeVJ/assets/ASSET_GUIDE.MD).
- **Compose the UI** — views are generators too: Patchview, Clipview, CueList, Tabview, Links and Show split into
  areas, drag/drop and presets. Save a view or an area as a preset and reuse it in other projects.
- **Drive it with an agent** — VibeVJ exposes `vibevj_*` tools over MCP when the server is started in the sidebar's *AI* tab › *MCP* tab (*Start server*);
  the repository's `VibeVJ/.agent/skills/` and [agent onboarding](VibeVJ/AGENTS.MD) describe the workflow. Agents, MIDI and
  ShizoScript all edit the same generator graph and parameters.

## License and notes

- Distributed under the **Non-Commercial Software License v1.1** (`LICENSE.md`, the same text as the PDF at the root); third-party components (FFmpeg and the bundled libraries) are described in `THIRD_PARTY_NOTICES.md`.
- `shizotech/` is the bundled ShizoScript standard library — reference only, do not edit it. `VibeVJ/engine/assets/` and `VibeVJ/engine/processes/` are engine-internal glue; do not change them.
- Screenshots are the current pages of `VibeVJ/wiki/media/`. Start at [VibeVJ/wiki/README.md](VibeVJ/wiki/README.md).
