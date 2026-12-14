// Notícias: lista (noticias.html), página da notícia (noticia.html) e bloco na página inicial.
(function () {
  var cfg = window.CDB_CONFIG || {};
  if (!window.supabase || !cfg.url || cfg.url.indexOf("http") !== 0) return;
  var sb = window.supabase.createClient(cfg.url, cfg.anonKey);
  var MESES = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  var MUT = "#3A4066";

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "style") e.style.cssText = attrs[k]; else e.setAttribute(k, attrs[k]);
    }
    if (text != null) e.textContent = text;
    return e;
  }
  function dataBR(d) {
    if (!d) return "";
    var p = String(d).split("-");
    return Number(p[2]) + " de " + MESES[Number(p[1]) - 1] + " de " + p[0];
  }
  function link(n) { return "noticia.html?id=" + encodeURIComponent(n.id); }
  function aviso(alvo, texto) {
    alvo.innerHTML = "";
    alvo.appendChild(el("p", { "class": "sans", style: "margin:0;font-size:17px;color:" + MUT }, texto));
  }
  function busca(limite, exceto) {
    var q = sb.from("noticias").select("id,titulo,resumo,fotos,data").eq("publicado", true);
    if (exceto) q = q.neq("id", exceto);
    q = q.order("data", { ascending: false, nullsFirst: false }).order("criado_em", { ascending: false });
    if (limite) q = q.limit(limite);
    return q;
  }

  // Cartão de notícia (o cartão inteiro é um link)
  function card(n, destaque) {
    var a = el("a", { href: link(n), "class": "ncard" + (destaque ? " destaque" : "") });
    var capa = (n.fotos || [])[0];
    if (capa) a.appendChild(el("img", { src: capa, alt: "", loading: destaque ? "eager" : "lazy" }));
    else {
      var ph = el("div", { "class": "nsemfoto" });
      ph.appendChild(el("img", { src: "img/logo-branca.png", alt: "" }));
      a.appendChild(ph);
    }
    var tx = el("div", { "class": "ntx" });
    if (n.data) tx.appendChild(el("span", { "class": "sans ndata" }, dataBR(n.data)));
    tx.appendChild(el(destaque ? "h2" : "h3", { "class": "sans" }, n.titulo));
    if (n.resumo) tx.appendChild(el("p", null, n.resumo));
    tx.appendChild(el("span", { "class": "sans nler", "aria-hidden": "true" }, "Ler notícia →"));
    a.appendChild(tx);
    return a;
  }

  // Bloco na página inicial: só aparece se houver notícia publicada
  var home = document.getElementById("noticias-home");
  if (home) {
    busca(3).then(function (r) {
      if (r.error || !r.data || !r.data.length) return;
      var g = document.getElementById("noticias-home-grid");
      g.innerHTML = "";
      // com uma notícia só, ela ocupa a largura toda em vez de ficar sozinha num canto
      r.data.forEach(function (n) { g.appendChild(card(n, r.data.length === 1)); });
      home.hidden = false;
    });
  }

  // Página com todas as notícias
  var lista = document.getElementById("noticias-lista");
  if (lista) {
    busca().then(function (r) {
      if (r.error) return aviso(lista, "Não foi possível carregar as notícias agora. Tente de novo em instantes.");
      if (!r.data || !r.data.length) return aviso(lista, "As notícias vão aparecer aqui assim que forem publicadas.");
      lista.innerHTML = "";
      lista.appendChild(card(r.data[0], true));
      if (r.data.length > 1) {
        var g = el("div", { "class": "ngrid" });
        r.data.slice(1).forEach(function (n) { g.appendChild(card(n)); });
        lista.appendChild(g);
      }
    });
  }

  // Texto da notícia: parágrafos separados por linha em branco; endereços viram links
  function paragrafos(alvo, texto) {
    String(texto || "").split(/\n\s*\n/).forEach(function (bloco) {
      bloco = bloco.trim();
      if (!bloco) return;
      var p = el("p");
      var re = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]"'])/g, ult = 0, m;
      while ((m = re.exec(bloco))) {
        p.appendChild(document.createTextNode(bloco.slice(ult, m.index)));
        p.appendChild(el("a", { href: m[1], target: "_blank", rel: "noopener" }, m[1]));
        ult = m.index + m[1].length;
      }
      p.appendChild(document.createTextNode(bloco.slice(ult)));
      alvo.appendChild(p);
    });
  }

  // Galeria em tela cheia
  var dlg, dlgImg, dlgInfo, dlgFotos = [], dlgI = 0;
  function mostra() { dlgImg.src = dlgFotos[dlgI]; dlgInfo.textContent = (dlgI + 1) + " de " + dlgFotos.length; }
  function galeria(fotos, i, titulo) {
    if (!dlg) {
      dlg = el("dialog", { "class": "galeria", "aria-label": "Fotos da notícia" });
      dlg.innerHTML = '<div class="g-top"><span class="g-info sans"></span><button type="button" class="g-x" aria-label="Fechar">✕</button></div><img alt=""><div class="g-nav"><button type="button" class="g-prev" aria-label="Foto anterior">‹</button><button type="button" class="g-next" aria-label="Próxima foto">›</button></div>';
      document.body.appendChild(dlg);
      dlgImg = dlg.querySelector("img");
      dlgInfo = dlg.querySelector(".g-info");
      dlg.querySelector(".g-x").onclick = function () { dlg.close(); };
      dlg.querySelector(".g-prev").onclick = function () { dlgI = (dlgI - 1 + dlgFotos.length) % dlgFotos.length; mostra(); };
      dlg.querySelector(".g-next").onclick = function () { dlgI = (dlgI + 1) % dlgFotos.length; mostra(); };
      dlg.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") dlg.querySelector(".g-prev").click();
        if (e.key === "ArrowRight") dlg.querySelector(".g-next").click();
      });
      var x0 = null;
      dlgImg.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      dlgImg.addEventListener("touchend", function (e) {
        if (x0 === null) return;
        var dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 40) dlg.querySelector(dx < 0 ? ".g-next" : ".g-prev").click();
      });
    }
    dlgFotos = fotos; dlgI = i; dlgImg.alt = titulo;
    mostra();
    dlg.showModal();
  }

  // Página de uma notícia
  var art = document.getElementById("noticia");
  if (art) {
    var id = window.NOTICIA_ID || new URLSearchParams(location.search).get("id");
    var naoAchou = function (texto) {
      art.innerHTML = "";
      art.appendChild(el("h1", { "class": "sans ntit" }, "Notícia não encontrada"));
      art.appendChild(el("p", { "class": "nres" }, texto));
      art.appendChild(el("a", { href: "noticias.html", "class": "bt", style: "background:#1E2A78;color:#fff;align-self:flex-start" }, "Ver todas as notícias"));
    };
    if (!/^[0-9a-f-]{36}$/i.test(id || "")) return naoAchou("O link parece incompleto. Veja a lista com todas as notícias.");
    sb.from("noticias").select("*").eq("id", id).eq("publicado", true).maybeSingle().then(function (r) {
      if (r.error) return naoAchou("Não foi possível carregar a notícia agora. Tente de novo em instantes.");
      var n = r.data;
      if (!n) return naoAchou("Ela pode ter sido retirada do site. Veja a lista com todas as notícias.");
      document.title = n.titulo + " · Instituto Corrente do Bem";
      art.innerHTML = "";
      if (n.data) art.appendChild(el("span", { "class": "sans ndata" }, dataBR(n.data)));
      art.appendChild(el("h1", { "class": "sans ntit" }, n.titulo));
      if (n.resumo) art.appendChild(el("p", { "class": "nres" }, n.resumo));
      var fotos = n.fotos || [];
      if (fotos[0]) {
        var capa = el("img", { "class": "ncapa", src: fotos[0], alt: n.titulo });
        capa.addEventListener("click", function () { galeria(fotos, 0, n.titulo); });
        art.appendChild(capa);
      }
      var corpo = el("div", { "class": "ncorpo" });
      paragrafos(corpo, n.corpo);
      art.appendChild(corpo);
      if (fotos.length > 1) {
        art.appendChild(el("h2", { "class": "sans nsub" }, "Fotos"));
        var g = el("div", { "class": "nfotos" });
        fotos.forEach(function (f, i) {
          var b = el("button", { type: "button", "aria-label": "Ampliar a foto " + (i + 1) + " de " + fotos.length });
          b.appendChild(el("img", { src: f, alt: "", loading: "lazy" }));
          b.addEventListener("click", function () { galeria(fotos, i, n.titulo); });
          g.appendChild(b);
        });
        art.appendChild(g);
      }
      // Compartilhar
      // Link bonito (/noticias/<slug>/) quando a página própria já foi gerada; senão o link com ?id=
      var url = location.origin + "/noticia.html?id=" + n.id;
      var bonito = n.slug ? location.origin + "/noticias/" + n.slug + "/" : null;
      var sh = el("div", { "class": "nshare" });
      sh.appendChild(el("span", { "class": "sans", style: "font-weight:700" }, "Compartilhe:"));
      var wa = el("a", { "class": "bt", style: "background:#1E2A78;color:#fff", target: "_blank", rel: "noopener",
        href: "https://wa.me/?text=" + encodeURIComponent(n.titulo + " " + url) }, "WhatsApp");
      sh.appendChild(wa);
      var cp = el("button", { type: "button", "class": "bt", style: "background:#fff;color:#1E2A78;border:2px solid #C9D6F2;cursor:pointer" }, "Copiar link");
      cp.addEventListener("click", function () {
        var ok = function () { cp.textContent = "Link copiado"; setTimeout(function () { cp.textContent = "Copiar link"; }, 2200); };
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok, function () { prompt("Copie o link:", url); });
        else prompt("Copie o link:", url);
      });
      sh.appendChild(cp);
      art.appendChild(sh);
      var usaBonito = function () {
        url = bonito;
        wa.href = "https://wa.me/?text=" + encodeURIComponent(n.titulo + " " + url);
        if (location.href.indexOf(bonito) !== 0) history.replaceState(null, "", "/noticias/" + n.slug + "/");
      };
      if (bonito) {
        if (window.NOTICIA_ID) usaBonito();
        else fetch(bonito, { method: "HEAD", cache: "no-store" }).then(function (r) { if (r.ok) usaBonito(); }, function () {});
      }

      // Mais notícias
      var mais = document.getElementById("mais-noticias");
      if (mais) busca(3, n.id).then(function (r2) {
        if (r2.error || !r2.data || !r2.data.length) return;
        var g2 = document.getElementById("mais-noticias-grid");
        r2.data.forEach(function (x) { g2.appendChild(card(x)); });
        mais.hidden = false;
      });
    });
  }
})();
