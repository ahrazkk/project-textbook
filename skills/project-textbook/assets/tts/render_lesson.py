"""Render a lesson's narration to audio, on this computer, with an open-weight voice (Kokoro-82M).

Nothing is sent anywhere: the model runs locally on the CPU. The output sits next to the built book:

    <out>/lesson-audio/<lesson id>/<voice>/<clip key>.mp3
    <out>/lesson-audio/<lesson id>/timing.json

build.py reads timing.json, and the lesson player then plays the recorded voice, moving the caption
highlight and the picture's beats from the timings. Each clip carries a hash of the words it was
rendered from; when the words in src/lessons/<id>.json change, the player falls back to the browser's
voice for that clip (and warns in the console) until this script is run again.

Usage:
    python render_lesson.py <book src folder> <output folder> [options]

    --lesson ch7                    only this lesson (default: every src/lessons/*.json)
    --voice am_puck=Puck            a Kokoro voice id and the label the reader sees; repeat for more voices
                                    (the first is the default). Default: am_puck=Puck and af_heart=Heart
    --speed 1.0                     speaking rate (the reader can still change speed in the player)
    --models DIR                    where kokoro-v1.0.onnx and voices-v1.0.bin are
                                    (default: $TEXTBOOK_TTS_MODELS, else %LOCALAPPDATA%/textbook-tts)
    --force                         re-render clips even when their words have not changed
    --scenes N                      only the first N scenes (a short preview); other clips keep their audio
    --sample FILE                   instead: one file with the first N scenes (default 2), to compare voices by ear

Setup (once; about 450 MB in all, nothing installed system-wide):
    uv venv --python 3.12 <venv> ; uv pip install --python <venv> kokoro-onnx soundfile
    download kokoro-v1.0.onnx and voices-v1.0.bin from
    https://github.com/thewh1teagle/kokoro-onnx/releases (release "model-files-v1.0", 325 MB + 28 MB) into the models folder.

Word timing: sentence starts and ends are exact (each sentence is rendered on its own). Inside a
sentence, words are placed in proportion to their length; close, not frame-exact.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

GAP_S = 0.32          # silence between sentences
LEAD_S = 0.12         # silence before the first sentence
SR_FALLBACK = 24000


# ---- the same text rules as lesson.js and build.py (keep the three in step) ----
def fnv(text: str) -> str:
    h = 0x811C9DC5
    data = text.encode("utf-16-le")
    for i in range(0, len(data), 2):
        h ^= data[i] | (data[i + 1] << 8)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


SENT_RE = re.compile(r"[\s\S]*?[.!?]+[\"'”)]*(?:\s+|$)")


def sentences(text: str) -> list[tuple[str, int]]:
    """Split on . ! ? followed by a space (so 0.80 stays whole); [(chunk, start index)]."""
    out, pos, end = [], 0, 0
    while pos < len(text):
        m = SENT_RE.match(text, pos)
        if not m or not m.group(0):
            break
        out.append((m.group(0), m.start()))
        end = m.end()
        pos = end
        if end >= len(text):
            break
    if end < len(text):
        out.append((text[end:], end))
    return out


def spoken_form(chunk: str, spoken: dict[str, str]) -> tuple[str, list[tuple[int, int, str]]]:
    """The words the voice says; each spoken word maps back to its index in the caption."""
    out, words = "", []
    for m in re.finditer(r"\S+", chunk):
        w = m.group(0)
        for k, v in spoken.items():
            if k.startswith("="):                      # local addition: "=eval" matches the whole word only
                core = w.rstrip(".,;:!?\"')")
                if core == k[1:]:
                    w = v + w[len(core):]
                    break
            elif w.startswith(k):
                w = v + w[len(k):]
                break
        if out:
            out += " "
        words.append((len(out), m.start(), w))
        out += w
    return out, words


def clip_texts(lesson: dict) -> dict[str, str]:
    out: dict[str, str] = {}
    for sc in lesson["scenes"]:
        out[sc["id"]] = sc["say"]
        st = sc.get("stop") or {}
        for i, o in enumerate(st.get("opts") or []):
            lead = "Right. " if o.get("ok") else "Not quite. "
            out[f"{sc['id']}.a{i}"] = lead + o["why"] + (" " + st["explain"] if st.get("explain") else "")
        if st.get("done"):
            out[f"{sc['id']}.done"] = st["done"]
    return out


# ---- audio ----
def trim(samples, sr, floor=0.012):
    """Cut leading and trailing near-silence, keeping a few milliseconds of air."""
    import numpy as np
    a = np.abs(samples)
    loud = np.where(a > floor * max(1e-6, float(a.max())))[0]
    if not len(loud):
        return samples
    pad = int(0.03 * sr)
    return samples[max(0, loud[0] - pad): min(len(samples), loud[-1] + pad)]


def word_times(words, t0, t1):
    """Spread a sentence's words over its duration, by length (letters weigh more than spaces)."""
    weights = [max(2, len(re.sub(r"[^\w]", "", w)) + 1) for _, _, w in words]
    total = float(sum(weights)) or 1.0
    out, acc = [], 0.0
    for (_, cap_ix, _), wt in zip(words, weights):
        out.append((t0 + (t1 - t0) * acc / total, cap_ix))
        acc += wt
    return out


class Voice:
    def __init__(self, models: Path):
        try:
            from kokoro_onnx import Kokoro
        except ImportError:
            sys.exit("kokoro-onnx is not installed in this Python. See the setup lines at the top of this file.")
        onnx, bins = models / "kokoro-v1.0.onnx", models / "voices-v1.0.bin"
        for p in (onnx, bins):
            if not p.exists():
                sys.exit(f"missing {p}. See the setup lines at the top of this file.")
        self.k = Kokoro(str(onnx), str(bins))

    def say(self, text: str, voice: str, speed: float):
        samples, sr = self.k.create(text, voice=voice, speed=speed, lang="en-us")
        return samples, sr


