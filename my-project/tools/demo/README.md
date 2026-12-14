# How the demo video is made

This folder builds `demo/tradedesk-tour.mp4`. It is **not** part of the app — the
app is plain HTML, CSS and JavaScript and needs nothing from here. Nothing in
this folder runs in a browser that a user opens.

Three small scripts:

| file | what it does |
|---|---|
| `serve.js` | a tiny static web server, so the tour can open the app at `http://` instead of `file://` |
| `tour.js` | drives the real app in a real browser and records it, captions and all |
| `voice.js` | lays the spoken clips onto a silent track, and joins that track to the picture |

## What they need

- **Node** — already here.
- **Playwright** — `tour.js` loads it from `$QA_DIR/node_modules/playwright`
  (default `/tmp/qa`).
- **ffmpeg** — for measuring and joining audio and video. `sudo apt-get install ffmpeg`.
- **Piper** — an offline text-to-speech program, and one voice file.
  `tour.js` reads `$PIPER` (default `/tmp/tts/piper/piper`) and `$VOICE`
  (default `/tmp/tts/en_US-lessac-medium.onnx`). Both are downloaded, not kept in
  this repository, because the voice file alone is 63 MB.

## How to run it

```
node tools/demo/serve.js . 8899          # in one terminal, from my-project/
node tools/demo/tour.js                  # in another
node tools/demo/voice.js
```

`tour.js` writes its recording and `marks.json` into `$OUT` (default
`/tmp/tour/out`). `voice.js` reads `marks.json`, adds the voice, and copies the
finished file and its poster frame into `$DEST` (default `my-project/demo`).

Both print what they did. `tour.js` ends with `steps that did not work` — that
line should say `none`.

## The idea worth keeping

The voice is made **before** the recording. Every line is spoken on its own and
measured, so the recording knows how long to hold each line on screen. That is
why the voice and the caption always start together, and why a slower voice makes
a longer video instead of a rushed one.

If you want to re-record after changing the app, edit the `scenes` list in
`tour.js`. Each beat has a `line` — which is both what the voice says and what
the caption shows, so the two can never drift apart — and a `run`, which is what
is done on screen while the line is being said.
