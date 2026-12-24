# quillet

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
| Functions | `sin cos abs floor fract sqrt min max step length noise smooth mix clamp` |
| Operators | `+ - * / % ^ < >` |
| Also | `name = ...` on earlier lines, `#` comments |

## How it works
Your program is split into tokens, parsed, checked and turned into a fragment shader, so the graphics card does
the drawing. Mistakes are reported with a line, a column and a guess at what you meant, and the last working
picture stays up while you fix them.

There are no loops, and your names never reach the shader, which keeps a shared link from doing anything except
draw. A link carries the whole program, so there is no server.

No framework, no build step, no dependencies.

## Run it
```sh
python3 tools/serve.py   # http://localhost:8000
node --test              # unit tests
```
Needs WebGL2.

## Where it is
Early. It draws in one brightness channel only: no colour, shapes or layers yet. Tested in Firefox.

[MIT](LICENSE). [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) is under the OFL.
