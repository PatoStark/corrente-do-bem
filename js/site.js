// Carrega as ações e os números cadastrados no painel e mostra no site.
// Se o banco não responder, o conteúdo fixo da página continua aparecendo.
(function () {
  var TIPOS = {
    casa: "Casa entregue",
    cestas: "Entrega de cestas",
    proteses: "Próteses e cadeiras",
    acao: "Ação social"
  };
  var cfg = window.CDB_CONFIG || {};
  if (!window.supabase || !cfg.url || cfg.url.indexOf("http") !== 0) return;
  var sb = window.supabase.createClient(cfg.url, cfg.anonKey);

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
    var meses = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
    return Number(p[2]) + " de " + meses[Number(p[1]) - 1] + " de " + p[0];
  }

  function card(a, comGaleria) {
    var art = el("article", { style: "background:#fff;border-radius:26px;padding:14px;display:flex;flex-direction:column" });
    var fotos = a.fotos || [];
    if (fotos.length) {
      var wrap = el("div", { style: "position:relative" });
      var img = el("img", { "class": "ph", src: fotos[0], alt: a.titulo, loading: "lazy", style: "width:100%;aspect-ratio:4 / 3;border-radius:18px" });
      wrap.appendChild(img);
      if (fotos.length > 1) {
        var n = el("span", { "class": "sans", style: "position:absolute;right:12px;bottom:12px;background:rgba(18,26,82,0.85);color:#fff;font-size:13px;font-weight:700;border-radius:999px;padding:6px 12px" }, fotos.length + " fotos");
        wrap.appendChild(n);
      }
      if (comGaleria) {
        wrap.style.cursor = "pointer";
        wrap.setAttribute("role", "button");
        wrap.setAttribute("tabindex", "0");
        wrap.setAttribute("aria-label", "Ver as fotos de " + a.titulo);
        var abrir = function () { galeria(a); };
        wrap.addEventListener("click", abrir);
        wrap.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } });
      }
      art.appendChild(wrap);
    }
    var corpo = el("div", { style: "padding:22px 12px 14px;display:flex;flex-direction:column;gap:10px" });
    var meta = [TIPOS[a.tipo] || "Ação", dataBR(a.data), a.local].filter(Boolean).join(" · ");
    corpo.appendChild(el("span", { "class": "sans", style: "font-size:14px;font-weight:700;color:#3A4066" }, meta));
    corpo.appendChild(el("h3", { "class": "sans", style: "margin:0;font-size:25px;font-weight:800;line-height:1.15" }, a.titulo));
    if (a.descricao) corpo.appendChild(el("p", { style: "margin:0;font-size:17px;color:#3A4066;white-space:pre-line" }, a.descricao));
    art.appendChild(corpo);
    return art;
  }

  // Galeria em tela cheia (página de todas as ações)
  var dlg, dlgImg, dlgInfo, dlgFotos = [], dlgI = 0;
  function mostra() {
    dlgImg.src = dlgFotos[dlgI];
    dlgInfo.textContent = (dlgI + 1) + " de " + dlgFotos.length;
  }
  function galeria(a) {
    if (!dlg) {
      dlg = el("dialog", { "class": "galeria", "aria-label": "Fotos da ação" });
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
    dlgFotos = a.fotos || []; dlgI = 0;
    dlgImg.alt = a.titulo;
    mostra();
    dlg.showModal();
  }

  var grid = document.getElementById("acoes-grid");
  if (grid) {
    var limite = Number(grid.getAttribute("data-limit")) || 0;
    var comGaleria = grid.hasAttribute("data-galeria");
    var filtros = document.getElementById("filtros");
    var todas = [];
    var desenha = function (tipo) {
      var lista = tipo ? todas.filter(function (a) { return a.tipo === tipo; }) : todas;
      if (limite) lista = lista.slice(0, limite);
      grid.innerHTML = "";
      if (!lista.length) {
        grid.appendChild(el("p", { "class": "sans", style: "margin:0;font-size:17px;color:#3A4066" }, "Nenhuma ação cadastrada nesta categoria ainda."));
        return;
      }
      lista.forEach(function (a) { grid.appendChild(card(a, comGaleria)); });
    };
    sb.from("acoes").select("*").eq("publicado", true)
      .order("data", { ascending: false, nullsFirst: false })
      .order("criado_em", { ascending: false })
      .then(function (r) {
        if (r.error || !r.data || !r.data.length) {
          // na página inicial mantém o conteúdo fixo; na página de ações avisa
          if (comGaleria) {
            grid.innerHTML = "";
            grid.appendChild(el("p", { "class": "sans", style: "margin:0;font-size:17px;color:#3A4066" },
              r.error ? "Não foi possível carregar as ações agora. Tente de novo em instantes." : "As ações vão aparecer aqui assim que forem cadastradas."));
          }
          return;
        }
        todas = r.data;
        desenha("");
        if (filtros) {
          filtros.addEventListener("click", function (e) {
            var b = e.target.closest("button[data-tipo]");
            if (!b) return;
            filtros.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
            desenha(b.getAttribute("data-tipo"));
          });
        }
      });
  }

  var nums = document.querySelectorAll("[data-num]");
  if (nums.length) {
    sb.from("numeros").select("*").then(function (r) {
      if (r.error || !r.data) return;
      r.data.forEach(function (n) {
        var v = document.querySelector('[data-num="' + n.chave + '"]');
        var l = document.querySelector('[data-num-rotulo="' + n.chave + '"]');
        if (v && n.valor) v.textContent = n.valor;
        if (l && n.rotulo) l.textContent = n.rotulo;
      });
    });
  }
})();
