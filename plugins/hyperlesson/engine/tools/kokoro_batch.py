# Kokoro batch: one model load for many lines. usage: python kokoro_batch.py jobs.json  (jobs: [{text, voice, speed, out}])
import sys, json, os
import numpy as np, soundfile as sf, kokoro_onnx
M = os.path.expanduser("~/.cache/hyperframes/tts/models/kokoro-v1.0.onnx")
V = os.path.expanduser("~/.cache/hyperframes/tts/voices/voices-v1.0.bin")
model = kokoro_onnx.Kokoro(M, V)
for j in json.load(open(sys.argv[1])):
    lang = "en-gb" if j["voice"].startswith("b") else "en-us"
    s, sr = model.create(j["text"], voice=j["voice"], speed=j["speed"], lang=lang)
    sf.write(j["out"], np.asarray(s, dtype=np.float32), sr)
    print("kokoro", os.path.basename(j["out"]), round(len(s) / sr, 2), flush=True)
