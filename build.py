#!/usr/bin/env python3
"""Construit l'appli Repère (un seul fichier HTML) à partir de src/.

    python3 build.py

Écrit index.html, puis les mêmes octets dans les pages de test et de design
(test.html, test1.html, test2.html, design1.html, design2.html, design3.html).
Ne jamais modifier ces pages à la main : elles sont écrasées à chaque construction.
"""
import os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src")
PAGES = ["test.html", "test1.html", "test2.html", "design1.html", "design2.html", "design3.html", "collecte.html"]


def rd(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return f.read()


def build():
    page = rd("app.html")
    parts = {
        "/*GEO*/": rd("geo.js").replace('if(typeof module!=="undefined")module.exports=GEO;', ""),
        "/*APPGEO*/": rd("app_geo.js"),
        "/*ZONE*/": rd("zone.js"),
        "/*DEFIT*/": rd("defit.js"),
        "/*KVB*/": rd("kvb.js"),
        "/*CHECK*/": rd("check.js"),
        "/*LIVRETS*/": rd("declcar.js").replace('if(typeof module!=="undefined")module.exports={readDecl};', "")
                       + rd("emparse.js") + rd("livrets.js"),
        "/*PENTE*/": rd("pente.js").replace('if(typeof module!=="undefined")module.exports={shapeSection,PENTE};', ""),
        "/*PROFIL*/": rd("profil.js"),
        "/*ROUTE*/": rd("route.js") + rd("conduite.js") + rd("enreg.js") + rd("outils.js"),
    }
    for mark, code in parts.items():
        if mark not in page:
            sys.exit("Repère manquant dans src/app.html : " + mark)
        page = page.replace(mark, code)
    return page


def check(page):
    """Le script de la page doit être syntaxiquement valide (si Node est installé)."""
    if not shutil.which("node"):
        print("Node absent : vérification de syntaxe sautée")
        return
    for k, js in enumerate(re.findall(r"<script>(.*?)</script>", page, re.S)):
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write(js)
        r = subprocess.run(["node", "--check", f.name], capture_output=True, text=True)
        os.unlink(f.name)
        if r.returncode:
            sys.exit("ERREUR DE SYNTAXE dans le script %d :\n%s" % (k, r.stderr[:600]))
    print("syntaxe OK")


if __name__ == "__main__":
    page = build()
    check(page)
    for name in ["index.html"] + PAGES:
        with open(os.path.join(ROOT, name), "w", encoding="utf-8") as f:
            f.write(page)
    print("ok", len(page), "caractères ->", ", ".join(["index.html"] + PAGES))
