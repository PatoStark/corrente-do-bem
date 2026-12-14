"""Gera uma página por notícia publicada em /noticias/<slug>/index.html.

Cada página é a mesma noticia.html, mas com o título, o resumo e a foto da
notícia nas etiquetas de prévia (og:*), para o WhatsApp e as redes mostrarem
a notícia certa. O texto continua vindo do banco quando a página abre.
Roda no GitHub Actions (.github/workflows/noticias.yml).
"""
import html, json, os, re, shutil, sys, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://correntedobem.paraocliente.tech"
FOTO_PADRAO = SITE + "/img/aperto-de-mao.jpg"

cfg = open(os.path.join(RAIZ, "js", "config.js"), encoding="utf-8").read()
url = re.search(r'url:\s*"([^"]+)"', cfg).group(1)
chave = re.search(r'anonKey:\s*"([^"]+)"', cfg).group(1)

req = urllib.request.Request(
    url + "/rest/v1/noticias?select=id,slug,titulo,resumo,corpo,fotos&publicado=eq.true&slug=not.is.null",
    headers={"apikey": chave, "Authorization": "Bearer " + chave})
noticias = json.load(urllib.request.urlopen(req, timeout=30))

modelo = open(os.path.join(RAIZ, "noticia.html"), encoding="utf-8").read()
assert "<!--og-->" in modelo and "<!--id-->" in modelo, "noticia.html sem os marcadores"
a = lambda t: html.escape(t or "", quote=True)

def resumo(n):
    if n.get("resumo"):
        return n["resumo"]
    t = re.sub(r"\s+", " ", n.get("corpo") or "").strip()
    return t if len(t) <= 160 else t[:157].rsplit(" ", 1)[0] + "…"

pasta = os.path.join(RAIZ, "noticias")
shutil.rmtree(pasta, ignore_errors=True)
os.makedirs(pasta)
# /noticias/ sem nada depois leva para a lista
open(os.path.join(pasta, "index.html"), "w", encoding="utf-8").write(
    '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=/noticias.html">'
    '<link rel="canonical" href="/noticias.html"><a href="/noticias.html">Notícias</a>\n')

for n in noticias:
    if not re.fullmatch(r"[a-z0-9-]+", n["slug"] or ""):
        continue
    link = SITE + "/noticias/" + n["slug"] + "/"
    foto = (n.get("fotos") or [None])[0] or FOTO_PADRAO
    og = (
        '<!--og-->\n'
        '<meta property="og:type" content="article">\n'
        '<meta property="og:site_name" content="Instituto Corrente do Bem">\n'
        '<meta property="og:locale" content="pt_BR">\n'
        f'<meta property="og:title" content="{a(n["titulo"])}">\n'
        f'<meta property="og:description" content="{a(resumo(n))}">\n'
        f'<meta property="og:image" content="{a(foto)}">\n'
        f'<meta property="og:image:alt" content="{a(n["titulo"])}">\n'
        f'<meta property="og:url" content="{a(link)}">\n'
        '<meta name="twitter:card" content="summary_large_image">\n'
        f'<link rel="canonical" href="{a(link)}">\n'
        '<!--/og-->\n')
    p = re.sub(r"<!--og-->.*?<!--/og-->\n", lambda m: og, modelo, count=1, flags=re.S)
    p = re.sub(r"<title>.*?</title>", lambda m: f"<title>{a(n['titulo'])} · Instituto Corrente do Bem</title>", p, count=1)
    p = re.sub(r'<meta name="description" content="[^"]*">',
               lambda m: f'<meta name="description" content="{a(resumo(n))}">', p, count=1)
    p = p.replace("<!--id-->", f"<script>window.NOTICIA_ID={json.dumps(n['id'])};</script>", 1)
    d = os.path.join(pasta, n["slug"])
    os.makedirs(d)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(p)

print(f"{len(noticias)} notícia(s) gerada(s)")
