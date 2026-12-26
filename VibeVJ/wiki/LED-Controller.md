# LED controllers

Our own LED controllers (the ESP32-P4 board with 4 to 16 outputs) show what VibeVJ sends, and they run a show of their
own when no computer is there: scenes, animations recorded in VibeVJ, the beat from DJ Watch or from the microphone on
the board. The generator *LEDController* (`Generators` › `Network`) is their place in VibeVJ, and every controller has
a website of its own for phone and computer: effects that run through the whole 3D setup, arrangements, scenes, Wi-Fi.

![The LEDController window: its show on the left, animations, LED Mapper, backup and the QR code further down](media/led-controller.png)

## Connect one

1. Plug the controller into the network of the computer (cable, or the Wi-Fi picked on its website, *System*).
2. Add *LEDController* and pick the controller at the top. The line below shows its address, the number of LEDs, whether
   it *shows VibeVJ* or *runs its own show*, and the free space for animations.
3. Click *Outputs to LED Mapper*. An [LED Mapper](Output-and-Devices.md) that is open gets a group with one strip per
   output: number of LEDs, RGB / RGBW / RGBWW and addresses are right. Move the strips to where they are in the picture.

"Connected, but its firmware is too old for this" means the controller needs the current firmware and scripts first.

What hangs on the outputs is set on the controller itself: open its address in a browser. *Setup* has the pieces, *LEDs*
the outputs. *LED type* is *RGB* (WS2812 and the like), *RGBW* (SK6812 RGBW) or *RGBWW* (warm and cold white). When red and
green are swapped, change *Color order*.

## Its own show

*Run its own show* makes the controller ignore what VibeVJ sends. Without it, VibeVJ has the LEDs, and 10 s after the
last data its own show goes on by itself.

- **Scenes**: a button per scene. Scenes are saved on the website (*Save what plays now*): the effect with its colours, or
  the animation that plays, with or without the arrangement. Button 1 is always scene 1, so a MIDI pad stays on it.
- **Brightness**, **Speed**, **Blackout**: only for its own show. What VibeVJ sends stays as it is.
- **Beat**: *Auto* takes DJ Watch while a deck plays, else the microphone on the board while it hears music, else the
  last tempo. *Fixed* is the tempo tapped on the website. The line below says what it follows right now.
- **Change scenes by itself**: the next scene after *Bars per scene*. *With DJ Watch: on a new part or cue* changes when
  the track goes to its next part (break, drop) or reaches a memory cue.

The controls follow the controller: a change on the phone moves them here too. All of them can be linked and mapped to
MIDI. Opening a project does not change the show of a controller.

## The 3D setup

The controller knows where each LED is. With that its own effects run through the whole setup, without VibeVJ: a wave
from left to right over all flowers, the same on every flower, or from one flower to the next.

1. Map the LEDs in the [LED Mapper](Output-and-Devices.md), one group per piece (a flower, a panel), one segment per
   part (a petal). Groups that are on the stage are taken with their place in 3D, the others as they are on the picture.
2. Click *Send 3D setup to the controller*. All groups whose node is this controller go there.
3. On the website of the controller, *Setup* shows it. *From VibeVJ* is the arrangement as you mapped it. *+ Another one* adds
   one with the same pieces: *Circle*, *Row*, *Grid*, *Arc*, *Tunnel* or *Free*. Drag a piece onto another one
   to swap them.
4. Pick a piece to place it by hand: *Turn*, *Tilt down* and *Swivel* turn it in space, *Left and right*, *Height* and
   *Depth* move it. *Turn all like this* gives every piece the same turn. In the picture drag it in *Front* (sideways and
   up) or in *Top* (sideways and in depth). The effects follow at once, so set the pieces up the way they hang.

An effect of the controller goes by the place of the pieces. A recorded animation does not: it stays as it was recorded.

![The same eight flowers in three arrangements](media/led-controller-arrangements.png)

Sending again replaces *From VibeVJ* and keeps the arrangements made on the controller, as long as the number of groups
is the same. Without a mapping, build the setup on the website, *+ Add a piece*: *8 Cyberflowers in a circle*, or single
pieces (*Cyberflower*, *Ring*, *Strip*, *Matrix* and more), with *Find*
to light a piece.

## Animations

An animation is a recording of what VibeVJ sends to this controller. It lies on the controller and plays without a
computer.

1. Let VibeVJ send the picture to the controller (LED Mapper).
2. Type a *Name* and set the *Length in bars*.
3. Click *Record what VibeVJ sends*. While the timeline plays, the recording starts on the next bar. Without the
   timeline it starts at once and lasts as long as the bars take at the current BPM.
4. The animation is sent to the controller and shows in the list. *Play* and *Delete* act on the picked one.

Recorded with the timeline, an animation follows the beat on the controller, also at another tempo. An animation with
the same name is replaced. One can be up to 4 MB. An animation belongs to the LED setup it was recorded with: after a
change of the number or type of LEDs, record it again.

## Save and restore

- *Save layout on it* puts the layout of the LED Mapper on the controller, *Load layout* takes it from there: plug the
  controller into another computer and the mapping is there. *Load layout* replaces what the LED Mapper has now.
- *Back up controller* writes everything (LED setup, effects, scenes, animations, saved layout) into a folder in
  `led_controllers` next to VibeVJ. Pick a backup and click *Restore on controller* to write it back, or onto a second
  controller that should do the same. The name, network and Wi-Fi settings of a controller are not part of it.

## The website

![The website of a controller on a phone: Play, Effects, Setup](media/led-controller-phone.png)

Scan the QR code in the section *Phone*, or type the address of the controller into a browser. The phone or computer has
to be in the same network. It needs no VibeVJ. The live picture of the LEDs in 3D is always there.

- **Play**: brightness, blackout, scenes, the arrangement, the change by itself, the beat (*Tap tempo*), animations, a
  sleep timer.
- **Effects**: an effect, its colours, its speed in beats, whether it follows the sound. *Runs over* is the whole setup,
  every piece the same, one after the other or mirrored. Several *Layers* go on top of each other, each for all pieces
  or only for some, or only for the petals.
- **Setup**: the pieces and their arrangements.
- **LEDs**: the outputs, their LED type, color order and current limit.
- **System**: Wi-Fi, name, address, state, backup into a file, restart.

A website that keeps your projects can send scenes to the controller and fetch its setup and scenes. The page of the
controller then opens, shows what would be added or where it would go, and waits for *Add* or *Send*. Wi-Fi names and
passwords never leave the controller.

**Wi-Fi**: without a network the controller opens a Wi-Fi of its own. Join it with the phone and the page opens by
itself, or open `http://192.168.4.1`. *System*, *Search*, pick a network, type its password, *Save and connect*. When the password is wrong the
controller opens its own Wi-Fi again.

Anyone in this network can open the page: keep the controllers in a network of your own.
