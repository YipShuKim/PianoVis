# Solo Classical Guitar Multi-Sample Audio Attribution

The 18 self-hosted solo classical (nylon-string) guitar recordings in this directory (`E2.mp3`, `Fs2.mp3`, `A2.mp3`, `B2.mp3`, `D3.mp3`, `E3.mp3`, `G3.mp3`, `A3.mp3`, `B3.mp3`, `Cs4.mp3`, `E4.mp3`, `Fs4.mp3`, `A4.mp3`, `B4.mp3`, `Cs5.mp3`, `E5.mp3`, `G5.mp3`, `As5.mp3`) originate from the open-source acoustic instrument sample collection:

- **Upstream Repository**: `nbrosowsky/tonejs-instruments` (`samples/guitar-nylon/`)
- **Original Recording Credit**: Freesound `11573__quartertone__classicalguitar-multisampled` (as listed in upstream `sample-source-info.txt`)
- **License**: Creative Commons Attribution 3.0 Unported (**CC BY 3.0**, `https://creativecommons.org/licenses/by/3.0/`)
- **Range & Spacing**:
  - Covers `E2` (MIDI 40) through `As5` (MIDI 82) at 2–3 semitone intervals, including all 6 open strings (`E2`, `A2`, `D3`, `G3`, `B3`, `E4`) at exact recorded pitch.
  - Every standard 19-fret classical guitar pitch (`E2`–`B5`, MIDI 40–83) sits within `±1` semitone of a real recording; `C6` (MIDI 84) is `+2` semitones, and extended upper harmonics (`85–88`) pitch-shift from `As5.mp3`.
  - Upstream `D5.wav` measured `+99.9 cents` sharp (`Ds5`, `622.18 Hz`) and was excluded in favor of `Cs5.wav` + `E5.wav`.
- **Local Processing for PianoVis Guitar Edition**:
  - Converted from the lossless upstream mono 44.1 kHz WAV recordings (avoiding MP3 double-transcoding).
  - DC offset removed and leading silence trimmed while retaining ~3.5 ms of natural fingernail/pluck onset transient (plus runtime decoder-padding detection on playback so notes land crisply on the beat across browsers).
  - Micro-pitch offsets exceeding 4 cents (`A4`: `-4.8 c`, `Cs5`: `-11.5 c`, `As5`: `+6.6 c`) transparently corrected via linear resampling so all 18 samples tune within `±2.7 cents` of `A=440 Hz`.
  - Per-note initial 200 ms RMS loudness smoothly balanced from `-17.0 dB` (bass) to `-16.5 dB` (treble) with a transparent soft-knee peak ceiling (`<= -1.25 dBFS`, zero clipping) so wound bass and plain treble strings blend naturally.
  - Smooth 1.2 ms cosine fade-in and 180–280 ms cosine tail fade-out applied to eliminate end-of-buffer clicks.
  - Encoded as mono 44.1 kHz 160 kbps CBR MP3 (~1.16 MB total) and self-hosted under `/audio/guitar/*.mp3` with zero external CDN requests at runtime.
