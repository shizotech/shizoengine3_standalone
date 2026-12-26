# Getting started

This page gets you from the download to your first saved project: install VibeVJ, start it, build a small project, save it
and open it again.

![VibeVJ with a new project: the sidebar, the top bar and the start screen](media/first-start.png)

## Install

VibeVJ is portable. There is no installer and nothing else to install.

1. Download the portable version of VibeVJ for Windows (GitHub: `shizotech/shizoengine3_standalone`).
2. Unpack it into a folder where you are allowed to write files, for example your *Documents* folder. VibeVJ keeps your
   projects and personal settings inside its own folder.
3. In the folder you find `VibeVJ.exe` and a folder `VibeVJ` with the assets, the engine and your projects.

The Linux build works the same way. Its program file is `VibeVJ.out`.

## Start

1. Double-click `VibeVJ.exe` (on Linux: start `VibeVJ.out` in its folder).
2. VibeVJ opens the project you used last. The very first time this is the example project *first_time*.
3. While a project loads, the screen shows *Loading...*.

The VibeVJ window has no title bar of its own. You move it by dragging an empty part of the top bar: see
[The program window](The-Screen.md#the-program-window).

**Help is one key away:** F1 opens this wiki in the program, on the page for what the mouse is on. The **?** button
of the top bar opens it where you left it. See [The Help window](The-Screen.md#the-help-window).

**The short way to a first show:** a new project has the button *First show, step by step*. It opens a small window
that leads from an empty project to a picture on a projector, one step after the other, and ticks off what you have
done. It is in the command palette too (Ctrl + K, type *first show*).

## The start screen

A project with nothing in it asks "What are you building today?". Say what you want to do, and VibeVJ opens a set that
already runs. From there you swap the pictures.

![The start screen: four starts with a picture, the last projects, what is connected, and the views](media/start-screen.png)

| Start | What opens |
|---|---|
| *VJ set* | A [Clipview](Clipview.md) with 12 clips in three layers. The first column plays. |
| *LED strips* | An [LEDMapper](Output-and-Devices.md) with four strips along the edge of the picture, and a Clipview that feeds it. |
| *Mapping* | MapLab with two surfaces, fitted like the sides of a box, and a Clipview that feeds it. |
| *Light show* | A Phaser with 6 moving heads and 8 pars that move and change colour on the beat, in 3D. |

Each one also has the [Show view](Show-View.md): it tells what is still missing before the show, for example a projector
or an LED node. A start opens as a new project without a name. *Save* asks for one, the start itself stays as it is.

- **Continue:** your last three projects, with the picture and the views they were saved with. Click one to open it.
- **Connected right now:** displays, Art-Net nodes and MIDI controllers that VibeVJ sees. Plug something in and it
  appears. *Set up devices* opens the [*Devices* tab](The-Screen.md#sidebar) of the sidebar.
- **First show, step by step:** the small window that leads through a first show.
- **Or start empty with one view:** the views as buttons, and your saved [layouts and presets](The-Screen.md#an-empty-area).

The start screen needs an empty project and room. In a small window, in a split and in a new view tab you get the
[picker with the views](The-Screen.md#an-empty-area) instead.

## Your first project

This one starts from nothing, to show the parts.


1. In the sidebar, open the *Projects* tab and click *New project*.
2. When something is open, VibeVJ asks if it should save it first: *Save*, *Don't save* or *Cancel*. The project name at
   the right of the top bar now reads *&lt;New Project&gt;*.
3. At the bottom of the start screen, under *Or start empty with one view*, click *Patchview*. It is a free area for
   generator windows. The other views are on [The screen](The-Screen.md#views-and-tabs).
4. In the sidebar, open the *Assets* tab, then `Generators` › `Math`, and drag *SineGenerator* into the Patchview. It
   opens in its own window where you drop it.
5. Drag a second generator next to it, for example a shader from `Shaders` › `Sources`. What else there is:
   [Assets](Assets.md).
6. Link the two: drag from the right notch of the Sine Generator's *Output* onto a control of the shader. The shader
   control now moves with the sine wave. How links work is on [Linking](Linking.md#make-a-link).
7. Save the project (see below).

![Two generators in a Patchview, linked by one cable](media/link-done.png)

## Save

All project actions are in the *Projects* tab of the sidebar, the first tab. What else the tab shows is on
[The screen](The-Screen.md#projects-tab).

| Entry | What it does |
|---|---|
| *New project* | Starts an empty project: no views, generators, links, lamps or stage, the timeline at its start. |
| *Open…* | Shows your projects and templates with a search field. |
| *Save* | Saves the project. A new project without a name first asks for one. Key: Ctrl + S. |
| *Save as…* | Asks for a new name and saves the project under it. From then on you work in the new project. Key: Ctrl + Shift + S. |
| *Exit* | Closes VibeVJ. Asks first when something is not saved. |
| *Projects* | Every saved project, newest first. Click one to open it. See [Open a project](#open-a-project). |
| *Templates* | Projects to start from. Click one to open it as a new project. See [Templates](#templates). |

**Your work is not lost by a click:** *New project*, a click on another project and a click on a template first ask
"Save … first?". *Save* saves the open project and goes on, *Don't save* goes on without, *Cancel* (or Esc) keeps
everything as it is. An empty project without a name is not asked about.

To save a project for the first time:

1. In the *Projects* tab, click *Save* (or *Save as…*).
2. In the dialog *Save project*, type a name in *Project name*.
3. Press Enter or click *Save*. While it saves, the screen shows *Saving...*. The name appears in the top bar, at the right, left of
   the window buttons.

**Exit and unsaved projects:** when you changed something since the last save, *Exit* first asks "Save the changes to …
before quitting?". *Save* saves the project and closes VibeVJ, *Don't save* closes it and the project stays as you saved
it last, *Cancel* keeps VibeVJ open. So you can try something out without it ending up in your show. What counts is what
undo knows, plus the lamps and the stage; which clips run does not. Without a change VibeVJ closes at once. A new project
that was never saved asks "Save the new project before quitting?"; there *Don't save* means that your work is lost. When a project could not be saved completely, VibeVJ says so
and asks before it closes. The close button (✕) of the top bar does the same.

### Autosave

Every five minutes VibeVJ also writes the open project into the folder `VibeVJ/autosave/`, with or without a name. It
does not touch your project folder: only *Save* does that. *Save* and a normal *Exit* delete the autosave again.

In [show mode](Timeline.md#show-mode) there is no autosave: the show is built and only played, and a save could make
a frame late. The next autosave comes five minutes after you leave show mode. Save before the show.

When VibeVJ did not close properly (a crash, a power cut), the next start asks "VibeVJ did not close properly. Restore
the autosave …?":

- *Restore* opens the autosave, under the name of its project. Look it over, then *Save* to keep it. Until then the autosave
  stays, in case VibeVJ stops again.
- *Delete it* deletes the autosave and opens the project as it was last saved.

How often it saves, or not at all, is set in [*Settings* › *Project* › *Autosave*](Settings.md#autosave). An autosave
holds the same files as a project folder; to keep one by hand, copy `autosave/` into `projects/` under a new name.

### What is saved with a project

Every project is a folder in `VibeVJ/projects/<project name>/`. It holds:

- your views and generators, with their windows, positions and sizes,
- the values of all controls, your links and MIDI mappings,
- the generators in the timeline area,
- your fixtures,
- the pages of controls of the [web remote](Web-Remote.md#put-controls-on-a-page-in-vibevj),
- the project settings in *Settings* › *Project* and *Settings* › *Links* (see [Settings](Settings.md)).

Not in the project: the settings in *Settings* › *Appearance*, for example the accent colour and *Calm notches*, and
the port, network and paired phones of the web remote. They are personal and valid for every project.

To copy or back up a project, copy its folder.

## Open a project

1. In the sidebar, open the *Projects* tab. The section *Projects* lists all your projects, newest first. The one
   you have open has a check mark.
2. Click the name of the project.

It opens paused, with the playhead where it was when you saved. Press Space (or *Play*) to run it.

A project you saved for the first time shows up in the list at once. With many projects a search is faster:

1. In the *Projects* tab, click *Open…*. A list of your projects and templates opens.
2. Type a few letters of the name.
3. Press Enter for the marked one (Up and Down choose another), or click it. Esc closes the list.

## Templates

A template is a project to start from, for example a layout you build every show on. The templates are the folders in
`VibeVJ/templates/`, next to `VibeVJ/projects/`.

1. In the sidebar, open the *Projects* tab. The templates are listed in the section *Templates*, below the projects.
2. Click the name of the template. It opens as a new project: the top bar reads *&lt;New Project&gt;*.
3. Save it under a name of its own (*Save* asks for one). The template stays as it is.

To make a template, save a project and copy its folder from `VibeVJ/projects/` into `VibeVJ/templates/`. Without a
`templates` folder the tab has no section *Templates*.

Seven templates come with VibeVJ. *vj_set*, *led_strips*, *mapping* and *light_show* are the four starts of the
[start screen](#the-start-screen). *resolume* is laid out like Resolume: the layers and clips of a Clipview, its
preview and a MapLab for the mapping. *touchdesigner* is a Patchview with a few linked blocks, for building pictures out
of parts. *openair* is an open-air floor on the [stage](Stage.md#the-open-air-example): a forest clearing as a scan, a stage
with LED walls, PA, an LED tunnel and a mapping wall, to look at and to start from.

## Next steps

- Learn by doing: the [tutorials](Tutorials.md) build a whole result step by step, from visuals on the beat to the
  night of the show.
- Find your way around the window and build your own layout: [The screen](The-Screen.md).
- Learn the generator window: [Generators](Generators.md). See what comes with VibeVJ: [Assets](Assets.md).
- Make things move: [Linking](Linking.md).
- Play clips live: [Clipview](Clipview.md), or run a show from a few buttons: [CueList](CueList.md).
- Follow the music: [Audio](Audio.md) and the tempo in the [Timeline](Timeline.md).
- Connect a controller: [MIDI](MIDI.md).
- Get the picture out, to a projector or to lights: [Output and devices](Output-and-Devices.md).
- Lock everything for the show: [Show mode](Timeline.md#show-mode).

## See also

- [The screen](The-Screen.md)
- [Generators](Generators.md)
- [Settings](Settings.md)
- [Shortcuts and tips](Shortcuts-and-Tips.md)
- [Troubleshooting](Troubleshooting.md)
