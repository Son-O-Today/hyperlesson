# Chatterbox multilingual batch (local). usage: python chatterbox_batch.py jobs.json (jobs: [{text, lang, exaggeration, cfg, ref, out}])
import sys, json, os, torch, torchaudio
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
dev = "mps" if torch.backends.mps.is_available() else "cpu"
m = ChatterboxMultilingualTTS.from_pretrained(device=dev)
torch.manual_seed(7)
for j in json.load(open(sys.argv[1])):
    kw = dict(language_id=j["lang"], exaggeration=j["exaggeration"], cfg_weight=j["cfg"])
    if j.get("ref"): kw["audio_prompt_path"] = j["ref"]
    w = m.generate(j["text"], **kw)
    torchaudio.save(j["out"], w, m.sr)
    print("chatterbox", os.path.basename(j["out"]), round(w.shape[-1] / m.sr, 2), flush=True)
