# Clipview

The Clipview is where you play clips live. Each row is a layer, each cell is a clip, and you start clips by hand, by
column, by MIDI or with autoplay. A [CueList](CueList.md) is the same thing shown as lists of cues.

![A Clipview with three layers and five columns, four of them named, three clips live](media/clipview.png)

## The parts

| Part | Where | What it does |
|---|---|---|
| *Live* | Top left corner | Locks the grid for playing. See [Live](#live). |
| *Column 1*, *Column 2* … | Top row | Starts every clip in that column at once. Right click › *Rename…* gives the column a name, such as *Intro* or *Drop*. A layer that has no clip in the column stops; its autoplay stays on. Clips with *Trigger* *Hold* play while you hold the button. |
| Layer | Left column | [*S* and *B*](#solo-and-bypass), layer picture, name tag (*Layer 1* …), *Master*, *Mix*, *Transition* and the [transport buttons](#transport-buttons). |
| Clip | Each cell | The clip picture (click to start it) and its name tag below (click to select it). |
| *Preview* | Bottom left window | The finished picture of the whole Clipview. Its switch *No Alpha* turns the transparency of the picture off. |
| *Layer* | Bottom right window | What the selected clip or layer is made of, and its settings. |
| *In* | Bottom left corner | A port for a picture from outside: the clips whose input is off get it. See [The In port](#the-in-port). |
| *Fade, all layers*, *Set master* | Bottom row | What goes for all layers at once. See [The whole set](#the-whole-set). |
| *Out* | Bottom right corner | The finished picture as a port. Link it to an output: see [Output and devices](Output-and-Devices.md#show-the-picture-on-a-display-or-projector). |

- A new Clipview has 3 layers and 4 columns. The grid grows as you fill it: it always keeps one free row and one free
  column at the edge. It does not get smaller again.
- Drag the top edge of the *Preview* or *Layer* window up or down to give the grid more or less room. Drag the edge
  between the two windows to change their widths.
- The mouse wheel scrolls the grid, also over the layers (the rows) and over the column buttons (the columns).
  Shift + mouse wheel over the cells makes them bigger or smaller; the size is saved.

## Layers

Layer 1 is the top row and gives the final picture. Each layer lays its live clip over the layers below it. A layer
without a live clip lets the layers below through unchanged, whatever its blend mode: stop Layer 1 and the picture is
Layer 2. A clip that starts on an empty layer fades in over that picture.

| Control | What it does |
|---|---|
| Blend mode (above the picture) | How the layer is laid over the layers below: *No Blend*, *Add*, *Add Mask*, *Mix*, *Multiply*, *MultiplyInput*, or a chroma key on red, green or blue. A new layer starts with *Add*, so the layers below stay visible; *No Blend* covers them. The same setting as *LayerBlend* in the *Layer* window. |
| *Master* | Brightness of the whole layer. 1 = full (the start value), 0 = black. |
| *Mix* | How strongly the clip of the layer is blended over the layers below. Starts at 1. What it does depends on the blend mode. |
| *Transition* | How long the fade to a new clip takes, in seconds, up to 60. 0 = a hard cut. |

*Transition* counts seconds, whatever the tempo: *Transition* 4 fades for four seconds. Lower it during a fade and the
fade gets shorter.

### Solo and Bypass

The two buttons at the left of the picture of a layer:

- ***S* (Solo):** only this layer is seen. Turn it on for several layers and you see those together.
- ***B* (Bypass):** this layer is not seen, the layers below it show through. It goes before *S*.

A layer that is not seen shows *Off* in place of its picture. Its clip, its fades and its autoplay run on, so it is
back at once, in step. Both buttons are saved with the project and take [MIDI](MIDI.md#map-a-control-with-midi-learn).

### The whole set

The row at the bottom, between *In* and *Out*:

- ***Fade, all layers*:** *Cut*, *½ s*, *1 s*, *2 s* or *4 s* sets the *Transition* of every layer. The button is lit
  while all layers have that time. Ctrl+Z brings back the times the layers had before. A clip with a *Transition* of
  its own keeps it.
- ***Set master*:** the brightness of the finished picture, over the *Master* of each layer. 1 = full, 0 = black.

### Select a layer

A layer stays in its row: its name tag selects it, it is not dragged into the grid like a clip.

Click the name tag of a layer to select it. The *Layer* window then shows:

- **The stack** at its left: the entry *LayerBlend*. Its *Controls* hold the blend mode of the layer, the same one as
  in the layer cell. With *No Blend*, *Mix* has no effect.
- **The section *Layer Settings*:**

| Setting | What it does |
|---|---|
| *Name* | The name on the tag of the layer. |
| *Layer input from* | Which layer this one is laid over. 1 (the standard) = the layer below. |
| *Autoplay* › *Duration* | How long each clip plays during [autoplay](#autoplay-and-duration), in beats. Starts at 64. |
| *Macros* › *Map to clip macros*, *Macro 1* … *Macro 8* | See [Macros](#macros). |

## Clips

### Make a clip

1. Open the *Assets* tab in the sidebar.
2. Drag a shader, a generator (also one without a picture, like the *Phaser* of a fixture), a view or a preset of one,
   a picture or a [video](Video.md) onto an empty cell. It becomes a clip, named after the file, and is selected.
   A clip without a picture shows its name; a *Phaser* shows the lamps it drives, in 2D or 3D
   ([Phaser](Output-and-Devices.md#effects-over-fixtures)).
3. Drag another asset onto the clip, or onto the list in the *Layer* window, to stack it onto the clip as an effect.
4. Or take generators that are set up already: Alt + drag them out of a Patchview onto a cell. They move into the clip
   with their links and MIDI mappings; with Ctrl when you let go the clip gets copies. Several generators become one
   clip with a stack of them. See [Select and move generators](Generators.md#select-and-move-generators).

What can become a clip is on [Generators](Generators.md#what-a-generator-is) and [Assets](Assets.md).

### Start and select

- **Click the clip picture** to start it.
- **Click its name tag** to select it (violet). The *Layer* window shows its stack and the section *Clip Settings*.
  Click the tag again to deselect.

### Move, copy, delete

- **Move:** drag the clip by its name tag to an empty cell. A live clip plays on there, unless another
  clip plays in that layer.
- **Copy:** hold Ctrl when you let go.
- **Onto another clip:** the whole stack of the clip you drag is stacked onto that clip, after its own entries, in
  its order and each entry with its settings. The clip settings (name, *Trigger*, *Inputs*, *Autoplay*, *Macros*) stay
  those of the clip it lands on; links of the dragged clip's macros to its entries do not come along. The clip you
  dragged goes, unless you hold Ctrl.
- **Delete:** select the clip (its name tag) and press Delete (or Backspace, the delete key of a Mac). The clip goes
  with its whole stack. Not while *Live* is on. The clip also goes when you remove the last entry of its stack in the
  *Layer* window (× on each).
- **Undo:** Ctrl + Z (or the undo button of the top bar) takes back each of these, also a clip you made and an asset
  you stacked onto a clip: see [Undo and redo](The-Screen.md#undo-and-redo). A clip that was live is live again.

### Right click on a clip or a layer

A right click on a clip (its picture or its name tag) opens its menu, a right click on the name tag of a layer the menu
of the layer. Not while *Live* is on. Ctrl + Z takes back everything but Start and Stop.

| Entry | What it does |
|---|---|
| *Start* / *Stop* | Starts the clip, or stops its layer when it plays. |
| *Rename…* | A new name for the clip or the layer. |
| *Duplicate* | A copy with all its settings in the next empty cell to the right. |
| *Plays while held* | The setting *Trigger*: with a check mark the clip plays while you hold its picture (*Hold*). |
| *Skipped by autoplay* | The setting *Autoplay* › *Exclude*. |
| *Delete* | Deletes the clip with its whole stack. |
| *Stop the layer* (layer) | The Stop button of the layer. |
| *Delete all clips of the layer* (layer) | Empties the row. The layer keeps its settings. |

### The stack of a clip

The list at the left of the *Layer* window has one button per asset of the selected clip. Click one to see its
controls, × removes it (the controls of the last entry show then). *LayerBlend* of a layer cannot be removed.

## Live and next clips

| What you see | Means |
|---|---|
| Green ring and *Live* badge | The clip is on air. |
| Dashed green ring | The clip is fading in (a transition is running). |
| Amber ring and *Next* badge | You started this clip while a transition was running. It plays when the fade ends. |

- Only one clip waits as *Next*. Start another one during the fade and it takes the place.
- Start the clip that is fading in again to cancel the *Next* clip.
- A clip with *Transition* 0 cuts at once, also during a fade: the fade ends there and the *Next* clip is dropped.
- Click the live clip during a fade: it waits as *Next* and comes back when the fade ends.

## Transport buttons

Each layer has two rows of three buttons.

| Button | Tooltip | What it does |
|---|---|---|
| Backward | *Autoplay backwards* | Autoplay goes to the left, wraps at the start. |
| Random | *Autoplay random* | Autoplay in random order: every column once, then a new order. Never the clip that plays already. |
| Forward | *Autoplay forwards* | Autoplay goes to the right, wraps at the end. With no clip live it starts with the first. |
| Previous | *Previous clip* | Starts the clip to the left of the live one. |
| Stop | *Stop the layer* | Turns autoplay off and stops the layer. No clip is live. |
| Next | *Next clip* | Starts the clip to the right of the live one, or the first clip of the layer when none is live. |

- The three autoplay buttons are toggles, only one can be on (green). Click it again to turn autoplay off.
- The transport buttons and the column buttons have notches: drag from them to [link](Linking.md#make-a-link) them.
  They have no options, so map them with [MIDI learn](MIDI.md#map-a-control-with-midi-learn).

## Autoplay and Duration

1. Press *Play* in the [timeline bar](Timeline.md#the-transport-bar). Autoplay counts the beats of the timeline, so it
   waits while the timeline is stopped (a message says so).
2. Set the *Duration* of the layer in *Layer Settings* › *Autoplay*.
3. Turn on one of the autoplay buttons.

- On a layer without a live clip the first clip starts right away, the next one after *Duration*.
- Starting a clip by hand starts the count again. So does a jump back of the timeline.
- Autoplay, *Previous clip* and *Next clip* skip clips with *Trigger* set to *Hold* and clips with *Exclude* on.

## Clip settings

| Setting | What it does |
|---|---|
| *Name* | The name on the tag of the clip. |
| *Trigger* | *Normal*: a click starts the clip. *Hold*: the clip plays while you hold the picture (or its column button); on release the last *Normal* clip of the layer comes back. If none was started since the layer last stopped, the layer stops. A timeline cue starts a *Hold* clip like a *Normal* one: it plays until something else starts. |
| *Inputs* | For each input of the clip: which layer it gets its picture from. See below. |
| *Autoplay* › *Exclude* | Autoplay, *Previous clip* and *Next clip* skip this clip. |
| *Autoplay* › *Duration* | The play time of this clip in beats. *Layer* (-1) uses the *Duration* of the layer. |
| *Autoplay* › *Transition* | The fade time of this clip. *Layer* (-1) uses the *Transition* of the layer. It also counts when you start the clip by hand. |
| *Macros* › *Macro 1* … *Macro 8* | Eight sliders you can link to anything inside the clip. |

### Inputs: Relative / Absolute

Effects that take a picture can use another layer as their input. The two lines above the inputs spell out both
rules.

- **Relative:** the number counts from the layer of the clip. 1 = the layer below, −1 = the layer above, 0 = off.
- **Absolute:** the number names one fixed layer, wherever the clip sits: 1 = *Layer 1*, 2 = *Layer 2*, 0 = off.
  It used to count from 0, so 1 = *Layer 2* and *Layer 1* was out of reach (#374).
- A new clip starts with its first input (an input named `input` or `iChannel0`) at 1, the layer below, and the
  others at 0.
- A project saved before #374 is migrated when it loads (format 3 → 4): every saved Absolute value from 1 up gets
  +1, so an existing link stays on the layer it was wired to. The files of the project are kept in `.backup_v3`.
- An input at 0 (off) gets no layer. The first input of the clip then takes the picture on the [In port](#the-in-port).

### The In port

*In* at the bottom left of the Clipview takes a picture from outside: [link](Linking.md#make-a-link) the *Out* of a
generator, a video or a camera to it.

- Every clip whose first input is set to 0 (off) gets that picture there: the one input of a generator, or the first
  input of a shader named `input` or `iChannel0`. The other inputs of a clip at 0 stay empty.
- A new clip starts with its first input at 1 (the layer below): set it to 0 to use *In*.
- Like the layer inputs, a clip gets it when it is live.
- With nothing linked to *In*, an input at 0 stays empty, as in projects of before.

## Macros

Macros let one set of knobs control whichever clip is playing.

1. In each clip, link its *Macro 1* … *Macro 8* to the effect values you want to play with (see [Linking](Linking.md)).
2. In the settings of the layer, turn on *Map to clip macros*.
3. Map *Macro 1* … *Macro 8* of the layer to your controller (see [MIDI](MIDI.md)).

When a clip starts, the layer macros jump to the macro values of that clip. Moving a layer macro then moves the same
macro of that clip.

## Live

*Live* in the top left corner locks the grid for playing:

- clips cannot be moved and no asset can be dropped on the grid;
- the name tags of the clips become plain labels, so no clip can be selected by accident (also clips that come in
  during *Live*, from the AI chat or an undo);
- starting clips, the columns and the transport keep working.

*Live* is saved with the project. It is the lock of one Clipview; [show mode](Timeline.md#show-mode) locks the whole
program.

## What is saved

With the [project](Getting-Started.md#what-is-saved-with-a-project): the size of the grid and of its cells, *Live*, and
every clip, layer and stack with its settings, links and MIDI mappings. The clips that are live are saved too: they run
again when the project opens, also when it comes back from the [autosave](Getting-Started.md#autosave) after a crash. Save a Clipview with everything in it as a
[preset](The-Screen.md#the-menu-of-an-area) to use it in another project.

## See also

- [CueList](CueList.md)
- [Linking](Linking.md)
- [Timeline](Timeline.md)
- [Video](Video.md)
- [Generators](Generators.md)
- [Assets](Assets.md)
- [Shortcuts and tips](Shortcuts-and-Tips.md)
