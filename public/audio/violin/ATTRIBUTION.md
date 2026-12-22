# Solo Violin Multi-Sample Audio Attribution

The 15 self-hosted solo violin recordings in this directory (`G3.mp3`, `A3.mp3`, `C4.mp3`, `E4.mp3`, `G4.mp3`, `A4.mp3`, `C5.mp3`, `E5.mp3`, `G5.mp3`, `A5.mp3`, `C6.mp3`, `E6.mp3`, `G6.mp3`, `A6.mp3`, `C7.mp3`) originate from the open-source acoustic instrument sample collection:

- **Upstream Repository**: `nbrosowsky/tonejs-instruments` (`samples/violin/`)
- **License**: Creative Commons Attribution 3.0 Unported (**CC BY 3.0**, `https://creativecommons.org/licenses/by/3.0/`)
- **Local Processing for PianoVis Violin Edition**:
  - Leading dead silence trimmed while preserving ~10 ms natural rosin bow-catch onset for low-latency playback.
  - Per-note RMS loudness balanced smoothly across G3–C7 so register and string transitions have uniform acoustic energy.
  - Self-hosted locally under `/audio/violin/*.mp3` with zero external CDN requests at runtime.
