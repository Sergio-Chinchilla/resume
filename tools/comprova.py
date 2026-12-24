"""Comprova que web, LaTeX i PDF diuen el mateix, en els tres idiomes.   Ús: python tools/comprova.py
Només llibreria estàndard. Si hi ha pdftotext, també llegeix el PDF."""
import re, shutil, subprocess, sys, unicodedata
from html import unescape
from pathlib import Path

A = Path(__file__).resolve().parent.parent
IDIOMES = ("CA", "ES", "EN")
TEX = {l: (A / f"CV_SergioChinchilla_{l}.tex").read_text(encoding="utf-8") for l in IDIOMES}
html = (A / "index.html").read_text(encoding="utf-8")
errors = []

def net(s):
    s = unescape(re.sub(r"<[^>]+>", " ", s))
    s = re.sub(r"\\textbf|\\textit|[{}\\]", "", s).replace("’", "'").replace("--", "-").replace("–", "-")
    s = unicodedata.normalize("NFKD", s).replace("·", "").replace("\u0307", "")
    return re.sub(r"[^a-z0-9@.+#]", "", s.lower())

def args(tex, macro, n):
    """Arguments {..}{..} de cada crida a \\macro, amb claus niuades."""
    cos = tex.split(r"\begin{document}", 1)[1]
    cos = re.sub(r"(?<!\\)%.*", "", cos)
    for m in re.finditer(r"\\" + macro + r"(?=\s*\{)", cos):
        i, out = m.end(), []
        while len(out) < n:
            i = cos.index("{", i); j, k = i, 0
            while True:
                k += (cos[j] == "{") - (cos[j] == "}")
                j += 1
                if k == 0: break
            out.append(cos[i + 1:j - 1]); i = j
        yield out

# 1. Tot el que hi ha a cada .tex ha de ser a la web
web = net(re.sub(r"(?s)<script.*?</script>", "", html))
for l, tex in TEX.items():
    for pub in args(tex, "pub", 4):
        for que in pub:
            if net(que) not in web: errors.append(f"[{l}] Publicació, falta a la web: {' '.join(que.split())}")
    for titol, dates, _, _ in args(tex, "entry", 4):
        if net(titol) not in web: errors.append(f"[{l}] Entrada, falta a la web: {titol}")
    for (tag,) in args(tex, "tag", 1):
        if net(tag) not in web: errors.append(f"[{l}] Competència, falta a la web: {tag}")
    # Els tres .tex tenen la mateixa estructura
    for macro in (r"\pub{", r"\entry{", r"\tag{", r"\item", r"\skillrow{"):
        if tex.count(macro) != TEX["CA"].count(macro): errors.append(f"[{l}] No té tants {macro} com el català")
    if f'href="CV_SergioChinchilla_{l}.pdf"' not in html: errors.append(f"[{l}] La web no enllaça el PDF")

# 2. Tot el que hi ha a les publicacions de la web ha de ser a cada .tex
bloc = html.split('<ol class="publicacions">')[1].split("</ol>")[0]
for h in re.findall(r"(?s)<h3[^>]*>(.*?)</h3>", bloc):
    for l, tex in TEX.items():
        if net(h) not in net(tex): errors.append(f"[{l}] Publicació, falta al .tex: {h}")

# 3. Cada text traduïble té els tres idiomes
n = {l: len(re.findall(rf'<span class="t" lang="{l}">', html.split("<body>")[1])) for l in ("ca", "es", "en")}
if len(set(n.values())) != 1: errors.append(f"Falten traduccions: {n}")

# 4. Cap telèfon: el repositori és públic
for nom, s in (("web", re.sub(r"0009-0005-9986-6078", "", html)), *((f".tex {l}", x) for l, x in TEX.items())):
    if re.search(r"(\+34|\b6\d{2})[ .]?\d{2,3}[ .]\d{2,3}[ .]?\d{2,3}", s): errors.append(f"Hi ha un telèfon a {nom}")

# 5. Cada PDF correspon al seu .tex i cap en una pàgina
if shutil.which("pdftotext"):
    for l, tex in TEX.items():
        cru = subprocess.run(["pdftotext", "-enc", "UTF-8", "-raw", str(A / f"CV_SergioChinchilla_{l}.pdf"), "-"], capture_output=True).stdout.decode("utf-8")
        if cru.count("\f") != 1: errors.append(f"[{l}] El PDF té {cru.count(chr(12))} pàgines; n'ha de tenir una")
        for _, titol, _, estat in args(tex, "pub", 4):
            # el PDF pot partir paraules amb guionet; es comparen sense guionets
            if net(titol).replace("-", "") not in net(cru).replace("-", ""): errors.append(f"[{l}] Publicació, falta al PDF: {titol}. Recompileu-lo.")
else:
    print("Avís: sense pdftotext no es llegeix el PDF; obriu-lo i comproveu-lo a mà.")

print("\n".join("ERROR  " + e for e in errors) or "Tot quadra: web, LaTeX i PDF.")
sys.exit(bool(errors))
