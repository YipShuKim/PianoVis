# Acoustic Drum Kit Multi-Sample Audio Attribution

The 20 self-hosted acoustic drum kit recordings in this directory originate from the open-source **Salamander Drumkit** studio acoustic sample collection:

- **Original Author & Archive**: Alexander Holm (`Rytmenpinne`, same author as Salamander Grand Piano) — originally published via `https://archive.org/details/SalamanderDrumkit` and `linuxaudio.org`
- **Upstream SFZ Repository**: `endolith/Salamander-Drumkit` (`https://github.com/endolith/Salamander-Drumkit`, SFZ mappings & README only; no audio files)
- **FLAC Extraction Mirror**: `studiorack/salamander-drumkit` (`Samples/`, fork of `endolith/Salamander-Drumkit` bundling the original 44.1 kHz 16-bit FLAC recordings)
- **License**: Creative Commons Attribution-ShareAlike 3.0 Unported (**CC BY-SA 3.0**, `https://creativecommons.org/licenses/by-sa/3.0/`)
- **Coverage (all 13 canonical GM Percussion `DrumPieceId` pieces)**:
  - `kick.mp3` ← `kick_OH_FF_1.flac` (mono, 0.46 s)
  - `kick-soft.mp3` ← `kick_OH_P_2.flac` (mono, 0.46 s; `kick_OH_P_1.flac` was silent in upstream and skipped)
  - `snare.mp3` ← `snare_OH_FF_1.flac` (mono, 1.15 s)
  - `snare-mp.mp3` ← `snare_OH_MP_1.flac` (mono, 1.05 s)
  - `snare-ghost.mp3` ← `snare_OH_Ghost_1.flac` (mono, 0.46 s)
  - `rimshot.mp3` ← `snareStick_OH_F_1.flac` (mono, 0.58 s)
  - `hihat-closed.mp3` ← `hihatClosed_OH_F_1.flac` (stereo, 0.48 s)
  - `hihat-closed-soft.mp3` ← `hihatClosed_OH_P_1.flac` (stereo, 0.45 s)
  - `hihat-open.mp3` ← `hihatOpen_OH_FF_1.flac` (stereo, 2.30 s)
  - `hihat-open-soft.mp3` ← `hihatOpen_OH_P_1.flac` (stereo, 2.00 s)
  - `hihat-pedal.mp3` ← `hihatFoot_OH_MP_1.flac` (stereo, 0.72 s)
  - `tom-high.mp3` ← `hiTom_OH_FF_1.flac` (mono, 1.35 s, fundamental ~140 Hz)
  - `tom-mid.mp3` ← `hiTom_OH_FF_2.flac` (mono, 1.50 s, pitched `-4.5` semitones via high-quality resampling to sit cleanly between the rack tom and floor tom)
  - `tom-floor.mp3` ← `loTom_OH_FF_1.flac` (mono, 1.75 s, fundamental ~67 Hz)
  - `crash-left.mp3` ← `crash1_OH_FF_1.flac` (stereo, 3.80 s)
  - `crash-left-soft.mp3` ← `crash1_OH_P_1.flac` (stereo, 3.30 s)
  - `crash-right.mp3` ← `crash2_OH_FF_1.flac` (stereo, 4.00 s)
  - `ride.mp3` ← `ride1_OH_FF_1.flac` (stereo, 3.10 s)
  - `ride-soft.mp3` ← `ride1_OH_MP_1.flac` (stereo, 2.60 s)
  - `ride-bell.mp3` ← `ride1Bell_OH_F_1.flac` (stereo, 2.40 s)
- **Local Processing for PianoVis Drums Edition**:
  - Decoded from lossless upstream 44.1 kHz 16-bit FLAC recordings (avoiding MP3 double-transcoding).
  - Per-channel DC offset removed.
  - Leading dead silence trimmed while preserving ~1.5 ms of natural stick/beater onset transient; runtime decoder-padding detection trims MP3 frame delay so strokes align crisply with the playback clock.
  - Natural tail trims and smooth cosine fade-out envelopes applied to eliminate end-of-buffer clicks.
  - Peak-normalized to `-1.25 dBFS` to `-2.50 dBFS` with zero clipping (`<= 0.863` peak post-decode).
  - Encoded at 44.1 kHz CBR MP3 (mono 128 kbps for close drums, stereo 112 kbps for overhead cymbals/hi-hats; ~492 KB total) and self-hosted under `/audio/drums/*.mp3` with zero external CDN requests at runtime.
