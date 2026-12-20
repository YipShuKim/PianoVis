"""Offline builder for the PianoVis harmonic vocal solfege voice bank.

Analyses the 21 SolfeSinger (MIT License) solfege recordings and writes a compact
parameter bank (`public/audio/solfege/voice-bank.json`) that drives the realtime
harmonic singer in `public/audio/solfege/singer-processor.js`:

* steady vowel spectral envelopes (harmonic peak amplitudes interpolated on a
  fixed 40 Hz grid) for every syllable at its three recorded registers, so the
  runtime can sing ANY pitch with the original formants (no resampling, no
  chipmunk shift), with HF hiss and shrill high-register energy tamed offline;
* per-anchor consonant onset trajectories at 5 ms resolution: harmonic level,
  voicing, pitch scoop, spectral shape deltas (16 bands) and fricative noise
  levels (8 bands), so consonants can be time-compressed or softened for
  legato passages instead of replaying a fixed breathy sample head.

Usage:
    python scripts/generate_solfege_bank.py [--source-dir DIR] [--source-commit SHA]
        [--ffmpeg PATH] [--out public/audio/solfege/voice-bank.json]

Without `--source-dir`, the raw MP3 recordings are read from git history
(`--source-commit`, default b2baa8a) so the repository does not need to ship them.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

SR = 44100
SYLLABLES = ["do", "re", "mi", "fa", "sol", "la", "si"]
SEMITONE = {"do": 0, "re": 2, "mi": 4, "fa": 5, "sol": 7, "la": 9, "si": 11}
OCTAVES = [3, 4, 5]

ENV_STEP_HZ = 40.0
ENV_MAX_HZ = 7000.0
ENV_BINS = int(ENV_MAX_HZ / ENV_STEP_HZ) + 1

FRAME_SEC = 0.005
ONSET_MAX_SEC = 0.27
VOT_SEARCH_SEC = 0.16
ATTACK_KEEP_SEC = 0.12
STFT_WIN = 1024

# 16 coarse shape bands (edges) and 8 noise bands (edges), Hz.
SHAPE_EDGES = np.geomspace(90.0, 7000.0, 17)
NOISE_EDGES = np.array([250, 600, 1000, 1600, 2400, 3400, 4700, 6200, 8500], dtype=float)

# Offline de-shrill target: harmonic power above 3.5 kHz relative to below 2 kHz.
MAX_HF_RATIO = 0.012
STEADY_START_SEC = 0.35
STEADY_END_SEC = 1.15
DEFAULT_SOURCE_COMMIT = "b2baa8a"


def find_ffmpeg(explicit: str | None) -> str:
    for cand in [explicit, shutil.which("ffmpeg"), r"C:\dlcv\bin\ffmpeg.exe"]:
        if cand and Path(cand).exists():
            return cand
    raise SystemExit("ffmpeg not found; pass --ffmpeg")


def decode(ffmpeg: str, data: bytes) -> np.ndarray:
    out = subprocess.run(
        [ffmpeg, "-v", "quiet", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(SR), "pipe:1"],
        input=data,
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(out, dtype=np.float32).astype(np.float64)


def read_source(name: str, source_dir: Path | None, commit: str, repo: Path) -> bytes:
    if source_dir is not None:
        return (source_dir / name).read_bytes()
    return subprocess.run(
        ["git", "show", f"{commit}:public/audio/solfege/{name}"],
        cwd=repo,
        capture_output=True,
        check=True,
    ).stdout


def yin_frame(frame: np.ndarray, min_lag: int, max_lag: int) -> tuple[float, float]:
    """Returns (lag, confidence) using the cumulative-mean-normalized difference."""
    w = len(frame) - max_lag
    x0 = frame[:w]
    e0 = np.dot(x0, x0)
    sq = np.concatenate([[0.0], np.cumsum(frame * frame)])
    lags = np.arange(1, max_lag + 1)
    e_tau = sq[lags + w] - sq[lags]
    n = 1 << int(np.ceil(np.log2(len(frame) + w)))
    corr = np.fft.irfft(np.fft.rfft(frame, n) * np.conj(np.fft.rfft(x0, n)), n)[1 : max_lag + 1]
    d = e0 + e_tau - 2 * corr
    d = np.maximum(d, 0)
    cmnd = d * lags / np.maximum(np.cumsum(d), 1e-12)
    region = cmnd[min_lag - 1 :]
    below = np.where(region < 0.2)[0]
    if len(below):
        i = below[0]
        while i + 1 < len(region) and region[i + 1] < region[i]:
            i += 1
    else:
        i = int(np.argmin(region))
    idx = i + min_lag - 1
    lag = float(idx + 1)
    if 0 < idx < len(cmnd) - 1:
        a, b, c = cmnd[idx - 1], cmnd[idx], cmnd[idx + 1]
        den = a - 2 * b + c
        if den > 1e-12:
            lag += 0.5 * (a - c) / den
    return lag, float(max(0.0, 1.0 - cmnd[idx]))


def steady_f0(x: np.ndarray, nominal: float) -> float:
    seg = x[int(STEADY_START_SEC * SR) : int(STEADY_END_SEC * SR)]
    # Spectral harmonic-sum estimate around the nominal pitch (robust to strong
    # upper harmonics), refined by parabolic peak interpolation.
    nfft = 1 << 17
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), nfft))
    freqs = np.fft.rfftfreq(nfft, 1 / SR)
    cands = nominal * 2 ** (np.linspace(-14, 14, 561) / 12)  # +-14 semitones search
    best, best_score = nominal, -1.0
    for f in cands:
        ks = np.arange(1, int(6000 / f) + 1)
        bins = np.round(ks * f / (SR / nfft)).astype(int)
        score = np.sum(np.log1p(spec[bins] / spec.max() * 1e3)) / np.sqrt(len(ks))
        if score > best_score:
            best, best_score = f, score
    i = int(round(best / (SR / nfft)))
    lo, hi = max(1, i - 40), i + 40
    j = lo + int(np.argmax(spec[lo:hi]))
    a, b, c = np.log(spec[j - 1] + 1e-12), np.log(spec[j] + 1e-12), np.log(spec[j + 1] + 1e-12)
    den = a - 2 * b + c
    off = 0.5 * (a - c) / den if abs(den) > 1e-12 else 0.0
    return float((j + off) * SR / nfft)


def harmonic_amps(seg: np.ndarray, f0: float) -> tuple[np.ndarray, np.ndarray]:
    nfft = 1 << 16
    win = np.hanning(len(seg))
    spec = np.abs(np.fft.rfft(seg * win, nfft)) * 2 / win.sum()
    df = SR / nfft
    ks = np.arange(1, int(min(ENV_MAX_HZ, 0.45 * SR) / f0) + 1)
    amps = []
    for k in ks:
        c = k * f0 / df
        lo, hi = int(c * 0.985) - 1, int(c * 1.015) + 2
        amps.append(spec[lo:hi].max())
    return ks * f0, np.array(amps)


def envelope_from_harmonics(freqs: np.ndarray, amps: np.ndarray) -> np.ndarray:
    grid = np.arange(ENV_BINS) * ENV_STEP_HZ
    db = 20 * np.log10(np.maximum(amps, 1e-7))
    env = np.interp(grid, freqs, db)
    # Above the last analysed harmonic: -12 dB/oct roll-off.
    above = grid > freqs[-1]
    env[above] = db[-1] - 12 * np.log2(grid[above] / freqs[-1])
    return env


def hf_ratio_from_env(env: np.ndarray, f0: float) -> float:
    ks = np.arange(1, int(ENV_MAX_HZ / f0) + 1)
    f = ks * f0
    p = 10 ** (np.interp(f, np.arange(ENV_BINS) * ENV_STEP_HZ, env) / 10)
    return float(p[f > 3500].sum() / max(p[f < 2000].sum(), 1e-12))


def deshrill(env: np.ndarray, f0: float) -> tuple[np.ndarray, float]:
    grid = np.arange(ENV_BINS) * ENV_STEP_HZ
    tilt_shape = np.maximum(0.0, np.log2(np.maximum(grid, 1.0) / 2400.0))
    if hf_ratio_from_env(env, f0) <= MAX_HF_RATIO:
        return env, 0.0
    lo, hi = 0.0, 40.0
    for _ in range(40):
        mid = 0.5 * (lo + hi)
        if hf_ratio_from_env(env - mid * tilt_shape, f0) > MAX_HF_RATIO:
            lo = mid
        else:
            hi = mid
    return env - hi * tilt_shape, hi


def stft_frames(x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    hop = int(round(FRAME_SEC * SR))
    pad = np.concatenate([np.zeros(STFT_WIN // 2), x, np.zeros(STFT_WIN)])
    win = np.hanning(STFT_WIN)
    n_frames = (len(x)) // hop
    spec = np.empty((n_frames, STFT_WIN // 2 + 1))
    for i in range(n_frames):
        seg = pad[i * hop : i * hop + STFT_WIN]
        spec[i] = np.abs(np.fft.rfft(seg * win)) ** 2
    freqs = np.fft.rfftfreq(STFT_WIN, 1 / SR)
    return spec, freqs


def band_power(spec: np.ndarray, freqs: np.ndarray, edges: np.ndarray) -> np.ndarray:
    out = np.empty(spec.shape[:-1] + (len(edges) - 1,))
    for b in range(len(edges) - 1):
        m = (freqs >= edges[b]) & (freqs < edges[b + 1])
        out[..., b] = spec[..., m].sum(axis=-1) + 1e-14
    return out


def analyse_anchor(x: np.ndarray, syllable: str, octave: int) -> dict:
    nominal_midi = (octave + 1) * 12 + SEMITONE[syllable]
    nominal_f0 = 440.0 * 2 ** ((nominal_midi - 69) / 12)
    f0 = steady_f0(x, nominal_f0)
    midi = 69 + 12 * np.log2(f0 / 440.0)

    seg = x[int(STEADY_START_SEC * SR) : int(STEADY_END_SEC * SR)]
    hf, ha = harmonic_amps(seg, f0)
    env = envelope_from_harmonics(hf, ha)
    raw_hf = hf_ratio_from_env(env, f0)
    env, tilt = deshrill(env, f0)
    # Normalize steady harmonic RMS to 0 dB.
    ks = np.arange(1, int(ENV_MAX_HZ / f0) + 1)
    amps = 10 ** (np.interp(ks * f0, np.arange(ENV_BINS) * ENV_STEP_HZ, env) / 20)
    rms_db = 10 * np.log10(np.sum(amps**2) / 2)
    env = env - rms_db

    # ---- onset trajectory -------------------------------------------------
    spec, freqs = stft_frames(x)
    hop = int(round(FRAME_SEC * SR))
    s0, s1 = int(STEADY_START_SEC / FRAME_SEC), int(STEADY_END_SEC / FRAME_SEC)
    p_total = spec.sum(axis=1) + 1e-14
    steady_p = p_total[s0:s1].mean()
    shape_steady = band_power(spec[s0:s1], freqs, SHAPE_EDGES).mean(axis=0)
    shape_frames = band_power(spec, freqs, SHAPE_EDGES)
    noise_frames = band_power(spec, freqs, NOISE_EDGES)

    min_lag = int(SR / 1200)
    max_lag = int(SR / 70)
    yin_win = 1024 + max_lag
    padded = np.concatenate([np.zeros(yin_win // 2), x, np.zeros(yin_win)])

    max_frames = int(ONSET_MAX_SEC / FRAME_SEC)
    g, v, c, d, n = [], [], [], [], []
    last_shape = np.zeros(len(SHAPE_EDGES) - 1)
    for i in range(max_frames):
        frame = padded[i * hop : i * hop + yin_win]
        lag, conf = yin_frame(frame, min_lag, max_lag)
        fr_f0 = SR / lag
        # Octave-tolerant pitch offset relative to the steady pitch.
        cents = 1200 * np.log2(fr_f0 / f0)
        cents -= 1200 * np.round(cents / 1200)
        energy_db = 10 * np.log10(p_total[i] / steady_p)
        voicing = float(np.clip((conf - 0.55) / 0.35, 0.0, 1.0)) if energy_db > -45 else 0.0
        if abs(cents) > 300:
            voicing *= 0.3
        harm_db = 10 * np.log10(max(voicing, 1e-4) * p_total[i] / steady_p)
        if voicing > 0.4:
            shape = 10 * np.log10(shape_frames[i] / shape_steady) - energy_db
            shape = np.clip(shape, -24, 24)
            last_shape = shape
        else:
            shape = last_shape
        noise_db = 10 * np.log10(noise_frames[i] * (1.0 - voicing) / steady_p + 1e-12)
        g.append(max(-60.0, harm_db))
        v.append(voicing)
        c.append(float(np.clip(cents, -200, 200)) if voicing > 0.5 else 0.0)
        d.append(shape)
        n.append(np.maximum(noise_db, -70.0))

    g_arr = np.array(g)
    # Vowel onset time: first frame after the last weak (< -12 dB) consonant frame.
    search = g_arr[: int(VOT_SEARCH_SEC / FRAME_SEC)]
    weak = np.where(search < -12.0)[0]
    vot = int(weak[-1] + 1) if len(weak) else 0
    end_frame = min(max_frames, vot + int(ATTACK_KEEP_SEC / FRAME_SEC))
    voiced_idx = np.where(np.array(v[:end_frame]) > 0.5)[0]
    pre_voice = (voiced_idx[0] if len(voiced_idx) else end_frame) * FRAME_SEC

    def r(a, nd=1):
        out = [round(float(val), nd) for val in a]
        return [int(val) if nd == 0 else val for val in out]

    return {
        "midi": round(float(midi), 3),
        "nominalMidi": nominal_midi,
        "f0": round(f0, 2),
        "rawHfRatio": round(raw_hf, 4),
        "deshrillDbPerOct": round(tilt, 2),
        "env": r(env),
        "onset": {
            "vot": vot,
            "preVoiceSec": round(pre_voice, 3),
            "g": r(g_arr[:end_frame]),
            "v": r(v[:end_frame], 2),
            "c": r(c[:end_frame], 0),
            "d": [r(row, 0) for row in d[:end_frame]],
            "n": [r(row, 0) for row in n[:end_frame]],
        },
    }


def main() -> None:
    repo = Path(__file__).resolve().parent.parent
    ap = argparse.ArgumentParser()
    ap.add_argument("--source-dir", type=Path, default=None)
    ap.add_argument("--source-commit", default=DEFAULT_SOURCE_COMMIT)
    ap.add_argument("--ffmpeg", default=None)
    ap.add_argument("--out", type=Path, default=repo / "public/audio/solfege/voice-bank.json")
    args = ap.parse_args()
    ffmpeg = find_ffmpeg(args.ffmpeg)

    bank: dict[str, list] = {}
    for syl in SYLLABLES:
        anchors = []
        for octv in OCTAVES:
            name = f"{syl}_{octv}.mp3"
            x = decode(ffmpeg, read_source(name, args.source_dir, args.source_commit, repo))
            a = analyse_anchor(x, syl, octv)
            err = 100 * (a["midi"] - a["nominalMidi"])
            print(
                f"{name:10s} f0={a['f0']:7.2f}Hz midi={a['midi']:7.3f} ({err:+.1f} cents) "
                f"hf raw={a['rawHfRatio']:.4f} tilt={a['deshrillDbPerOct']:.1f}dB/oct "
                f"vot={a['onset']['vot'] * FRAME_SEC * 1000:.0f}ms frames={len(a['onset']['g'])} preVoice={a['onset']['preVoiceSec'] * 1000:.0f}ms"
            )
            anchors.append(a)
        anchors.sort(key=lambda a: a["midi"])
        bank[syl] = anchors

    out = {
        "version": 1,
        "source": "SolfeSinger solfege recordings (MIT License), harmonic re-analysis by scripts/generate_solfege_bank.py",
        "envStepHz": ENV_STEP_HZ,
        "envBins": ENV_BINS,
        "frameSec": FRAME_SEC,
        "shapeEdgesHz": [round(float(e), 1) for e in SHAPE_EDGES],
        "noiseEdgesHz": [float(e) for e in NOISE_EDGES],
        "syllables": bank,
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {args.out} ({os.path.getsize(args.out)} bytes)")


if __name__ == "__main__":
    sys.exit(main())