def render_clip(tts: Voice, text: str, spoken: dict, voice: str, speed: float):
    import numpy as np
    parts, s_times, w_times, t, sr = [], [], [], LEAD_S, SR_FALLBACK
    first = True
    for chunk, start in sentences(text):
        say, words = spoken_form(chunk, spoken)
        if not say.strip():
            continue
        samples, sr = tts.say(say, voice, speed)
        samples = trim(np.asarray(samples, dtype=np.float32), sr)
        if first:
            parts.append(np.zeros(int(LEAD_S * sr), dtype=np.float32))
            first = False
        dur = len(samples) / sr
        s_times.append([round(t, 3), round(t + dur, 3)])
        w_times += [[round(wt, 3), start + ix] for wt, ix in word_times(words, t, t + dur)]
        parts += [samples, np.zeros(int(GAP_S * sr), dtype=np.float32)]
        t += dur + GAP_S
    audio = np.concatenate(parts) if parts else np.zeros(int(0.2 * sr), dtype=np.float32)
    peak = float(np.abs(audio).max()) or 1.0
    audio = (audio / peak * 0.89).astype(np.float32)          # about -1 dBFS, the same loudness every clip
    return audio, sr, s_times, w_times


def write_audio(path_no_ext: Path, audio, sr) -> Path:
    import soundfile as sf
    path_no_ext.parent.mkdir(parents=True, exist_ok=True)
    for ext, fmt, sub in ((".mp3", "MP3", None), (".ogg", "OGG", "VORBIS"), (".wav", "WAV", "PCM_16")):
        p = path_no_ext.parent / (path_no_ext.name + ext)   # not with_suffix: clip keys like coat.a0 contain a dot
        try:
            sf.write(str(p), audio, sr, format=fmt, subtype=sub)
            return p
        except Exception:                                       # this libsndfile cannot write that format
            if p.exists():
                p.unlink()
    raise SystemExit("could not write audio in any format")


def parse_voices(items: list[str] | None) -> list[tuple[str, str]]:
    out = []
    for v in items or ["am_puck=Puck", "af_heart=Heart"]:
        vid, _, label = v.partition("=")
        out.append((vid.strip(), (label or vid).strip()))
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("src", type=Path)
    ap.add_argument("out", type=Path)
    ap.add_argument("--lesson")
    ap.add_argument("--voice", action="append")
    ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--models", type=Path, default=Path(os.environ.get("TEXTBOOK_TTS_MODELS") or Path(os.environ.get("LOCALAPPDATA", Path.home())) / "textbook-tts"))
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--sample", type=Path)
    ap.add_argument("--scenes", type=int)
    a = ap.parse_args()

    files = sorted((a.src / "lessons").glob("*.json"))
    if a.lesson:
        files = [f for f in files if f.stem == a.lesson]
    if not files:
        sys.exit(f"no lessons found in {a.src / 'lessons'}")
    voices = parse_voices(a.voice)
    tts = Voice(a.models)

    if a.sample:                                                  # one listening sample per voice
        import numpy as np
        lesson = json.loads(files[0].read_text(encoding="utf-8"))
        text = " ".join(sc["say"] for sc in lesson["scenes"][: a.scenes or 2])
        for vid, label in voices:
            audio, sr, _, _ = render_clip(tts, text, lesson.get("spoken") or {}, vid, a.speed)
            target = a.sample if len(voices) == 1 else a.sample.with_name(f"{a.sample.stem}_{vid}")
            p = write_audio(target.with_suffix(""), audio, sr)
            print(f"{label}: {p} ({len(audio) / sr:.0f} s)")
        return

    for f in files:
        lesson = json.loads(f.read_text(encoding="utf-8"))
        lid, spoken = lesson.get("id") or f.stem, lesson.get("spoken") or {}
        root = a.out / "lesson-audio" / lid
        tpath = root / "timing.json"
        timing = json.loads(tpath.read_text(encoding="utf-8")) if tpath.exists() else {"voices": {}}
        texts = clip_texts(lesson)
        for vid, label in voices:
            entry = timing["voices"].setdefault(vid, {"label": label, "clips": {}})
            entry["label"] = label
            clips = entry["clips"]
            for key in list(clips):                                # clips whose scene or answer is gone
                if key not in texts:
                    del clips[key]
            done = 0
            keep = {sc["id"] for sc in lesson["scenes"][: a.scenes]} if a.scenes else None
            for key, text in texts.items():
                if keep is not None and key.split(".")[0] not in keep:
                    continue
                old = clips.get(key)
                if old and old.get("h") == fnv(text) and (root / old["file"]).exists() and not a.force:
                    continue
                audio, sr, s_t, w_t = render_clip(tts, text, spoken, vid, a.speed)
                p = write_audio(root / vid / key, audio, sr)
                clips[key] = {"file": p.relative_to(root).as_posix(), "dur": round(len(audio) / sr, 3), "h": fnv(text), "s": s_t, "w": w_t}
                done += 1
                print(f"  {lid} {vid} {key}: {len(audio) / sr:.1f} s", flush=True)
            print(f"{lid} / {vid}: {done} clip(s) rendered")
        timing["default"] = voices[0][0]
        root.mkdir(parents=True, exist_ok=True)
        tpath.write_text(json.dumps(timing, ensure_ascii=True, indent=1), encoding="utf-8")
        print(f"wrote {tpath}")


if __name__ == "__main__":
    main()
