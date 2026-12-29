# Shiro

*He smells what you cannot see.*

A short horror game you play in the browser. You are **Shiro**, a small white dog. One night in Kalidhar, a hill village in Kumaon, a dead man follows you and your owner Hana home to her grandmother's haveli. She can't see him. You can.

**Play:** https://creatosaurus-om.github.io/shiro/

- About 60 to 90 minutes, in four chapters. Your progress is saved in the browser.
- Voices in Hindi, subtitles in English or Hindi.
- Keyboard and mouse, or touch. Headphones on, lights off.
- Contains sudden scares and flickering lights (both can be turned off in Settings).

## Controls

| | Keyboard | Touch |
|---|---|---|
| Move | W A S D | drag on the left |
| Look | mouse | drag on the right |
| Smell | hold Q | Smell |
| Bark (hold to howl in the last chapter) | Space | Bark |
| See in the dark | F | See |
| Hide / act | E | the action button |
| Sprint | Shift | hold Sprint |
| Menu | Esc | Menu |

## What is in this repository

- `index.html`: the whole game in one file (the page GitHub Pages serves).
- `source/`: the source it is built from (`node source/build.cjs` from inside `source/`, after `npm install`, writes `dist/index.html`). See `source/DESIGN.md`.
- `CREDITS.md`: third-party models, textures and sounds and their licences.
