"""Read a .pptx without extra packages: slide text, speaker notes, and the pictures inside.
  python pptx_text.py deck.pptx [folder for pictures]
Prints markdown (one section per slide). With a folder, copies ppt/media/* there and lists which slide uses which picture."""
import os, re, sys, zipfile
from xml.etree import ElementTree as ET

A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

def paragraphs(xml):
    out = []
    for p in ET.fromstring(xml).iter(A + "p"):
        t = "".join(x.text or "" for x in p.iter(A + "t")).strip()
        if t: out.append(t)
    return out

def rels(z, part):
    d, n = os.path.split(part)
    path = f"{d}/_rels/{n}.rels"
    if path not in z.namelist(): return {}
    out = {}
    for r in ET.fromstring(z.read(path)):
        t = r.get("Target", "")
        if r.get("TargetMode") != "External": t = os.path.normpath(os.path.join(d, t)).replace("\\", "/")
        out[r.get("Id")] = (r.get("Type", "").rsplit("/", 1)[-1], t)
    return out

def main():
    src = sys.argv[1]; media = sys.argv[2] if len(sys.argv) > 2 else None
    z = zipfile.ZipFile(src)
    slides = sorted((n for n in z.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)), key=lambda n: int(re.findall(r"\d+", n)[-1]))
    if media: os.makedirs(media, exist_ok=True)
    print(f"# {os.path.basename(src)} ({len(slides)} slides)\n")
    for i, s in enumerate(slides, 1):
        print(f"## {i}")
        for t in paragraphs(z.read(s)): print(f"- {t}")
        for kind, target in rels(z, s).values():
            if kind == "notesSlide" and target in z.namelist():
                notes = [t for t in paragraphs(z.read(target)) if not t.isdigit()]
                if notes: print("\nnotes: " + " / ".join(notes))
            if kind == "image" and target in z.namelist():
                name = f"s{i:02d}-{os.path.basename(target)}"
                if media:
                    with open(os.path.join(media, name), "wb") as f: f.write(z.read(target))
                print(f"\npicture: {name}")
            if kind in ("video", "media", "hyperlink") and target.startswith("http"): print(f"\nlink: {target}")
        print()

if __name__ == "__main__":
    main()
