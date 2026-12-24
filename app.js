/* E/R · tienda estática. Lee products.json y arma el catálogo. */
(() => {
  "use strict";

  const WHATSAPP = "573014316392";
  const CATEGORIAS = ["Bolsos", "Gafas", "Perfumes", "Relojes", "Zapatos", "Chaquetas y abrigos",
    "Buzos y sacos", "Polos y camisas", "Camisetas", "Jeans y pantalones", "Vestidos",
    "Medias y ropa interior", "Otros"];
  const RANGOS = [
    { label: "Hasta $200.000", min: 0, max: 200000 },
    { label: "$200.000 a $500.000", min: 200000, max: 500000 },
    { label: "$500.000 a $1.000.000", min: 500000, max: 1000000 },
    { label: "Más de $1.000.000", min: 1000000, max: Infinity },
  ];
  const WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3c-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.6-.3Z"/></svg>';

  const CART_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.2l2.3 11.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 8H6.3"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17.5" cy="20" r="1.3"/></svg>';

  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const pesos = (n) => "$" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  const state = { q: "", cat: "", rango: -1, marca: "" };
  let productos = [];

  /* ---------- WhatsApp ---------- */
  function waLink(p) {
    const talla = p.talla ? ` (${p.talla})` : "";
    const msg = `Hola, me interesa este producto del catálogo E/R: ${p.marca} · ${p.nombre}${talla}. ` +
      `Precio: ${pesos(p.precio)}. Ref. ${p.codigo}. ¿Está disponible?`;
    return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
  }

  /* ---------- filtros ---------- */
  function coincide(p, ignorar) {
    if (state.q) {
      const q = norm(state.q).trim();
      const qCod = q.replace(/[^a-z0-9]/g, "");
      const cod = norm(p.codigo).replace(/[^a-z0-9]/g, "");
      const porCodigo = qCod.length >= 3 && cod.includes(qCod);
      const texto = norm([p.nombre, p.marca, p.codigo, p.categoria].join(" "));
      if (!porCodigo && !q.split(/\s+/).every((w) => texto.includes(w))) return false;
    }
    if (ignorar !== "marca" && state.marca && p.marca !== state.marca) return false;
    if (ignorar !== "cat" && state.cat && p.categoria !== state.cat) return false;
    if (ignorar !== "rango" && state.rango >= 0) {
      const r = RANGOS[state.rango];
      if (p.precio < r.min || p.precio >= r.max) return false;
    }
    return true;
  }

  const ordenCat = (c) => { const i = CATEGORIAS.indexOf(c); return i < 0 ? 99 : i; };
  function lista() {
    return productos.filter((p) => coincide(p)).sort((a, b) =>
      (a.estado === "Disponible" ? 0 : 1) - (b.estado === "Disponible" ? 0 : 1) ||
      ordenCat(a.categoria) - ordenCat(b.categoria) ||
      a.id.localeCompare(b.id, "es", { numeric: true }));
  }

  /* ---------- tarjetas ---------- */
  function colorMarca(marca) {
    let h = 0;
    for (const ch of marca) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return "c" + ((h % 4) + 1);
  }
  function sinFoto(p) {
    return `<div class="noimg"><b>${esc(p.marca)}</b><span>Foto pronto</span></div>`;
  }
  function etiqueta(p) {
    const ok = p.estado === "Disponible";
    return `<span class="tag${ok ? " ok" : ""}">${ok ? "Disponible" : "Por llegar"}</span>`;
  }
  function tarjeta(p) {
    const foto = p.fotos.length
      ? `<img src="${esc(p.fotos[0])}" alt="${esc(p.marca + " " + p.nombre)}" loading="lazy" decoding="async" width="800" height="1000">`
      : sinFoto(p);
    const meta = [p.talla && `Talla ${p.talla}`, p.unidades > 1 && `${p.unidades} unidades`].filter(Boolean).join(" · ");
    return `<article class="card">
      <a class="card-link" href="#${esc(p.id)}" data-open="${esc(p.id)}">
        <div class="ph ${p.fotos.length ? "" : colorMarca(p.marca)}">${foto}${etiqueta(p)}</div>
        <span class="c-brand">${esc(p.marca)}</span>
        <span class="c-name">${esc(p.nombre)}</span>
        ${meta ? `<span class="c-meta">${esc(meta)}</span>` : ""}
        <span class="c-price">${pesos(p.precio)}</span>
      </a>
      <div class="acts">
        ${botonCarrito(p)}
        <a class="btn-wa ico" href="${waLink(p)}" target="_blank" rel="noopener" aria-label="Lo quiero: pedir por WhatsApp" title="Lo quiero">${WA_ICON}<span>Lo quiero</span></a>
      </div>
    </article>`;
  }

  function botonCarrito(p) {
    const en = !!carrito[p.id];
    return `<button class="btn-add${en ? " in" : ""}" type="button" data-add="${esc(p.id)}">${en ? "✓ En el carrito" : CART_ICON + "Añadir"}</button>`;
  }

  /* ---------- carrito ---------- */
  const CART_KEY = "er-carrito";
  let carrito = {};
  try { carrito = JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch { carrito = {}; }
  const guardar = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(carrito)); } catch {} };
  const enCarrito = () => Object.entries(carrito)
    .map(([id, n]) => ({ p: productos.find((x) => x.id === id), n }))
    .filter((x) => x.p);
  const cartEl = $("#cart"), cartOv = $("#cartOv");
  let volverCarrito = null, toastT;

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 2200);
  }

  function agregar(id) {
    const p = productos.find((x) => x.id === id);
    if (!p) return;
    if (carrito[id]) { abrirCarrito(); return; }
    carrito[id] = 1;
    guardar();
    actualizarBotones(id);
    pintarCarrito();
    toast("Añadido al carrito");
  }
  function cambiar(id, n) {
    const p = productos.find((x) => x.id === id);
    if (!p) return;
    if (n <= 0) delete carrito[id];
    else carrito[id] = Math.min(n, p.unidades);
    guardar();
    actualizarBotones(id);
    pintarCarrito();
  }
  function actualizarBotones(id) {
    document.querySelectorAll(`[data-add="${CSS.escape(id)}"]`).forEach((b) => {
      const en = !!carrito[id];
      b.classList.toggle("in", en);
      b.innerHTML = en ? "✓ En el carrito" : CART_ICON + (b.classList.contains("big-add") ? "Añadir al carrito" : "Añadir");
    });
  }

  function waCarrito(items) {
    const lineas = items.map(({ p, n }, i) => {
      const talla = p.talla ? ` (${p.talla})` : "";
      const cant = n > 1 ? ` x${n}` : "";
      return `${i + 1}. ${p.marca} · ${p.nombre}${talla}${cant}. ${pesos(p.precio * n)}. Ref. ${p.codigo}`;
    });
    const total = items.reduce((t, { p, n }) => t + p.precio * n, 0);
    const msg = `Hola, quiero comprar estos productos del catálogo E/R:\n\n${lineas.join("\n")}\n\nTotal: ${pesos(total)}. ¿Están disponibles?`;
    return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
  }

  function pintarCarrito() {
    const items = enCarrito();
    const unidades = items.reduce((t, x) => t + x.n, 0);
    const total = items.reduce((t, { p, n }) => t + p.precio * n, 0);
    const badge = $("#cartN");
    badge.textContent = unidades;
    badge.hidden = unidades === 0;
    $("#cartBtn").setAttribute("aria-label", unidades ? `Abrir carrito, ${unidades} producto${unidades === 1 ? "" : "s"}` : "Abrir carrito");

    if (!items.length) {
      $("#cartBody").innerHTML = `<div class="cart-empty"><p class="empty-t">Está vacío</p><p>Añade productos del catálogo y pídelos todos juntos por WhatsApp.</p><button class="btn-line" type="button" data-cart-close>Ver el catálogo</button></div>`;
      $("#cartF").innerHTML = "";
      return;
    }
    $("#cartBody").innerHTML = `<ul class="cart-list">${items.map(({ p, n }) => `
      <li class="ci">
        <a class="ci-ph ph ${p.fotos.length ? "" : colorMarca(p.marca)}" href="#${esc(p.id)}" data-cart-close>${p.fotos.length ? `<img src="${esc(p.fotos[0])}" alt="" loading="lazy">` : `<span class="ci-mk">${esc(p.marca)}</span>`}</a>
        <div class="ci-d">
          <span class="c-brand">${esc(p.marca)}</span>
          <a class="ci-n" href="#${esc(p.id)}" data-cart-close>${esc(p.nombre)}</a>
          <span class="c-meta">${[p.talla && `Talla ${p.talla}`, p.estado === "Por llegar" && "Por llegar"].filter(Boolean).map(esc).join(" · ")}</span>
          <div class="ci-r">
            ${p.unidades > 1
              ? `<div class="qty" role="group" aria-label="Cantidad"><button type="button" data-q="${esc(p.id)}" data-d="-1" aria-label="Quitar uno">−</button><span>${n}</span><button type="button" data-q="${esc(p.id)}" data-d="1" aria-label="Agregar uno"${n >= p.unidades ? " disabled" : ""}>+</button></div>`
              : `<span class="c-meta">1 unidad</span>`}
            <b>${pesos(p.precio * n)}</b>
          </div>
          <button class="ci-x" type="button" data-del="${esc(p.id)}">Quitar</button>
        </div>
      </li>`).join("")}</ul>`;
    $("#cartF").innerHTML = `
      <div class="cart-tot"><span>Total (${unidades} producto${unidades === 1 ? "" : "s"})</span><b>${pesos(total)}</b></div>
      <a class="btn-wa big-wa" href="${waCarrito(items)}" target="_blank" rel="noopener">${WA_ICON}Comprar todo por WhatsApp</a>
      <p class="nota">Te respondemos por WhatsApp para confirmar disponibilidad, pago y envío.</p>
      <button class="ci-vaciar" type="button" id="vaciar">Vaciar carrito</button>`;
  }

  function abrirCarrito() {
    if (!ov.hidden) cerrarFicha();
    volverCarrito = document.activeElement;
    pintarCarrito();
    $("#toast").classList.remove("show");
    cartEl.hidden = false;
    cartOv.hidden = false;
    document.body.classList.add("lock");
    requestAnimationFrame(() => cartEl.classList.add("on"));
    $(".x", cartEl).focus({ preventScroll: true });
  }
  function cerrarCarrito() {
    if (cartEl.hidden) return;
    cartEl.classList.remove("on");
    cartEl.hidden = true;
    cartOv.hidden = true;
    if (ov.hidden) document.body.classList.remove("lock");
    if (volverCarrito && document.contains(volverCarrito)) volverCarrito.focus({ preventScroll: true });
  }

  $("#cartBtn").addEventListener("click", abrirCarrito);
  cartOv.addEventListener("click", cerrarCarrito);
  cartEl.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-cart-close]")) { cerrarCarrito(); return; }
    const q = t.closest("[data-q]");
    if (q) { const id = q.dataset.q; cambiar(id, (carrito[id] || 0) + Number(q.dataset.d)); return; }
    const d = t.closest("[data-del]");
    if (d) { cambiar(d.dataset.del, 0); return; }
    if (t.closest("#vaciar")) {
      const ids = Object.keys(carrito);
      carrito = {};
      guardar();
      ids.forEach(actualizarBotones);
      pintarCarrito();
    }
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]");
    if (b) { e.preventDefault(); agregar(b.dataset.add); }
  });
  // si otra pestaña cambia el carrito, se sincroniza
  window.addEventListener("storage", (e) => {
    if (e.key !== CART_KEY) return;
    try { carrito = JSON.parse(e.newValue) || {}; } catch { carrito = {}; }
    productos.forEach((p) => actualizarBotones(p.id));
    pintarCarrito();
  });

  /* ---------- menús desplegables ---------- */
  const ddCat = $("#ddCat"), ddPrecio = $("#ddPrecio"), selMarca = $("#fMarca");

  function pintarMenus() {
    const baseCat = productos.filter((p) => coincide(p, "cat"));
    const cats = CATEGORIAS.filter((c) => baseCat.some((p) => p.categoria === c));
    baseCat.forEach((p) => { if (!cats.includes(p.categoria)) cats.push(p.categoria); });
    $(".dd-menu", ddCat).innerHTML =
      `<button type="button" role="menuitem" data-cat="" class="${state.cat ? "" : "on"}">Todas<b>${baseCat.length}</b></button>` +
      cats.map((c) => `<button type="button" role="menuitem" data-cat="${esc(c)}" class="${state.cat === c ? "on" : ""}">${esc(c)}<b>${baseCat.filter((p) => p.categoria === c).length}</b></button>`).join("");

    const baseR = productos.filter((p) => coincide(p, "rango"));
    $(".dd-menu", ddPrecio).innerHTML =
      `<button type="button" role="menuitem" data-rango="-1" class="${state.rango < 0 ? "on" : ""}">Todos los precios<b>${baseR.length}</b></button>` +
      RANGOS.map((r, i) => `<button type="button" role="menuitem" data-rango="${i}" class="${state.rango === i ? "on" : ""}">${r.label}<b>${baseR.filter((p) => p.precio >= r.min && p.precio < r.max).length}</b></button>`).join("");

    $(".dd-btn", ddCat).textContent = state.cat ? `Categorías: ${state.cat} ▾` : "Categorías ▾";
    $(".dd-btn", ddPrecio).textContent = state.rango >= 0 ? `Precio: ${RANGOS[state.rango].label} ▾` : "Precio ▾";
    ddCat.classList.toggle("active", !!state.cat);
    ddPrecio.classList.toggle("active", state.rango >= 0);

    const baseM = productos.filter((p) => coincide(p, "marca"));
    const marcas = [...new Set(productos.map((p) => p.marca))].sort((a, b) =>
      (a === "Otras marcas") - (b === "Otras marcas") || a.localeCompare(b, "es"));
    selMarca.innerHTML = `<option value="">Todas las marcas</option>` +
      marcas.map((m) => `<option value="${esc(m)}"${m === state.marca ? " selected" : ""}>${esc(m)} (${baseM.filter((p) => p.marca === m).length})</option>`).join("");
    selMarca.parentElement.classList.toggle("active", !!state.marca);
  }

  function cerrarMenus(except) {
    for (const dd of [ddCat, ddPrecio]) {
      if (dd === except) continue;
      dd.classList.remove("open");
      $(".dd-btn", dd).setAttribute("aria-expanded", "false");
    }
  }
  for (const dd of [ddCat, ddPrecio]) {
    const btn = $(".dd-btn", dd);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const abierto = dd.classList.toggle("open");
      dd.classList.remove("hold");
      btn.setAttribute("aria-expanded", String(abierto));
      cerrarMenus(dd);
    });
    // tras elegir con el mouse, el menú se oculta hasta que el puntero salga
    dd.addEventListener("mouseleave", () => dd.classList.remove("hold"));
    $(".dd-menu", dd).addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if ("cat" in b.dataset) state.cat = b.dataset.cat;
      if ("rango" in b.dataset) state.rango = Number(b.dataset.rango);
      dd.classList.remove("open");
      dd.classList.add("hold");
      btn.setAttribute("aria-expanded", "false");
      render();
      $("#count").scrollIntoView({ block: "nearest" });
    });
  }
  document.addEventListener("click", (e) => { if (!e.target.closest(".dd")) cerrarMenus(); });

  selMarca.addEventListener("change", () => { state.marca = selMarca.value; render(); });
  let t;
  $("#q").addEventListener("input", (e) => {
    clearTimeout(t);
    t = setTimeout(() => { state.q = e.target.value; render(); }, 120);
  });
  $("#limpiar").addEventListener("click", () => {
    Object.assign(state, { q: "", cat: "", rango: -1, marca: "" });
    $("#q").value = "";
    render();
  });

  /* ---------- render ---------- */
  function render() {
    pintarMenus();
    const l = lista();
    $("#grid").innerHTML = l.map(tarjeta).join("");
    $("#empty").hidden = l.length > 0;
    $("#count").textContent = l.length
      ? `${l.length} producto${l.length === 1 ? "" : "s"}`
      : "";
  }

  /* ---------- ficha con galería ---------- */
  const ov = $("#ov"), modal = $("#modal");
  let volverA = null;

  function abrirFicha(id) {
    const p = productos.find((x) => x.id === id);
    if (!p) { cerrarFicha(false); return; }
    const fotos = p.fotos;
    const varias = fotos.length > 1;
    modal.innerHTML = `
      <button class="x" type="button" data-close aria-label="Cerrar">✕</button>
      <div class="m-grid">
        <div class="gal">
          <div class="gal-main ${fotos.length ? "" : "ph " + colorMarca(p.marca)}">
            ${fotos.length
              ? `<div class="gal-track" tabindex="0" aria-label="Fotos">${fotos.map((f, i) => `<img src="${esc(f)}" alt="${esc(`${p.marca} ${p.nombre}, foto ${i + 1}`)}" ${i ? 'loading="lazy"' : ""} width="800" height="1000">`).join("")}</div>`
              : sinFoto(p)}
            ${varias ? `<button class="gal-arrow prev" type="button" aria-label="Foto anterior">‹</button><button class="gal-arrow next" type="button" aria-label="Foto siguiente">›</button>` : ""}
          </div>
          ${varias ? `<div class="thumbs">${fotos.map((f, i) => `<button type="button" data-ix="${i}" class="${i ? "" : "on"}" aria-label="Ver foto ${i + 1}"><img src="${esc(f)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
        </div>
        <div class="det">
          <span class="c-brand">${esc(p.marca)} · ${esc(p.categoria)}</span>
          <h2 id="mTitle">${esc(p.nombre)}</h2>
          <span class="ref">Ref. ${esc(p.codigo)}</span>
          <span class="big">${pesos(p.precio)}</span>
          <div class="rows">
            <div><span>Estado</span><span>${p.estado === "Disponible" ? "Disponible para entrega" : "Por llegar"}</span></div>
            ${p.talla ? `<div><span>Talla</span><span>${esc(p.talla)}</span></div>` : ""}
            <div><span>Unidades</span><span>${p.unidades}</span></div>
          </div>
          <button class="btn-add big-add${carrito[p.id] ? " in" : ""}" type="button" data-add="${esc(p.id)}">${carrito[p.id] ? "✓ En el carrito" : CART_ICON + "Añadir al carrito"}</button>
          <a class="btn-wa btn-wa-2" href="${waLink(p)}" target="_blank" rel="noopener">${WA_ICON}Lo quiero</a>
          <p class="nota">Te respondemos por WhatsApp para confirmar disponibilidad y envío.</p>
        </div>
      </div>`;
    if (ov.hidden) volverA = document.activeElement;
    ov.hidden = false;
    document.body.classList.add("lock");
    document.title = `${p.marca} · ${p.nombre} | E/R`;
    if (varias) iniciarGaleria();
    $(".x", modal).focus({ preventScroll: true });
  }

  function iniciarGaleria() {
    const track = $(".gal-track", modal);
    const prev = $(".gal-arrow.prev", modal), next = $(".gal-arrow.next", modal);
    const thumbs = [...modal.querySelectorAll(".thumbs button")];
    const n = thumbs.length;
    const actual = () => Math.round(track.scrollLeft / track.clientWidth);
    const ir = (i) => track.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * track.clientWidth, behavior: "smooth" });
    const marcar = () => {
      const i = actual();
      thumbs.forEach((b, k) => b.classList.toggle("on", k === i));
      prev.disabled = i <= 0;
      next.disabled = i >= n - 1;
    };
    prev.addEventListener("click", () => ir(actual() - 1));
    next.addEventListener("click", () => ir(actual() + 1));
    thumbs.forEach((b, k) => b.addEventListener("click", () => ir(k)));
    track.addEventListener("scroll", () => requestAnimationFrame(marcar), { passive: true });
    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); ir(actual() + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); ir(actual() - 1); }
    });
    marcar();
  }

  const TITULO = document.title;
  function cerrarFicha(tocarHash = true) {
    if (ov.hidden) return;
    ov.hidden = true;
    modal.innerHTML = "";
    document.body.classList.remove("lock");
    document.title = TITULO;
    if (tocarHash && location.hash) history.pushState("", TITULO, location.pathname + location.search);
    if (volverA) volverA.focus({ preventScroll: true });
  }

  function segunHash() {
    cerrarCarrito();
    const id = decodeURIComponent(location.hash.slice(1));
    if (id) abrirFicha(id); else cerrarFicha(false);
  }

  ov.addEventListener("click", (e) => {
    if (e.target === ov || e.target.closest("[data-close]")) cerrarFicha();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { cerrarMenus(); if (!cartEl.hidden) cerrarCarrito(); else cerrarFicha(); }
  });
  window.addEventListener("hashchange", segunHash);

  /* ---------- carga ---------- */
  $("#anio").textContent = new Date().getFullYear();
  fetch("products.json", { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((data) => {
      productos = data
        .map((p) => ({ ...p, fotos: Array.isArray(p.fotos) ? p.fotos.filter(Boolean) : [], talla: p.talla || "" }))
        // solo se muestran los productos con unidades y con al menos una foto
        .filter((p) => Number(p.unidades) > 0 && p.fotos.length > 0);
      let quitados = 0;
      for (const [id, n] of Object.entries(carrito)) {
        const p = productos.find((x) => x.id === id);
        if (!p) { delete carrito[id]; quitados++; }
        else if (n > p.unidades) carrito[id] = p.unidades;
      }
      guardar();
      render();
      pintarCarrito();
      segunHash();
      if (quitados) toast(quitados === 1 ? "Un producto de tu carrito ya se vendió" : `${quitados} productos de tu carrito ya se vendieron`);
    })
    .catch(() => {
      $("#grid").innerHTML = `<p class="count">No se pudo cargar el catálogo. Escríbenos por <a href="https://wa.me/${WHATSAPP}">WhatsApp</a>.</p>`;
    });
})();
