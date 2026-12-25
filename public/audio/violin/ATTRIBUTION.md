# Solo Violin Multi-Sample Audio Attribution

The 38 self-hosted stereo solo violin recordings in this directory originate from the open-source acoustic instrument sample collection **Versilian Studios Chamber Orchestra 2 Community Edition (VSCO-2-CE)**:

- **Upstream Repository**: `sgossner/VSCO-2-CE` (`Strings/Solo Violin/`)
- **License**: Creative Commons Zero 1.0 Universal (**CC0 1.0**, Public Domain Dedication, `https://creativecommons.org/publicdomain/zero/1.0/`)
- **Included Articulation Sets**:
  - **15 Stereo Arco Vibrato** (`G3.mp3` – `C7.mp3`, from `Arco Vib/LLVln_ArcoVib_*_f.wav`)
  - **11 Stereo Spiccato** (`spic-G3.mp3` – `spic-C6.mp3`, from `spic/LLVln_spic_*_v2_rr1.wav`)
  - **12 Stereo Pizzicato** (`pizz-G3.mp3` – `pizz-A6.mp3`, from `Pizz/LLVln_Pizz_*_f_RR1.wav`)
- **Local Processing for PianoVis Violin Edition**:
  - Leading silence trimmed and onsets aligned uniformly across registers so attacks speak crisply with minimal latency.
  - Per-note stereo RMS loudness balanced smoothly across G3–C7 with gentle upper-register headroom trimming.
  - Matched stereo zero-crossing steady-state loop points and slur-continuation offsets measured per Arco sample.
  - Self-hosted locally under `/audio/violin/*.mp3` with zero external CDN requests at runtime.
