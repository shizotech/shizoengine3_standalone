# LED controller: test on the ESP32-P4 board

The firmware got a show of its own (scenes, animations from VibeVJ, beat from DJ Watch or the microphone), RGBW / RGBWW
LEDs, a new website with effects in 3D and the generator *LEDController* in VibeVJ. Checked on Linux only: the scripts and the C++ parts in
tests, the pages in a browser, VibeVJ with a simulated controller, and the firmware compiles and fits. **Nothing ran on
a board.** Needs an ESP32-P4 on the LED controller board, an RGB strip and, if there is one, an RGBW strip (SK6812
RGBW); a phone; for one part DJ Watch with a CDJ.

Write what failed (with the serial log) as a comment on the PR.

## Install

- [ ] Before the update: *Back up* what the device has (its `segments.json` and `effects.json`).
- [ ] Flash the **firmware first** (USB or OTA), then all files of `data/` with `_flash_files_over_network.shio`.
- [ ] The device starts, keeps its outputs (as strips in *Setup*), `http://<its address>` shows the new page. The serial log has no `Syntax Error`, no watchdog reset.

## LEDs

- [ ] The RGB strip has the right colours as before (*Effects*, *Solid* in red, green, blue).
- [ ] An output on *RGBW*: red, green, blue, white. White lights the white LED and not the three colours.
- [ ] Two outputs, one RGB, one RGBW, at the same time: no flicker, no wrong colours on either.
- [ ] VibeVJ: *Outputs to LED Mapper*, a picture as input: both strips show the right part of it, no shift at the end.
- [ ] Frame rate at the real LED count is steady (no stutter) while the page is open on the phone (*System*
      shows the frames per second; write the number and the number of LEDs down).

## Website and 3D setup

- [ ] No known Wi-Fi near: the controller opens its own; a phone that joins opens the page by itself (iPhone, Android).
- [ ] *System*: *Search* lists the networks. Pick one, restart: it is in the network. The same with a wrong password: its
      own Wi-Fi comes back and stays, it does not restart again and again.
- [ ] The picture on the page runs without long stops and shows what the LEDs do.
- [ ] VibeVJ: 8 groups (Cyberflowers) with a place on the stage, *Send 3D setup to the controller*: the page shows them
      where they are. *Find* on a piece lights that flower: green at its first LEDs, red at its last ones. If the
      petals come in another order, change the order of the segments in the LED Mapper and send again.
- [ ] An effect over the whole setup, on every flower the same, one flower after the other; another arrangement.
- [ ] A long show (an hour) with the page open: no restart, no freeze.

## Show and beat

- [ ] The page on the phone: save a scene, switch scenes, brightness, blackout, speed.
- [ ] *Mic* with music in the room: the BPM is right after about 10 s, the flash is on the beat.
- [ ] Restart without a network and without a computer: the last scene comes back and follows the music.
- [ ] DJ Watch in the same network, a deck playing: *Auto* switches to DJ Watch, the BPM is that of the deck, the first
      beat of the bar is right. Stop the deck: it goes on with the microphone without a jump.
- [ ] *Change scenes by itself* with DJ Watch: the scene changes at the next part of the track.

## Animations and backup

- [ ] Record 4 bars in VibeVJ with the timeline running, *Play*, close VibeVJ: the animation goes on, on the beat.
- [ ] The show does not stop for long while the animation is sent (each part is written in one go).
- [ ] *Back up controller*, delete a scene, *Restore on controller*: the scene is back.
- [ ] *Save layout on it*, new project, *Load layout*: the LED Mapper has the layout.
