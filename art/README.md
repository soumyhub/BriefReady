# Pictures and sounds

Everything you see and hear is made by files in this folder. There are no stock pictures, no recordings and no samples, so there is no licence to clear. All of it was made with Claude.

| What | Files | Made by | State |
|---|---|---|---|
| Palace: closed, half open, 4 opening steps, open, fully lit | `public/scene/palace-*`, `home-*` | `palace/hawa-evening.html`, `palace/anim.mjs`, `palace/web.mjs` | Final |
| One window up close, phone palace, login cards | `public/scene/window-*`, `phone-*`, `client-*`, `developer-*` | the same three files | Final |
| Clouds that repeat without a seam | `public/scene/clouds-1600.webp` | `palace/web.mjs` | Final |
| Camel and the man who leads it, 24 frames | `public/scene/camel-1620.webp` | `camel.mjs` | Final. A flat drawing, because it is always small |
| Flags, stars, lamps, dust, fireflies | drawn live | `src/components/environment/Ambient.tsx` | Final |
| Music, 48 seconds, repeats | `public/sound/evening.mp3` | `make_sound.py` | Our own tune, played by a computer. Real musicians would sound richer |
| Nine short sounds in one file | `public/sound/touches.mp3` | `make_sound.py` | Final |

Two sets come from the first version of the same 3D scene: `far-1440.webp` and `approve-*-840.webp`.

## Make them again

- Palace: see the top of `palace/anim.mjs`.
- Camel: `node camel.mjs ../public/scene` (needs `sharp`; it also writes `preview.png`, which you can delete).
- Sounds: `python3 make_sound.py ../public/sound` (needs `numpy`, `scipy` and `ffmpeg`). It prints the start and length of each short sound. If they change, copy them to `src/components/audio/sound.ts`.

## If you want recorded music later

Replace `public/sound/evening.mp3` and set `LOOP` in `src/components/audio/sound.ts`. The file should be an MP3, stereo, 80 to 128 kbps, 40 to 90 seconds, with no singing, and it must repeat without a gap. Use only a recording that you own or have written permission to use.

Text for a musician or a music generator:

> Slow instrumental evening music from Rajasthan, 80 beats per minute, major mood like raag Mand. Ravanhatta plays the main tune, a flute answers. Soft dholak, light khartal, a little morchang, quiet tanpura underneath. Warm, calm, no vocals, no big ending. It must loop without a gap.

## If you want a painted camel later

Replace `public/scene/camel-1620.webp`. It must be a WebP with a clear background, 1620 x 708 pixels, 6 columns and 4 rows, 24 frames of one walking cycle, each frame 270 x 177 pixels. The feet stand 10 pixels above the bottom of each frame.

> Side view, walking to the right. A tall decorated camel with a red and gold saddle cloth, green cushion and tassels. A Rajasthani man in a white angarkha, dhoti, red sash and orange pagdi walks ahead and holds the rope. Warm evening light from the left, soft purple shadows, clean storybook style, same size and position in every frame, clear background.
