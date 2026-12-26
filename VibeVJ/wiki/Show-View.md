# Show view

The *Show* view answers two questions on one page: where does each picture go, and is everything ready? It sets nothing
up itself. It follows the project while you work, and a click on a card leads to the thing it shows.

![The Show view: two clips, the Clipview, LEDMapper and MapLab, an LED node and a display without a picture](media/show-view.png)

## Open it

1. Make a view tab with **+** in the top bar.
2. Click the tile *Show* in the [empty area](The-Screen.md#an-empty-area).

A tab of its own is a good place: one click before the show, and one click back.

## The way of the picture

The picture goes from left to right. A line joins two cards when one takes the picture of the other.

| Column | What is in it |
|---|---|
| *Pictures* | The live clips, and shaders, videos and cameras that run outside a Clipview |
| *Mix* | Every [Clipview](Clipview.md) and [CueList](CueList.md) with the number of layers that are live |
| *Mapping* | [MapLab](Output-and-Devices.md#maplab) and [LEDMapper](Output-and-Devices.md#ledmapper) |
| *Outputs* | Displays, Spout / Syphon and NDI, the Art-Net nodes of the LEDs |

The small pictures are live. The dot of a card says how it is:

- **Green:** it is seen or sent.
- **Grey:** it runs, but nobody sees it. *Hidden behind Layer 1* means that a layer above has the blend mode *No Blend*
  and covers it; *Hidden by Solo or Bypass* names the [buttons of the layer](Clipview.md#solo-and-bypass).
- **Yellow, with a yellow frame:** something is missing. *No picture arrives here*, or *Goes nowhere yet*.

## A display without a picture

A display with the role *Output* ([*Settings* › *Display*](Settings.md#display)) that gets no picture has a yellow
card. Click *Choose a picture* on it and pick one: it is shown on that display at once, full screen. In
[show mode](Timeline.md#show-mode) the button is not there.

## Lamps

One dot per lamp of the [fixture setup](Output-and-Devices.md#fixtures), in the colour it gets now. A black dot is a
lamp that is dark.

## Ready for the show?

| Line | Green when |
|---|---|
| Project | it has a name, so Ctrl + S saves it |
| Outputs | at least one is on, and none lacks a picture |
| Blackout | it is off |
| Lamps | none has a problem with its address or its node (only with lamps in the project) |
| Clock | the [timeline](Timeline.md) runs. What follows the beat waits for it |

The list shows what VibeVJ knows. Whether the projector is on and the lamps answer, only a look at the stage tells: see
[The night of the show](Tutorial-Show-Night.md).
