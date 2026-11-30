# anima drivers, run in Chrome (11-28)

A scratch tab on `http://127.0.0.1:1794/@fs/<tree>/systems/anima/src/skins/chrome/drivers/index.js`, so no second anima client boots. One click for audio activation. The real `Microphone` and `Speaker` from `systems/ghost/subjects/app/prototypes/`, a box of `{ drivers: { audio, microphone, speaker } }`. `navigator.mediaDevices.getUserMedia` stood in by an oscillator at gain 0.5 into a `MediaStreamDestination` (the origin's permission reads `prompt`), restored after.

```json
{
  "microphone": { "claimed": true, "rate": 16000, "permission": "granted", "frames in 500 ms": 8, "pts": [0, 0.064, 0.128], "level": 0.354, "speaking": true },
  "muted": { "paused": true, "frames grown in 250 ms": 0, "level": 0.353 },
  "resumed": { "frames grown in 250 ms": 4 },
  "released": { "claimed": false, "level": 0, "track": "ended", "error": null },
  "track ended": { "claimed": false, "error": "track ended" },
  "denied": { "claim rejects": "NotAllowedError", "permission": "denied", "claimed": false },
  "speaker, 1 s of silence": { "at 300 ms": { "playing": true, "played": 0.2 }, "at 1500 ms": { "playing": false, "played": 1 } },
  "speaker, flushed mid-play": { "playing": false, "played": 0 },
  "speaker, released": { "claimed": false, "error": null },
  "context": { "state": "running", "rate": 16000 }
}
```
