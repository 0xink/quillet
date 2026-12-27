# quillet

[![CI](https://github.com/0xink/quillet/actions/workflows/ci.yml/badge.svg)](https://github.com/0xink/quillet/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/0xink/quillet?color=555)](LICENSE)
[![Live demo](https://img.shields.io/badge/live_demo-try_it-555)](https://0xink.github.io/quillet/)

A tiny language for moving pictures. Type a few lines and the picture changes as you type.

**[Try it live](https://0xink.github.io/quillet/)**

![The editor](docs/editor.png)

## The language
The last line is the picture: `0` is empty, `1` is full. That number is worked out for every pixel, every frame.

```
# a flower that turns
petals = cos(a * 7 + t) * 0.18 + 0.6
smooth(0.02, 0, abs(r - petals)) + smooth(0.14, 0.12, r)
```

| | |
|---|---|
| Inputs | `x y` position, `r a` distance and angle from the centre, `t` seconds, `mx my` pointer, `pi tau` |
| Functions | `sin cos atan exp log abs floor fract sqrt min max step length noise smooth mix clamp` |
| Operators | `+ - * / % ^ < >` |
| Loops | `repeat 20` … `end`, with `i` counting the turns |
| Memory | name a value `keep` or `keep2` and read it next step with `past(dx, dy)` or `past2(dx, dy)` |
| Also | `name = ...` on earlier lines, `#` comments |

The examples include cells that multiply, a ray-marched gyroid, warped noise like marble, a phased antenna
array, and Julia and Mandelbrot sets. It opens on an example unless you follow a shared link, and your last two edits wait in the Examples
menu. They're only saved in your browser.

## How it works
Your program is split into tokens, parsed, checked and turned into a fragment shader, so the graphics card does
the drawing. Mistakes are reported with a line, a column and a guess at what you meant, and the last working
picture stays up while you fix them.

Your names never reach the shader, so a shared link can only draw. Loop turns and the total work per pixel are
capped, so it cannot ask for unlimited work, though a heavy program can still be slow on a weak graphics card.
A link carries the whole program, so there is no server.

No framework, no build step, no dependencies. The frame rate can be capped at 30 or 60 to keep a laptop quiet.

## Run it
```sh
python3 tools/serve.py   # http://localhost:8000
node --test              # tests
```
Needs WebGL2. The shader test also needs `glslangValidator`, and is skipped without it.

## Where it is
Early. It draws in one brightness channel only: no colour, shapes or layers yet. Tested in Firefox.

[MIT](LICENSE). [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) is under the OFL.
