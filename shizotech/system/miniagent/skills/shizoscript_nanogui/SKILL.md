# Shizoscript Nanogui

(!) This skill requires the `shizoscript` base skill to be loaded first.
(!) Do not rely on knowledge of the original nanogui library: this is a
from-ground-up shizoscript version with different names and members.

## Docs lookup

Always verify the widget types and members before using them:

    shizoscript_docs("nanogui")
    shizoscript_docs("nanogui.widget")
    shizoscript_docs(["nanogui.md"])

`nanogui.md` is the full nanogui guide in the shizoscript skill docs.

## Shader source at runtime

`nanogui.shader` renders a fragment shader to a texture. Its source can be set
and changed at runtime:

    s = screen.shader();
    s.fragment_source("void main() { fragColor = vec4(1.0, 0.0, 0.0, 1.0); }");
    s.vertex_source("...");
    s.source_file("path/to/shader.glsl");
    s.reload();   // re-reads source_file

Changing the source marks the program stale. On the next render the program is
rebuilt from the new source, with these rules:

- if the source checksum is unchanged, the cached program is reused;
- if a new source fails to compile, the last working program keeps rendering;
- `compile_error()` returns the compile error and `report_compile_error()`
  writes it to the log; the error clears when a source that compiles is used;
- a broken source is not compiled again every frame for the same checksum.

This is tested by `_testing/nanogui/shader_source_change.shio` (broken source
keeps the last good program and reports `compile_error()`).
