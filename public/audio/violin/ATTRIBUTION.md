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
  - 离线按左右声道均方根电平分别校准，保留原有立体声时间差。按音区轻微均衡琴箱与琴桥频段，按奏法调整电平并预留峰值余量。长弓 A3 和拨弦 G4 保留原文件。
  - 在最终 MP3 解码波形上逐音测量 15 个长弓采样的双声道稳态过零循环点与连奏入口。
  - Self-hosted locally under `/audio/violin/*.mp3` with zero external CDN requests at runtime.
