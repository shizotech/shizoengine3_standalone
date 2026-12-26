# Templates

A folder here is a project to start from: a saved project, copied from `projects/`. It is listed in the *Projects* tab
of the sidebar and opens as a new project without a name (`env.open_template` in `__init__.shio`).

## A card on the start screen

A template with a `start.json` is offered on the start screen of an empty project too
(`engine/generators/start_screen.shio`, 2026-12-25). There is room for four cards.

```json
{
	"title": "VJ set",
	"text": "Clips in layers, mixed live",
	"opens": "Opens: Clipview with 12 clips, Show",
	"order": 1
}
```

- `order`: the place, 1 is the left one. `opens` names the views, about 45 characters fit.
- `start.jpg`: the picture of the card, 640 x 360. Take it from the running template (`vibevj_screenshot`), what it makes
  and not the whole window.
- A click opens the template and starts the timeline, so a template with a card has something to see at once: clips that
  run, a generator that is linked to the beat.
- Only assets that come with VibeVJ, no files of your own, no device (a missing node or projector is not an error of the
  template, but it must look right without one). Save it with the tab in front that it is about.
- A template that is changed by hand in the JSON files: open and save it again, so it has the current format.
