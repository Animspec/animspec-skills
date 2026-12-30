#!/usr/bin/env python3
"""Kokoro TTS (Kokoro-82M, local) for an animspec audio plan.

Run it with YOUR Python, the one that has `kokoro` and `soundfile` installed (see references/voice.md). The skill does not
install it. Two ways:

  python kokoro_say.py --plan audio-plan.json [--only v1,v2]
      Fills every voice cue whose speaker uses provider "kokoro" (plan.speakers.<name> = {provider, voice, speed}).
      Writes the cue's `file` (relative to the plan) and <file>.words.json with each word's start and end in seconds.

  python kokoro_say.py --voice am_michael --text "Turn it through the fourth axis." --out line.wav [--speed 1.0]

Output: 24 kHz mono 16-bit WAV. Voices are files like af_heart, am_michael (a = American, b = British; f/m).
"""
import argparse, json, os, subprocess, sys
from pathlib import Path


def say(pipeline, text, voice, speed=1.0):
    import numpy as np
    audio, words, offset = [], [], 0.0
    for r in pipeline(text, voice=voice, speed=speed):
        a = r.audio.detach().cpu().numpy() if hasattr(r.audio, "detach") else np.asarray(r.audio)
        for t in (r.tokens or []):
            if getattr(t, "start_ts", None) is not None and getattr(t, "end_ts", None) is not None and t.text.strip() and any(ch.isalnum() for ch in t.text):
                words.append({"t0": round(offset + t.start_ts, 3), "t1": round(offset + t.end_ts, 3), "text": t.text})
        audio.append(a); offset += len(a) / 24000
    return (np.concatenate(audio) if audio else np.zeros(1)), words


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--plan"); ap.add_argument("--only", default="")
    ap.add_argument("--voice"); ap.add_argument("--text"); ap.add_argument("--out"); ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--lang", default=None, help="a = American English (default from the voice's first letter), b = British")
    o = ap.parse_args()
    readings = {}
    if o.plan:
        plan = json.loads(Path(o.plan).read_text(encoding="utf-8"))
        if ("pronunciation" in plan or any("pronunciation" in s for s in plan.get("speakers", {}).values())
                or any("spoken" in c or "pronunciation" in c for c in plan.get("cues", []))):
            # Use the same literal rules as the editor preview. Validate before writing audio.
            script = Path(__file__).resolve().parents[1] / "scripts" / "audio.mjs"
            preview = subprocess.run(["node", str(script), "speech", os.path.abspath(o.plan)],
                                     stdout=subprocess.PIPE, text=True, encoding="utf-8")
            if preview.returncode:
                sys.exit(preview.returncode)
            for row in json.loads(preview.stdout):
                if row["id"] in readings:
                    sys.exit(f"Duplicate voice cue {row['id']}")
                readings[row["id"]] = row.get("spoken")
    # espeak-ng: Kokoro's English falls back to it for words it doesn't know. The espeakng-loader wheel that misaki pulls in
    # has a build machine's data path compiled in on macOS (0.1.6 to 0.2.4), so prefer a system espeak-ng when there is one:
    # `brew install espeak-ng` (macOS) or `apt install espeak-ng` (Linux), or set PHONEMIZER_ESPEAK_LIBRARY to its library.
    system = [os.environ.get("PHONEMIZER_ESPEAK_LIBRARY"), "/opt/homebrew/lib/libespeak-ng.dylib", "/usr/local/lib/libespeak-ng.dylib", "/usr/lib/x86_64-linux-gnu/libespeak-ng.so.1", "/usr/lib/aarch64-linux-gnu/libespeak-ng.so.1"]
    lib = next((p for p in system if p and os.path.exists(p)), None)
    if lib:
        try:
            import misaki.espeak  # noqa: F401  (it points phonemizer at the bundled library on import; undo that next)
            from phonemizer.backend.espeak.wrapper import EspeakWrapper
            EspeakWrapper.set_library(lib); EspeakWrapper.set_data_path(None)
        except Exception as e:
            print(f"note: could not switch espeak-ng to {lib}: {e}", file=sys.stderr)
    try:
        from kokoro import KPipeline
        import soundfile as sf
    except ImportError as e:
        sys.exit(f"kokoro is not installed in this Python ({sys.executable}): {e}. See references/voice.md.")
    pipes = {}
    def pipe(voice):
        lang = o.lang or voice[0]
        if lang not in pipes: pipes[lang] = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M")
        return pipes[lang]
    def write(text, voice, speed, out, caption=None):
        audio, words = say(pipe(voice), text, voice, speed)
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        sf.write(out, audio, 24000, subtype="PCM_16")
        with open(out + ".words.json", "w") as f: json.dump({"text": caption if caption is not None else text, "spoken": text, "voice": voice, "speed": speed, "seconds": round(len(audio) / 24000, 3), "words": words}, f, indent=1)
        print(f"{out}: {voice}, {len(audio) / 24000:.2f}s, {len(words)} timed words")
    if o.plan:
        base = os.path.dirname(os.path.abspath(o.plan)); only = set(filter(None, o.only.split(","))); n = 0
        for c in plan.get("cues", []):
            sp = plan.get("speakers", {}).get(c.get("speaker", ""), {})
            if c.get("layer") != "voice" or (c.get("source") or {}).get("provider", sp.get("provider")) != "kokoro" or (only and c["id"] not in only): continue
            if not c.get("text") or not c.get("file") or not sp.get("voice"): sys.exit(f"cue {c.get('id')}: needs text, file and a speaker with a voice")
            write(readings.get(c["id"], c["text"]), sp["voice"], c.get("speed", sp.get("speed", 1.0)),
                  os.path.join(base, c["file"]), caption=c["text"]); n += 1
        print(f"{n} kokoro cue(s) written")
    elif o.voice and o.text and o.out:
        write(o.text, o.voice, o.speed, o.out)
    else:
        ap.print_help(); sys.exit(2)


if __name__ == "__main__":
    main()
