# Computer Navigation Skill (GUI Execution System)

This skill adds mouse/keyboard controls aswell as a tool to get a screenshot of the desktop.

## Coordinates

`bbox_2d` and `coordinates` are normalized integers in the range 0-1000 relative
to the screenshot: `[0, 0]` is the top-left corner and `[1000, 1000]` the
bottom-right corner. Screenshot pixels (for example `[1280, 720]` on a
2560x1440 desktop) are accepted too when a model emits them.

`move_mouse` translates the point through the captured monitor's physical screen
rectangle, so coordinates are correct on secondary monitors and under display
scaling as well as on the primary monitor. The keyboard tools `type_text` and
`send_keys` move the mouse to `coordinates` and left-click to focus the element
before typing or sending the key combination.