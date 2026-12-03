

// ===== VALIDADOR DE NOMBRES Y APELLIDOS =====
// Devuelve { ok: true, valor } o { ok: false, mensaje }
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'di', 'van', 'von', 'san', 'santa', 'mc', 'mac', 'o', 'd', 'l']);

// Palabras que claramente no son nombres
const BLOQUEADAS = new Set(['test', 'prueba', 'nombre', 'nombres', 'apellido', 'apellidos', 'usuario', 'admin', 'null', 'undefined', 'hola', 'ninguno', 'ninguna', 'nadie', 'anonimo', 'anonymous', 'fulano', 'mengano', 'ejemplo', 'example', 'abc', 'xyz', 'xxx']);

const GRUPOS_2 = new Set(('bl br ch cl cr dr fl fr gl gr ll pl pr tr rr ps pt kr kl tw dw sw wr ' +
  'mb mp mn nc nd nf ng nj nk nq ns nt nv nx nz rb rc rd rf rg rj rl rm rn rp rq rs rt rv rz rx rk rw rh rt ' +
  'lb lc ld lf lg lj lm ln lp lq ls lt lv lz lk lx ' +
  'sb sc sf sg sj sk sm sn sp sq st sv sh sl ' +
  'bs bt bd cc ct ck cs cq dm dv dn ds gm gn gs ' +
  'tt tl tm tn tz ts th tc xc xp xt xs xm xl ' +
  'pp pc ph pn ft ff ss mm nn bb gg dd zz kk jh kh zh wh wn ws gh ks sy zm dg hn sr dl zb kc mt dh fh bh').split(' '));

const GRUPOS_3 = new Set(('str spr scr spl ntr nsp nst ndr ngr ngl nbr nfr nfl mbr mpr mpl mbl ltr lbr lch ' +
  'rtr rch rsh sch chr sth thr shr phr tch nch nds nts rts rds lls llc nks ngs nth rth mps rst ctr ldr ndl ' +
  'ntz ltz rtz nsc nsh rsc rtl ncl ncr rgl rgr rbl nkl lsh lfr ffr hnn llp lfs ngh thn thl').split(' '));

function quitarAcentos(t) {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const SECUENCIAS_TECLADO = (() => {
  const filas = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const res = [];
  for (const f of filas) {
    for (let i = 0; i + 4 <= f.length; i++) {
      const s = f.slice(i, i + 4);
      res.push(s, s.split('').reverse().join(''));
    }
  }
  return res;
})();

function palabraSospechosa(w) {
  // w: palabra en minúsculas, sin acentos, solo a-z
  if (BLOQUEADAS.has(w)) return 'bloqueada';
  if (w.length < 2) return 'corta';
  if (!/[aeiouy]/.test(w)) return 'sin_vocales';
  if (/(.)\1\1/.test(w)) return 'letra_repetida';
  if (/(.{3,})\1/.test(w) && w.length >= 6) return 'patron_repetido';
  if (/(..)\1{2,}/.test(w)) return 'patron_repetido';
  if (w.length >= 4 && new Set(w).size <= 2 && !/(.)\1/.test(w)) return 'pocas_letras';
  if (SECUENCIAS_TECLADO.some(s => w.includes(s))) return 'teclado';

  const grupos = w.match(/[^aeiouy]{2,}/g) || [];
  for (const g of grupos) {
    if (g.length >= 4 && g !== 'schw') return 'consonantes';
    if (g.length === 2 && !GRUPOS_2.has(g)) return 'consonantes';
    if (g.length === 3 && !GRUPOS_3.has(g)) return 'consonantes';
  }
  return null;
}

function validarNombrePersona(texto, etiqueta = 'nombre', maxPalabras = 4) {
  const valor = (texto || '').trim().replace(/\s+/g, ' ');
  if (!valor) return { ok: false, mensaje: `Ingresa tu ${etiqueta}.` };
  if (valor.length > 60) return { ok: false, mensaje: `Tu ${etiqueta} es demasiado largo.` };

  if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ '\-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/.test(valor)) {
    return { ok: false, mensaje: `Tu ${etiqueta} solo puede tener letras (sin números ni símbolos).` };
  }

  const palabras = quitarAcentos(valor).toLowerCase().split(/[ '\-]/).filter(Boolean);
  if (palabras.length > maxPalabras) return { ok: false, mensaje: `Demasiadas palabras en tu ${etiqueta}.` };

  for (const w of palabras) {
    if (PARTICULAS.has(w)) continue;
    if (palabraSospechosa(w)) {
      return { ok: false, mensaje: `Revisa tu ${etiqueta}: "${w}" no parece un nombre real.` };
    }
  }
  if (palabras.every(w => PARTICULAS.has(w))) return { ok: false, mensaje: `Ingresa un ${etiqueta} válido.` };

  return { ok: true, valor: formatearNombre(valor) };
}

// "maría josé de la cruz" → "María José de la Cruz"
function formatearNombre(valor) {
  const minusculas = valor.toLowerCase().replace(/(^|[ '\-])([a-záéíóúüñ])/g, (m, sep, letra) => sep + letra.toUpperCase());
  return minusculas.split(' ').map((p, i) => (i > 0 && PARTICULAS.has(quitarAcentos(p).toLowerCase())) ? p.toLowerCase() : p).join(' ');
}

function validarNombreCompleto(texto) {
  const r = validarNombrePersona(texto, 'nombre completo', 8);
  if (!r.ok) return r;
  const reales = quitarAcentos(r.valor).toLowerCase().split(/[ '\-]/).filter(w => w && !PARTICULAS.has(w));
  if (reales.length < 2) return { ok: false, mensaje: 'Escribe tu nombre y al menos un apellido.' };
  return r;
}

function validarNombreYApellido(nombres, apellidos) {
  const n = validarNombrePersona(nombres, 'nombre');
  if (!n.ok) return n;
  const a = validarNombrePersona(apellidos, 'apellido');
  if (!a.ok) return a;
  if (quitarAcentos(n.valor).toLowerCase() === quitarAcentos(a.valor).toLowerCase()) {
    return { ok: false, mensaje: 'Tus nombres y apellidos no pueden ser iguales.' };
  }
  return { ok: true, nombres: n.valor, apellidos: a.valor };
}

window.validarNombrePersona = validarNombrePersona;
window.validarNombreYApellido = validarNombreYApellido;
window.validarNombreCompleto = validarNombreCompleto;
window.formatearNombre = formatearNombre;

// --- INTERCEPTOR GLOBAL INTELIGENTE (LOCAL VS VERCEL) ---
const ES_LOCAL = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const API_URL = ES_LOCAL ? 'http://localhost:3000' : 'https://patarunner-app.onrender.com';

const originalFetch = window.fetch.bind(window);
let sesionExpiradaMostrada = false;

window.fetch = async function(url, config = {}) {
    // 1. Normalizar URL según el entorno (Local o Render)
    if (url && typeof url === 'string' && url.startsWith('/')) {
        url = API_URL + url;
    } else if (url && typeof url === 'string' && (url.includes('localhost') || url.includes('ngrok') || url.includes('patarunner-app.onrender.com'))) {
        const path = url.replace(/https?:\/\/[^\/]+/, '');
        url = API_URL + path;
    }

    // 2. Adjuntar token automáticamente si es petición hacia nuestra API
    const esNuestraAPI = typeof url === 'string' && url.startsWith(API_URL);
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');

    if (esNuestraAPI) {
        config.headers = {
            ...(config.headers || {}),
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        };
    }

    const response = await originalFetch(url, config);

    // 3. Manejar expiración de sesión (401 / 403)
    const esRutaAuth = typeof url === 'string' && (url.includes('/api/login') || url.includes('/api/usuarios/registro') || url.includes('/api/usuarios/verificar-otp'));
    if ((response.status === 401 || response.status === 403) && token && !esRutaAuth && !sesionExpiradaMostrada) {
        sesionExpiradaMostrada = true;
        sessionStorage.clear();
        localStorage.clear();

        if (typeof Swal !== 'undefined') {
            await Swal.fire({
                title: 'Sesión expirada',
                text: 'Tu sesión ha caducado por seguridad. Vuelve a iniciar sesión.',
                icon: 'warning',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Iniciar sesión',
                allowOutsideClick: false
            });
        }
        window.location.reload();
    }

    return response;
};
  lucide.createIcons();

  // ===================== ESTADO GENERAL =====================
  let orderState = "idle"; // idle | searching | assigned
  let activeOrder = null;
 let isRunner = (sessionStorage.getItem('isRunnerStatus') === 'true');
  let cart = []; // { id, category, name, price, qty }
// Destrabar visualmente el botón si ya es Runner al cargar la página
window.addEventListener('DOMContentLoaded', () => {
  cargarDatosPerfil();
    if (isRunner) {
        const btnRunner = document.getElementById("role-btn-runner");
        if (btnRunner) {
            // 1. Quitamos el bloqueo
            btnRunner.disabled = false;
            btnRunner.classList.remove("opacity-50", "cursor-not-allowed");
            
            // 2. Le quitamos el candadito
            btnRunner.innerHTML = "Runner";
        }
        
        // 3. NUEVO: Pintamos TODOS los botones de verde inmediatamente al abrir la web
document.querySelectorAll("#btn-postular-runner").forEach(applyBtn => {
            applyBtn.disabled = true;
            applyBtn.classList.remove("bg-blue-600");
            applyBtn.classList.add("bg-emerald-600");
        });
    }
});

let carruselAutoplayActivo = true;
let timerReanudarCarrusel = null;
const ESPERA_REANUDAR_CARRUSEL = 7000;   // ms sin tocar antes de volver al automático

setInterval(() => {
    if (!carruselAutoplayActivo) return;

    const tabInicio = document.getElementById('tab-inicio');
    if (tabInicio && !tabInicio.classList.contains('hidden')) {
        window.moverCarruselDestacados(1);
    }
}, 3500);

  const searchingBox = document.getElementById("searching-box");
  const inicioOrderStatus = document.getElementById("inicio-order-status");
  const inicioOrderStatusText = document.getElementById("inicio-order-status-text");

  const availableRunners = [
    { first: "Camila", last: "Rodríguez", initials: "CR", career: "Ing. de Sistemas", code: "u21341022" },
    { first: "Jorge", last: "Paredes", initials: "JP", career: "Administración de Empresas", code: "u20198765" },
    { first: "Sebastián", last: "Torres", initials: "ST", career: "Ing. Industrial", code: "u22456781" },
    { first: "Valeria", last: "Núñez", initials: "VN", career: "Ing. de Software", code: "u23217654" },
  ];

  const categoryLabels = { snack: "Snack", almuerzo: "Almuerzo", utiles: "Útiles", otro: "Otro" };

  // Reputación acumulada por Runner (suma de estrellas / cantidad de calificaciones)
  const ratingStore = {
    "Camila Rodríguez": { sum: 157, count: 32 },
    "Jorge Paredes": { sum: 85, count: 18 },
    "Sebastián Torres": { sum: 43, count: 9 },
    "Valeria Núñez": { sum: 15, count: 3 },
  };

  function getRunnerRatingText(name) {
    const r = ratingStore[name];
    if (!r || r.count === 0) return "Runner nuevo";
    return `★ ${(r.sum / r.count).toFixed(1)} (${r.count})`;
  }

  // ===================== CATÁLOGO DE LA TIENDA UTP (por tienda) =====================
  const storeEmoji = { "Frago Gourmet": "🥐", "Listo": "🏪", "Papelería UTP": "📎" };

  const storeCatalog = {
    snack: {
      stores: ["Frago Gourmet", "Listo"],
      products: {
        "Frago Gourmet": [
          { section: "Panes", items: [
            { name: "Pan ciabatta", price: 3.90, emoji: "🥖" },
            { name: "Pan de hamburguesa", price: 2.50, emoji: "🍞" },
            { name: "Hamburguesita", price: 5.90, emoji: "🍔" },
          ]},
          { section: "Postres", items: [
            { name: "Brownie", price: 4.50, emoji: "🍫" },
            { name: "Cheesecake", price: 6.00, emoji: "🍰" },
            { name: "Alfajor", price: 3.00, emoji: "🍪" },
          ]},
        ],
        "Listo": [
          { section: "Snacks", items: [
            { name: "Chizitos", price: 2.00, emoji: "🌽" },
            { name: "Galletas Soda Field", price: 1.50, emoji: "🍪" },
            { name: "Barra de cereal Quaker", price: 2.50, emoji: "🥣" },
          ]},
          { section: "Bebidas", items: [
            { name: "Agua San Luis 625ml", price: 2.50, emoji: "💧" },
            { name: "Gatorade 500ml", price: 4.00, emoji: "🥤" },
            { name: "Coca-Cola 500ml", price: 3.50, emoji: "🥤" },
          ]},
        ],
      },
    },
    almuerzo: {
      stores: ["Frago Gourmet"],
      products: {
        "Frago Gourmet": [
          { section: "Menú del día", type: "menu", items: [
            { name: "Económico", desc: "Arroz con pollo y agua de manzana", price: 8.90 },
            { name: "Estudiante", desc: "Arroz con pollo, ensalada y agua de manzana", price: 11.00 },
            { name: "Ejecutivo", desc: "Arroz con pollo, ensalada blanca, postre y gaseosa", price: 13.00 },
          ]},
          { section: "Platos a la Carta", items: [
            { name: "Sándwich de pollo", price: 6.00, emoji: "🥪" },
            { name: "Ensalada César", price: 7.50, emoji: "🥙" },
          ]},
          { section: "Bebidas", items: [
            { name: "Chicha morada", price: 3.00, emoji: "🧃" },
            { name: "Limonada", price: 3.00, emoji: "🍋" },
          ]},
          { section: "Dulces", items: [
            { name: "Gelatina", price: 2.50, emoji: "🍮" },
            { name: "Mazamorra morada", price: 3.00, emoji: "🍨" },
          ]},
        ],
      },
    },
    utiles: {
      stores: ["Papelería UTP"],
      products: {
        "Papelería UTP": [
          { section: "Folders", items: [
            { name: "Folder manila x10", price: 3.00, emoji: "📁" },
            { name: "Folder plástico", price: 2.50, emoji: "🗂️" },
          ]},
          { section: "Útiles", items: [
            { name: "Cuaderno universitario 100 hojas", price: 5.00, emoji: "📓" },
            { name: "Lapicero", price: 1.50, emoji: "🖊️" },
            { name: "Corrector", price: 3.00, emoji: "🖇️" },
            { name: "USB 16GB", price: 15.00, emoji: "💾" },
            { name: "Copias anilladas (10 hojas)", price: 2.00, emoji: "📎" },
          ]},
        ],
      },
    },
  };

  const cardBgPalette = ["bg-amber-50", "bg-blue-50", "bg-rose-50", "bg-emerald-50", "bg-violet-50"];

  // ===================== CARRITO: UTILIDADES =====================
  function getCartTotal() {
    return cart.reduce((s, i) => s + i.price * i.qty, 0);
  }
  function getCartCount() {
    return cart.reduce((s, i) => s + i.qty, 0);
  }
  function getCartItemsDisplay() {
    return cart.map(i => (i.qty > 1 ? `${i.name} ×${i.qty}` : i.name)).join(", ");
  }

  const cartSummaryText = document.getElementById("cart-summary-text");
  const catalogCartBar = document.getElementById("catalog-cart-bar");
  const catalogCartBarText = document.getElementById("catalog-cart-bar-text");

  function updateCartUI() {
    const count = getCartCount();
    const subtotal = getCartTotal();
    if (cartSummaryText) {
      cartSummaryText.textContent = count > 0 ? `${count} · S/ ${subtotal.toFixed(2)}` : "Carrito";
    }

    // NUEVO: Actualizar el badge numérico del carrito flotante en la barra curva
    const navCartBadge = document.getElementById("nav-cart-badge");
    if (navCartBadge) {
      if (count > 0) {
        navCartBadge.textContent = count;
        navCartBadge.classList.remove("hidden");
      } else {
        navCartBadge.classList.add("hidden");
      }
    }

    if (count > 0) {
      catalogCartBar.classList.remove("hidden");
      catalogCartBarText.textContent = `Ver carrito (${count}) · S/ ${subtotal.toFixed(2)}`;
    } else {
      catalogCartBar.classList.add("hidden");
    }

    if (!cartModal.classList.contains("hidden")) {
      renderCartModalContents();
    }
  }

  // ===================== MODAL: TIENDAS Y PRODUCTOS =====================
  const productModal = document.getElementById("product-modal");
  const productModalTitle = document.getElementById("product-modal-title");
  const storeTabs = document.getElementById("store-tabs");
  const productListView = document.getElementById("product-list-view");
  const productList = document.getElementById("product-list");
  let currentProductCategory = null;
  let currentProductStore = null;

  function slugify(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  }

  function renderQtyControlHTML(qty) {
    if (qty > 0) {
      return `
        <div class="flex items-center gap-0.5 bg-white rounded-full shadow border border-slate-100 pl-1 pr-1 py-0.5">
          <button class="qty-minus w-6 h-6 rounded-full text-slate-500 flex items-center justify-center text-[13px]">−</button>
          <span class="qty-value text-[11.5px] font-bold w-4 text-center">${qty}</span>
          <button class="qty-plus w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-[13px]">+</button>
        </div>
      `;
    }
    return `<button class="qty-plus w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-[15px] shadow-md">+</button>`;
  }

  function renderProductCard(cat, store, sectionName, p, index, colorIndex) {
    const id = `${cat}-${slugify(store)}-${slugify(sectionName)}-${index}`;
    const existing = cart.find(i => i.id === id);
    const qty = existing ? existing.qty : 0;
    const bg = cardBgPalette[colorIndex % cardBgPalette.length];
    return `
      <div class="product-card relative rounded-2xl border border-slate-100 overflow-hidden bg-white"
        data-id="${id}" data-name="${p.name}" data-price="${p.price}" data-cat="${cat}">
        <div class="h-16 flex items-center justify-center text-[30px] ${bg}">${p.emoji || "🛍️"}</div>
        <div class="px-2.5 pt-2 pb-2.5">
          <p class="text-[11.5px] font-medium text-slate-800 leading-snug line-clamp-2 min-h-[28px]">${p.name}</p>
          <span class="font-mono-stat text-[11.5px] font-bold text-blue-600 block mt-1">S/ ${p.price.toFixed(2)}</span>
        </div>
        <div class="qty-control absolute top-1.5 right-1.5">${renderQtyControlHTML(qty)}</div>
      </div>
    `;
  }

  function renderMenuRow(cat, store, sectionName, p, index) {
    const id = `${cat}-${slugify(store)}-${slugify(sectionName)}-${index}`;
    const existing = cart.find(i => i.id === id);
    const qty = existing ? existing.qty : 0;
    return `
      <div class="product-card flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100"
        data-id="${id}" data-name="${p.name}" data-price="${p.price}" data-cat="${cat}">
        <div class="min-w-0">
          <p class="text-[12.5px] font-semibold text-slate-800">${index + 1}. ${p.name}</p>
          <p class="text-[11px] text-slate-500 mt-0.5 leading-snug">${p.desc || ""}</p>
          <span class="font-mono-stat text-[12px] font-bold text-blue-600 block mt-1">S/ ${p.price.toFixed(2)}</span>
        </div>
        <div class="qty-control shrink-0">${renderQtyControlHTML(qty)}</div>
      </div>
    `;
  }

  function renderSection(cat, store, sec, colorOffset) {
    const header = `<p class="text-[12.5px] font-display font-bold text-slate-900 mt-1 mb-2">${sec.section}</p>`;
    if (sec.type === "menu") {
      return `<div class="mb-4">${header}<div class="space-y-2">${sec.items.map((p, i) => renderMenuRow(cat, store, sec.section, p, i)).join("")}</div></div>`;
    }
    return `<div class="mb-4">${header}<div class="grid grid-cols-2 gap-2.5">${sec.items.map((p, i) => renderProductCard(cat, store, sec.section, p, i, colorOffset + i)).join("")}</div></div>`;
  }

  // Logos de tiendas fijos arriba del catálogo (pestañas, como en el diseño de Figma)
  function renderStoreTabs(cat, activeStore) {
    const stores = storeCatalog[cat].stores;
    storeTabs.innerHTML = stores.map(store => {
      const active = store === activeStore;
      return `
        <button class="store-tab-btn flex flex-col items-center gap-1 shrink-0" data-store="${store}">
          <div class="w-12 h-12 rounded-full flex items-center justify-center text-[22px] bg-white border-2 ${active ? "border-blue-600" : "border-slate-200"} shadow-sm ${active ? "" : "opacity-60"}">
            ${storeEmoji[store] || "🏪"}
          </div>
          <span class="text-[10px] font-semibold ${active ? "text-blue-600" : "text-slate-400"}">${store}</span>
        </button>
      `;
    }).join("");
  }

  function showProductListView(cat, store) {
    currentProductStore = store;
    renderStoreTabs(cat, store);

    let colorOffset = 0;
    productList.innerHTML = storeCatalog[cat].products[store].map(sec => {
      const html = renderSection(cat, store, sec, colorOffset);
      colorOffset += sec.items.length;
      return html;
    }).join("");
  }

  function openProductModal(cat) {
  window.currentProductCategory = cat; // Guarda 'snack', 'almuerzo' o 'utiles'
  currentProductCategory = cat;

  productModalTitle.textContent = (cat === 'externo') ? 'Cerca de la UTP' : 'Productos de la tienda UTP';

  // Llama a cargarCatalogo() que filtrará por la categoría guardada arriba
  cargarCatalogo(); 

  productModal.classList.remove("hidden");
  productModal.classList.add("flex");
  updateCartUI();
}

  function closeProductModal() {
    productModal.classList.add("hidden");
    productModal.classList.remove("flex");
  }

  document.getElementById("product-modal-close-btn").addEventListener("click", closeProductModal);


  productList.addEventListener("click", (e) => {
    const plus = e.target.closest(".qty-plus");
    const minus = e.target.closest(".qty-minus");
    if (!plus && !minus) return;

    const card = e.target.closest(".product-card");
    const id = card.dataset.id;
    let item = cart.find(i => i.id === id);

    if (plus) {
      if (!item) {
        item = { id, category: card.dataset.cat, name: card.dataset.name, price: parseFloat(card.dataset.price), qty: 0 };
        cart.push(item);
      }
      item.qty++;
    } else if (minus && item) {
      item.qty--;
      if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
    }

    const qty = item && item.qty > 0 ? item.qty : 0;
    card.querySelector(".qty-control").innerHTML = renderQtyControlHTML(qty);

    updateCartUI();
  });

  document.getElementById("catalog-cart-bar-btn").addEventListener("click", () => {
    closeProductModal();
    openCartModal();
  });

  // ===================== SELECCIÓN DE CATEGORÍA =====================
  document.querySelectorAll(".cat-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (btn.dataset.cat === "otro") {
        openSpecifyModal();
        return;
      }
      openProductModal(btn.dataset.cat);
    });
  });

  // ===================== MODAL: AGREGAR ÍTEM PERSONALIZADO ("Otro") =====================
  const specifyModal = document.getElementById("specify-modal");
  const specifyInput = document.getElementById("specify-input");
  const specifyPriceInput = document.getElementById("specify-price-input");
  const specifyConfirmBtn = document.getElementById("specify-confirm-btn");
  const specifyCancelBtn = document.getElementById("specify-cancel-btn");

  function openSpecifyModal() {
    specifyInput.value = "";
    specifyPriceInput.value = "";
    updateSpecifyConfirmState();
    specifyModal.classList.remove("hidden");
    specifyModal.classList.add("flex");
    specifyInput.focus();
  }

  function closeSpecifyModal() {
    specifyModal.classList.add("hidden");
    specifyModal.classList.remove("flex");
  }

  function updateSpecifyConfirmState() {
    const hasText = specifyInput.value.trim().length > 0;
    const price = parseFloat(specifyPriceInput.value);
    const hasPrice = !isNaN(price) && price > 0;
    const ok = hasText && hasPrice;
    specifyConfirmBtn.disabled = !ok;
    specifyConfirmBtn.classList.toggle("bg-blue-600", ok);
    specifyConfirmBtn.classList.toggle("text-white", ok);
    specifyConfirmBtn.classList.toggle("bg-slate-100", !ok);
    specifyConfirmBtn.classList.toggle("text-slate-400", !ok);
  }
  specifyInput.addEventListener("input", updateSpecifyConfirmState);
  specifyPriceInput.addEventListener("input", updateSpecifyConfirmState);

  specifyCancelBtn.addEventListener("click", closeSpecifyModal);

  specifyConfirmBtn.addEventListener("click", () => {
    const text = specifyInput.value.trim();
    const price = parseFloat(specifyPriceInput.value);
    if (!text || isNaN(price) || price <= 0) return;

cart.push({ id: "favor_personalizado", category: "otro", name: text, price, qty: 1 });    updateCartUI();
    closeSpecifyModal();
  });

  // ===================== MODAL: CARRITO + LOGÍSTICA =====================
  const cartModal = document.getElementById("cart-modal");
  const cartItemsList = document.getElementById("cart-items-list");
  const cartSubtotalText = document.getElementById("cart-subtotal-text");
  const cartLocationInput = document.getElementById("cart-location-input");
  const cartFeeInput = document.getElementById("cart-fee-input");
  const cartTotalText = document.getElementById("cart-total-text");
  const cartPublishBtn = document.getElementById("cart-publish-btn");
  const cartHintText = document.getElementById("cart-hint-text");

  function renderCartItemsList() {
    cartItemsList.innerHTML = cart.length
      ? cart.map(i => `
        <div class="flex items-center justify-between px-3 py-2.5">
          <p class="text-[12.5px] text-slate-700 truncate">${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}</p>
          <div class="flex items-center gap-2 shrink-0">
            <span class="font-mono-stat text-[12.5px] font-semibold text-slate-900">S/ ${(i.price * i.qty).toFixed(2)}</span>
            <button class="cart-remove-btn text-slate-300" data-id="${i.id}">
              <i data-lucide="x" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `).join("")
      : `<p class="text-[12px] text-slate-400 text-center py-6">Aún no agregaste productos</p>`;
    lucide.createIcons();
  }

  function updateCartTotals() {
    const subtotal = getCartTotal();
    const fee = parseFloat(cartFeeInput.value) || 0;
    cartSubtotalText.textContent = `S/ ${subtotal.toFixed(2)}`;
    cartTotalText.textContent = `S/ ${(subtotal + fee).toFixed(2)}`;
    validateCartPublish();
  }

 function validateCartPublish() {
    const fee = parseFloat(cartFeeInput.value);
    const loc = cartLocationInput.value.trim();
    const ok = cart.length > 0 && loc.length > 0 && !isNaN(fee) && fee > 0;
    
    // NUEVO: El botón siempre estará habilitado para poder recibir el clic y mostrar la alerta
    cartPublishBtn.disabled = false; 
    
    cartPublishBtn.classList.toggle("bg-blue-600", ok);
    cartPublishBtn.classList.toggle("text-white", ok);
    cartPublishBtn.classList.toggle("bg-slate-100", !ok);
    cartPublishBtn.classList.toggle("text-slate-400", !ok);
    cartHintText.classList.toggle("hidden", ok);
}

    function aplicarModoExternoCarrito() {
    const esExterno = cart.length > 0 && !!cart[0].externo;
    const recordatorio = document.getElementById("cart-reminder-box");
    const bloquePago   = document.getElementById("cart-payment-block");
    const avisoExterno = document.getElementById("cart-externo-box");
    const etiquetaTotal = document.getElementById("cart-total-label");

    if (recordatorio)  recordatorio.classList.toggle("hidden", esExterno);
    if (bloquePago)    bloquePago.classList.toggle("hidden", esExterno);
    if (avisoExterno)  avisoExterno.classList.toggle("hidden", !esExterno);
    if (etiquetaTotal) etiquetaTotal.textContent = esExterno ? "Total estimado" : "Total a cobrar";
  }

  function renderCartModalContents() {
    renderCartItemsList();
    updateCartTotals();
    aplicarModoExternoCarrito();
  }

  function openCartModal() {
    renderCartModalContents();
    cartModal.classList.remove("hidden");
    cartModal.classList.add("flex");
  }

  function closeCartModal() {
    cartModal.classList.add("hidden");
    cartModal.classList.remove("flex");
  }

  window.abrirCarrito = openCartModal; // lo usa el botón central de la barra
  document.getElementById("cart-close-btn").addEventListener("click", closeCartModal);

  cartItemsList.addEventListener("click", (e) => {
    const btn = e.target.closest(".cart-remove-btn");
    if (!btn) return;
    cart = cart.filter(i => i.id !== btn.dataset.id);
    renderCartModalContents();
    updateCartUI();
  });

  cartLocationInput.addEventListener("input", validateCartPublish);
  cartFeeInput.addEventListener("input", updateCartTotals);



  // ===================== MIS PEDIDOS: TARJETA ACTIVA DINÁMICA =====================
  const pedidosEmptyText = document.getElementById("pedidos-empty-text");
  const activeOrderCard = document.getElementById("active-order-card");
  const filterActivosBtn = document.getElementById("filter-activos-btn");

  function getActiveChatData() {
    return {
      student: activeOrder.runnerName,
      initials: activeOrder.runner.initials,
      foto: activeOrder.runnerFoto || activeOrder.runner_foto || "",
      item: activeOrder.item,
      route: activeOrder.route,
      price: activeOrder.price,
      context: "customer",
    };
  }

  function renderActiveOrderCard() {
    if (!activeOrder) return;
    pedidosEmptyText.classList.add("hidden");
    activeOrderCard.classList.remove("hidden");
    filterActivosBtn.textContent = "Activos (1)";

    const o = activeOrder;
    activeOrderCard.innerHTML = `
      <div class="flex items-center justify-between mb-2">
        <span class="text-[11px] font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">En camino</span>
        <span class="font-mono-stat text-[13px] font-semibold text-blue-700">${o.price}</span>
      </div>
      <p class="text-[14px] font-semibold text-slate-900">${o.item}</p>
      <p class="text-[11.5px] text-slate-500 mt-0.5">${o.route}</p>
      <div class="mt-3 bg-white rounded-xl p-3 flex items-center gap-3 border border-blue-100">
        <div class="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-display font-bold text-[13px] shrink-0">${o.runner.initials}</div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <p class="text-[13px] font-semibold leading-tight truncate text-slate-900">${o.runnerName}</p>
            <span class="shrink-0 flex items-center gap-0.5 text-[9px] font-bold text-amber-900 bg-amber-300 px-1.5 py-0.5 rounded-full">
              <i data-lucide="zap" class="w-2.5 h-2.5"></i>RUNNER
            </span>
          </div>
          <p class="text-[11px] text-slate-500 truncate">${o.runner.career}</p>
          <p class="text-[10.5px] text-amber-600 font-semibold">${getRunnerRatingText(o.runnerName)}</p>
        </div>
      </div>
      <button onclick="openChatModal(getActiveChatData())" id="pedidos-chat-btn" class="w-full mt-3 py-2.5 rounded-lg bg-blue-600 text-white text-[12.5px] font-semibold flex items-center justify-center gap-1.5">
        <i data-lucide="message-circle" class="w-4 h-4"></i> Chatear y pagar
      </button>
      <button onclick="openRatingModalForActiveOrder()" id="pedidos-delivered-btn" class="w-full mt-2 py-2.5 rounded-lg border border-blue-200 text-blue-700 text-[12px] font-semibold">
        Marcar pedido como entregado
      </button>
      <button onclick="anularPedido()" id="pedidos-cancel-btn" class="w-full mt-2 py-2.5 rounded-lg border border-red-300 text-red-600 bg-red-50 text-[12px] font-semibold">
    Cancelar pedido
</button>
    `;
    lucide.createIcons();

  }

  function clearActiveOrderCard() {
    activeOrder = null;
    activeOrderCard.classList.add("hidden");
    activeOrderCard.innerHTML = "";
    pedidosEmptyText.classList.remove("hidden");
    filterActivosBtn.textContent = "Activos (0)";
  }

  function prependHistorialCard(html) {
    document.getElementById("historial-dynamic").insertAdjacentHTML("afterbegin", html);
    lucide.createIcons();
  }

  document.querySelectorAll(".filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach(b => {
        b.classList.remove("active", "bg-blue-600", "text-white");
        b.classList.add("bg-slate-100", "text-slate-500");
      });
      btn.classList.add("active", "bg-blue-600", "text-white");
      btn.classList.remove("bg-slate-100", "text-slate-500");

      const filter = btn.dataset.filter;
      document.getElementById("pedidos-activos").classList.toggle("hidden", filter !== "activos");
      document.getElementById("pedidos-historial").classList.toggle("hidden", filter !== "historial");
    });
  });

  // ===================== CALIFICACIÓN POR ESTRELLAS =====================
  const ratingModal = document.getElementById("rating-modal");
  const ratingStars = document.querySelectorAll(".rating-star");
  const submitRatingBtn = document.getElementById("submit-rating-btn");
  let selectedRating = 0;

  function openRatingModalForActiveOrder() {
    if (!activeOrder) return;
    selectedRating = 0;
    ratingStars.forEach(s => s.classList.remove("text-amber-400"));
    ratingStars.forEach(s => s.classList.add("text-slate-300"));
    submitRatingBtn.disabled = true;
    submitRatingBtn.classList.add("bg-slate-100", "text-slate-400");
    submitRatingBtn.classList.remove("bg-blue-600", "text-white");

    document.getElementById("rating-runner-avatar").textContent = activeOrder.runner.initials;
    document.getElementById("rating-runner-name").textContent = activeOrder.runnerName;

    ratingModal.classList.remove("hidden");
    ratingModal.classList.add("flex");
  }

  ratingStars.forEach(star => {
    star.addEventListener("click", () => {
      selectedRating = Number(star.dataset.star);
      ratingStars.forEach(s => {
        const filled = Number(s.dataset.star) <= selectedRating;
        s.classList.toggle("text-amber-400", filled);
        s.classList.toggle("text-slate-300", !filled);
      });
      submitRatingBtn.disabled = false;
      submitRatingBtn.classList.remove("bg-slate-100", "text-slate-400");
      submitRatingBtn.classList.add("bg-blue-600", "text-white");
    });
  });

submitRatingBtn.addEventListener("click", async () => {
    if (selectedRating === 0 || !window.pedidoCalificarActual) return;
    
    const textoOriginal = submitRatingBtn.textContent;
    submitRatingBtn.disabled = true;
    submitRatingBtn.textContent = "Enviando...";

    try {
    const respuesta = await fetch(`/api/pedidos/${window.pedidoCalificarActual.id_pedido}/calificar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            calificacion: selectedRating,
            id_runner: window.pedidoCalificarActual.id_runner
        })
    });

    if (respuesta.ok) {
        Swal.fire({
            title: '¡Muchas gracias!',
            text: 'Tu calificación ha sido registrada con éxito.',
            icon: 'success',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });

        ratingModal.classList.add("hidden");
        ratingModal.classList.remove("flex");
        window.pedidoCalificarActual = null;

        // Refrescamos el historial para que desaparezca el botón y salga "Ya calificado"
        if (typeof cargarHistorial === 'function') cargarHistorial();
    } else {
        Swal.fire({
            title: 'Error',
            text: 'No se pudo enviar la calificación. Inténtalo de nuevo.',
            icon: 'error',
            confirmButtonColor: '#2563eb'
        });
    }
} catch (error) {
    console.error("Error:", error);
    Swal.fire({
        title: 'Error de conexión',
        text: 'Ocurrió un problema de conexión al calificar.',
        icon: 'error',
        confirmButtonColor: '#2563eb'
    });
} finally {
    submitRatingBtn.disabled = false;
    submitRatingBtn.textContent = textoOriginal;
}
});

// NUEVO: Función global para abrir el modal desde el historial
window.abrirModalCalificacion = function(id_pedido, id_runner, nombre_runner) {
    selectedRating = 0;
    ratingStars.forEach(s => {
        s.classList.remove("text-amber-400");
        s.classList.add("text-slate-300");
    });
    
    submitRatingBtn.disabled = true;
    submitRatingBtn.classList.add("bg-slate-100", "text-slate-400");
    submitRatingBtn.classList.remove("bg-blue-600", "text-white");

    let iniciales = "??";
    if (nombre_runner && nombre_runner !== 'Sin asignar') {
        iniciales = inicialesDeNombre(nombre_runner);
    }

    document.getElementById("rating-runner-avatar").textContent = iniciales;
    document.getElementById("rating-runner-name").textContent = nombre_runner || "Tu Runner";

    // Guardamos los IDs temporalmente para cuando el usuario presione "Enviar"
    window.pedidoCalificarActual = { id_pedido, id_runner };

    ratingModal.classList.remove("hidden");
    ratingModal.classList.add("flex");
};

  document.getElementById("skip-rating-btn").addEventListener("click", () => {
    ratingModal.classList.add("hidden");
    ratingModal.classList.remove("flex");
  });

  // ===================== RUNNER: ACEPTAR / CANCELAR (delegación) =====================
  const runnerDisponibles = document.getElementById("runner-disponibles");
  const cancelAlertModal = document.getElementById("cancel-alert-modal");
  let cancelledCardRef = null;

  function renderAcceptedButtons(card) {
    const wrap = card.querySelector(".card-actions");
    wrap.innerHTML = `
        <button onclick="openChatModal({ ...this.closest('.runner-order-card').dataset, foto: this.closest('.runner-order-card').dataset.foto || '' })" class="accept-btn text-[12px] font-semibold px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-700">Abrir chat</button>
        <button class="cancel-order-btn text-[12px] font-semibold px-3 py-1.5 rounded-full border border-red-200 text-red-600">Cancelar</button>
    `;
}

  function cancelOrderCard(card) {
    card.classList.remove("border-emerald-200", "bg-emerald-50/50");
    card.classList.add("border-red-200", "bg-red-50/40");
    const wrap = card.querySelector(".card-actions");
    wrap.innerHTML = `<span class="text-[11px] font-semibold text-red-600 px-1">Cancelado</span>`;

    cancelledCardRef = card;
    document.getElementById("cancel-alert-student").textContent = card.dataset.student;
    cancelAlertModal.classList.remove("hidden");
    cancelAlertModal.classList.add("flex");
  }

  function closeCancelAlert() {
    cancelAlertModal.classList.add("hidden");
    cancelAlertModal.classList.remove("flex");
    cancelledCardRef = null;
  }

  document.getElementById("cancel-alert-yes").addEventListener("click", () => {
    if (!cancelledCardRef) return;
    const card = cancelledCardRef;
    delete card.dataset.accepted;
    card.classList.remove("border-red-200", "bg-red-50/40");
    card.classList.add("border-slate-100");
    const timeEl = card.querySelector(".card-time");
    if (timeEl) timeEl.textContent = "justo ahora";
    const wrap = card.querySelector(".card-actions");
    wrap.innerHTML = `<button class="accept-btn text-[12px] font-semibold px-3.5 py-1.5 rounded-full bg-blue-600 text-white">Aceptar</button>`;
    closeCancelAlert();
  });

  document.getElementById("cancel-alert-no").addEventListener("click", closeCancelAlert);

  runnerDisponibles.addEventListener("click", (e) => {
    const acceptBtn = e.target.closest(".accept-btn");
    if (acceptBtn) {
      const card = acceptBtn.closest(".runner-order-card");
      if (!card.dataset.accepted) {
        card.dataset.accepted = "true";
        card.classList.remove("border-slate-100");
        card.classList.add("border-emerald-200", "bg-emerald-50/50");
        renderAcceptedButtons(card);
      }
      openChatModal({
    ...card.dataset,
    foto: card.dataset.foto || card.dataset.alumnoFoto || ""
});
      return;
    }
    const cancelBtn = e.target.closest(".cancel-order-btn");
    if (cancelBtn) {
      cancelOrderCard(cancelBtn.closest(".runner-order-card"));
    }
  });

  document.querySelectorAll(".runner-view-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".runner-view-btn").forEach(b => {
        b.classList.remove("active", "bg-blue-600", "text-white");
        b.classList.add("bg-slate-100", "text-slate-500");
      });
      btn.classList.add("active", "bg-blue-600", "text-white");
      btn.classList.remove("bg-slate-100", "text-slate-500");

      const view = btn.dataset.view;
      document.getElementById("runner-disponibles").classList.toggle("hidden", view !== "disponibles");
    });
  });


  // ===================== CHAT + PAGO =====================
  const chatModal = document.getElementById("chat-modal");
  const chatMessages = document.getElementById("chat-messages");
  const chatInput = document.getElementById("chat-input");
  const chatStore = {};

  function renderBubble(text, from) {
    const wrap = document.createElement("div");
    wrap.className = from === "me" ? "flex justify-end" : "flex justify-start";
    const bubble = document.createElement("div");
    bubble.className = from === "me"
      ? "max-w-[75%] bg-blue-600 text-white text-[12.5px] leading-snug px-3.5 py-2 rounded-2xl rounded-br-sm"
      : "max-w-[75%] bg-white border border-slate-100 text-slate-700 text-[12.5px] leading-snug px-3.5 py-2 rounded-2xl rounded-bl-sm";
    bubble.textContent = text;
    wrap.appendChild(bubble);
    chatMessages.appendChild(wrap);
  }

  function addBubble(text, from) {
    const key = chatModal.dataset.activeStudent;
    if (key && chatStore[key]) chatStore[key].messages.push({ text, from });
    renderBubble(text, from);
  }

  function renderPaymentCard(key) {
    const state = chatStore[key];
    const title = state.context === "customer" ? "Paga a tu Runner" : "Pago del pedido";
    const wrap = document.createElement("div");
    wrap.className = "mx-auto max-w-[85%] w-full bg-white border border-blue-100 rounded-2xl p-3";
    wrap.innerHTML = `
      <p class="text-[11px] text-slate-500 text-center mb-2">${title}</p>
      <p class="font-mono-stat text-[18px] font-bold text-blue-600 text-center mb-3">${state.price}</p>
      <div class="flex gap-2">
        <button id="pay-yape-btn" class="flex-1 py-2 rounded-lg bg-purple-600 text-white text-[12px] font-semibold" ${state.paid ? "disabled" : ""}>Pagar con Yape</button>
        <button id="pay-plin-btn" class="flex-1 py-2 rounded-lg bg-sky-500 text-white text-[12px] font-semibold" ${state.paid ? "disabled" : ""}>Pagar con Plin</button>
      </div>
      <p id="pay-confirmed" class="${state.paid ? "" : "hidden"} text-[11px] text-emerald-600 font-semibold text-center mt-2">✓ Pago enviado</p>
    `;
    if (state.paid) {
      wrap.querySelectorAll("#pay-yape-btn, #pay-plin-btn").forEach(b => b.classList.add("opacity-40"));
    }
    chatMessages.appendChild(wrap);

    wrap.querySelectorAll("#pay-yape-btn, #pay-plin-btn").forEach(payBtn => {
      payBtn.addEventListener("click", () => {
        const method = payBtn.id === "pay-yape-btn" ? "Yape" : "Plin";
        state.paid = true;
        wrap.querySelectorAll("#pay-yape-btn, #pay-plin-btn").forEach(b => {
          b.disabled = true;
          b.classList.add("opacity-40");
        });
        wrap.querySelector("#pay-confirmed").classList.remove("hidden");
        addBubble(`Listo, te acabo de pagar por ${method} 👍`, "me");
        chatMessages.scrollTop = chatMessages.scrollHeight;
      }, { once: true });
    });
  }

 let intervaloChatActual = null;

 // Iniciales: 1er nombre + 1er apellido (4+ palabras = 2 nombres + 2 apellidos)
function inicialesDeNombre(completo) {
    const p = (completo || '').trim().split(/\s+/).filter(Boolean);
    if (!p.length) return 'U';
    const apellido = p.length >= 4 ? p[2] : p[1];
    return (p[0][0] + (apellido ? apellido[0] : '')).toUpperCase();
}
window.inicialesDeNombre = inicialesDeNombre;

function openChatModal(data) {
    cacheCantidadMensajes = -1;
    console.log("DATOS RECIBIDOS EN EL CHAT:", data);

    // 1. Extraer el ID del pedido con seguridad
    const idCalculado = data.id_pedido || data.id || (data.item ? data.item.match(/\d+/)?.[0] : null);
    window.idPedidoActual = idCalculado ? parseInt(idCalculado) : null;
    pedidoChatActual = window.idPedidoActual;

    const chatModal = document.getElementById("chat-modal");
    if (chatModal && window.idPedidoActual) {
        chatModal.setAttribute("data-id-pedido", window.idPedidoActual);
    }

    // Limpiar intervalos anteriores
    if (intervaloChatReal) clearInterval(intervaloChatReal);
    if (typeof intervaloChatActual !== 'undefined' && intervaloChatActual) clearInterval(intervaloChatActual);

    // 2. Configurar cabecera (Nombre y Avatar)
    const nombreUsuario = data.student || data.nombre_cliente || "Usuario";
    const nameEl = document.getElementById("chat-student-name");
    if (nameEl) nameEl.textContent = nombreUsuario;

    const avatarContainer = document.getElementById("chat-student-avatar");
    if (avatarContainer) {
        if (data.foto && data.foto.trim() !== '') {
            avatarContainer.innerHTML = `<img src="${data.foto}" alt="${nombreUsuario}" class="w-full h-full object-cover">`;
        } else {
            const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(inicialesDeNombre(nombreUsuario))}&length=2&background=2563eb&color=fff&bold=true`;
avatarContainer.innerHTML = `<img src="${avatarUrl}" alt="${nombreUsuario}" class="w-full h-full object-cover">`;
        }
    }

    const summaryEl = document.getElementById("chat-order-summary");
    if (summaryEl) {
        summaryEl.textContent = `${data.item || ''} · ${data.route || ''}`;
    }

    // 3. Mostrar el modal
    chatModal.classList.remove("hidden");
    chatModal.classList.add("flex");
    if (window.lucide) lucide.createIcons();

    // 4. Cargar mensajes desde la base de datos de inmediato y en bucle (tiempo real)
    if (pedidoChatActual) {
        cargarMensajes(pedidoChatActual);
        intervaloChatReal = setInterval(() => {
            cargarMensajes(pedidoChatActual);
        }, 1500);
    }
}
  document.getElementById("chat-close-btn").addEventListener("click", () => {
    chatModal.classList.add("hidden");
    chatModal.classList.remove("flex");
  });
 
  // ====== CERRAR SESIÓN ======
const logoutBtn = document.getElementById('logout-btn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        // Limpiamos ambos almacenamientos para cerrar sesión por completo
        localStorage.clear();
        sessionStorage.clear();
        
        if (typeof auth !== 'undefined' && auth.signOut) {
            try { await auth.signOut(); } catch(e) {}
        }

        window.location.reload();
    });
}

// ===== AVATAR DEL PERFIL: inicial del 1er nombre + 1er apellido =====
function obtenerIniciales(usuario) {
    const palabras = (t) => (t || '').trim().split(/\s+/).filter(Boolean);
    let nombres = palabras(usuario.nombres);
    let apellidos = palabras(usuario.apellidos);

    // Si no vienen separados, los deducimos de nombre_completo
    if (!nombres.length || !apellidos.length) {
        const p = palabras(usuario.nombre_completo);
        if (p.length >= 4)       { nombres = p.slice(0, 2); apellidos = p.slice(2); }
        else if (p.length >= 2)  { nombres = p.slice(0, 1); apellidos = p.slice(1); }
        else                     { nombres = p; apellidos = []; }
    }

    const a = (nombres[0] || '').charAt(0);
    const b = (apellidos[0] || '').charAt(0);
    return (a + b).toUpperCase() || 'U';
}

function actualizarAvatarPerfil() {
    const img = document.getElementById('profile-img-preview');
    if (!img) return;

    const userStr = sessionStorage.getItem('usuario') || localStorage.getItem('usuario');
    if (!userStr) return;

    let usuario;
    try { usuario = JSON.parse(userStr); } catch (e) { return; }

    const foto = (usuario.foto_perfil || '').trim();
    const tieneFoto = foto && foto !== 'null' && foto !== 'undefined';

    // Solo toca el avatar si hoy se ve uno generado (nunca pisa una foto real)
    if (img.src.includes('ui-avatars.com')) {
        img.src = tieneFoto
            ? foto
            : `https://ui-avatars.com/api/?name=${encodeURIComponent(obtenerIniciales(usuario))}&length=2&background=0f172a&color=fff&bold=true&size=200`;
    }
}
window.actualizarAvatarPerfil = actualizarAvatarPerfil;

function showTab(tabName) {
  const tabs = [
    'tab-inicio',
    'tab-pedidos',
    'tab-historial-alumno',
    'tab-runner',
    'tab-historial-runner',
    'tab-admin',
    'tab-perfil'
  ];

  tabs.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });

  const target = document.getElementById(`tab-${tabName}`);
  if (target) target.classList.remove('hidden');

  // Resaltar botón activo en la barra inferior
  document.querySelectorAll('.nav-btn-item').forEach((btn) => {
    const isMatch = btn.dataset.nav === tabName;
    btn.classList.toggle('active', isMatch);
    btn.classList.toggle('text-white', isMatch);
    btn.classList.toggle('text-white/75', !isMatch);
  });
        if (tabName === 'perfil') {
        if (typeof actualizarAvatarPerfil === 'function') actualizarAvatarPerfil();
        if (typeof cargarDatosPerfil === 'function') cargarDatosPerfil();
    }
  if (window.lucide) lucide.createIcons();
  moverBurbujaNav(); 
}

// ===== BURBUJA DESLIZANTE DE LA BARRA INFERIOR =====
function moverBurbujaNav() {
  ['nav-alumno-group', 'nav-runner-group'].forEach((id) => {
    const group = document.getElementById(id);
    if (!group || group.classList.contains('hidden')) return;

    const bubble = group.querySelector('.nav-bubble');
    const active = group.querySelector('.nav-btn-item.active');
    if (!bubble || !active) return;
    const tab = document.querySelector('[id^="tab-"]:not(.hidden)');
    if (tab) {
      let fondo = getComputedStyle(tab).backgroundColor;
      if (!fondo || fondo === 'rgba(0, 0, 0, 0)' || fondo === 'transparent') fondo = '#ffffff';
      group.style.setProperty('--nav-bg', fondo);
    }

    const x = active.offsetLeft + active.offsetWidth / 2 - bubble.offsetWidth / 2;
    bubble.style.transform = `translateX(${x}px)`;
    bubble.style.backgroundSize = `${group.offsetWidth}px 100%`;
    bubble.style.backgroundPosition = `${-x}px 0`;

    if (!bubble.dataset.ready) {
      void bubble.offsetWidth;          // fuerza el primer posicionamiento sin animar
      bubble.dataset.ready = '1';
    }
  });
}

// Al presionar un botón, ese pasa a ser el activo dentro de su barra
document.querySelectorAll('.nav-btn-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    btn.parentElement.querySelectorAll('.nav-btn-item').forEach((b) => {
      const esEste = b === btn;
      b.classList.toggle('active', esEste);
      b.classList.toggle('text-white', esEste);
      b.classList.toggle('text-white/75', !esEste);
    });
    moverBurbujaNav();
  });
});

window.addEventListener('resize', moverBurbujaNav);
window.addEventListener('load', moverBurbujaNav);

function actualizarBarraPorRol(rol) {
  const curveSvg = document.getElementById('nav-curve-svg');
  const navAlumno = document.getElementById('nav-alumno-group');
  const navRunner = document.getElementById('nav-runner-group');
  const switcherBar = document.getElementById('role-switcher-bar');
  const btnAlumno = document.getElementById('role-btn-alumno');
  const btnRunner = document.getElementById('role-btn-runner');

  if (rol === 'runner') {
    curveSvg?.classList.add('hidden');
    navAlumno?.classList.add('hidden');
    navRunner?.classList.remove('hidden');
    if (switcherBar) {
      switcherBar.classList.remove('bg-blue-600');
      switcherBar.classList.add('bg-emerald-600');
    }
    if (btnRunner && btnAlumno) {
      btnRunner.className = 'py-1.5 px-4 rounded-full text-xs font-bold transition-all bg-white !text-emerald-700 shadow-sm';
      btnAlumno.className = 'py-1.5 px-4 rounded-full text-xs font-bold transition-all text-white hover:bg-white/10';
    }
    showTab('runner');
  } else {
    curveSvg?.classList.remove('hidden');
    navAlumno?.classList.remove('hidden');
    navRunner?.classList.add('hidden');
    if (switcherBar) {
      switcherBar.classList.remove('bg-emerald-600');
      switcherBar.classList.add('bg-blue-600');
    }
    if (btnAlumno && btnRunner) {
      btnAlumno.className = 'py-1.5 px-4 rounded-full text-xs font-bold transition-all bg-white !text-blue-700 shadow-sm';
      btnRunner.className = 'py-1.5 px-4 rounded-full text-xs font-bold transition-all text-white hover:bg-white/10';
    }
    showTab('inicio');
  }
}



// ===================== SELECTOR DE ROL: ALUMNO / RUNNER =====================
  var activeRole = "alumno";
  const roleBtnAlumno = document.getElementById("role-btn-alumno");
  const roleBtnRunner = document.getElementById("role-btn-runner");

  function setActiveRole(role) {
    activeRole = role;
    actualizarBarraPorRol(role);

    if (role === "alumno") {
      if (typeof cargarMisPedidos === "function") cargarMisPedidos();
    } else if (role === "runner") {
      if (typeof cargarEntregasActivas === "function") cargarEntregasActivas();
      if (typeof cargarPedidosPendientes === "function") cargarPedidosPendientes();
    }
  }

  // Exponemos funciones clave al objeto window para que auth.js pueda usarlas
  window.setActiveRole = setActiveRole;
  window.showTab = showTab;

  if (roleBtnAlumno) roleBtnAlumno.addEventListener("click", () => setActiveRole("alumno"));
  if (roleBtnRunner) roleBtnRunner.addEventListener("click", () => setActiveRole("runner"));

  setActiveRole("alumno");

  const btnPublicar = document.getElementById("cart-publish-btn");

if (btnPublicar) {
    btnPublicar.addEventListener("click", async () => {
        // Capturar los valores de los inputs del HTML
        const ubicacion = document.getElementById("cart-location-input").value.trim();
        const tarifa = document.getElementById("cart-fee-input").value.trim();
        const metodoPago = document.getElementById("cart-payment-input").value;

        if (!ubicacion || !tarifa) {
            Swal.fire({
                title: 'Campos incompletos',
                text: 'Por favor, ingresa la ubicación de entrega y la tarifa para tu Runner.',
                icon: 'warning',
                confirmButtonColor: '#2563eb',
                customClass: {
                    popup: 'rounded-3xl'
                }
            });
            return;
        }

        // Cambiar el estado del botón mientras carga
        const textoOriginal = btnPublicar.innerText;
        btnPublicar.innerText = "Publicando...";
        btnPublicar.disabled = true;

        try {
            // Buscamos si el alumno agregó un "Otro" en su carrito
            const favorPersonalizado = cart.find(item => item.id === "favor_personalizado");
            
            const textoFavor = favorPersonalizado ? favorPersonalizado.name : null;
            const precioFavor = favorPersonalizado ? favorPersonalizado.price : null;

            const respuesta = await fetch('/api/pedidos', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    id_cliente: sessionStorage.getItem('userId'),
                    ubicacion_entrega: ubicacion,
                    tarifa_entrega: parseFloat(tarifa),
                    metodo_pago: metodoPago,
                    descripcion_pedido: textoFavor,
                    costo_aproximado: precioFavor,
                    carrito: cart.map(item => ({
                        id_producto: item.id,
                        cantidad: item.qty,
                        precio_unitario: item.price,
                        subtotal: item.price * item.qty
                    }))
                })
            });

            const datos = await respuesta.json(); // <-- Variable 'datos'

            if (respuesta.ok) {
                // Éxito: Mostrar alerta elegante con SweetAlert2
                Swal.fire({
                    title: '¡Pedido publicado!',
                    text: datos.mensaje || 'Esperando a que un Runner acepte tu entrega...', // <-- Corregido a datos.mensaje
                    icon: 'success',
                    confirmButtonColor: '#2563eb',
                    confirmButtonText: 'Entendido',
                    customClass: {
                        popup: 'rounded-3xl'
                    }
                });

                // 🟢 CÓDIGO CORREGIDO:
if (typeof cargarMisPedidos === 'function') cargarMisPedidos();

// Refrescar el catálogo y el stock en tiempo real
if (typeof cargarCatalogo === 'function') await cargarCatalogo();

                document.getElementById('cart-modal').classList.add('hidden');
                
                // Limpiar campos
                document.getElementById("cart-location-input").value = "";
                document.getElementById("cart-fee-input").value = "";

                // El pedido ya fue publicado: carrito en cero
cart = [];
if (typeof updateCartUI === 'function') updateCartUI();

// Mostrar al instante el aviso "Buscando Runner" (después lo mantiene el vigilante)
const cajaBuscando = document.getElementById('searching-box');
if (cajaBuscando) {
    cajaBuscando.classList.remove('hidden');
    cajaBuscando.classList.add('flex');
}
                
            } else {
                Swal.fire({
                    title: 'Error al publicar',
                    text: datos.error || 'No se pudo procesar la solicitud.',
                    icon: 'error',
                    confirmButtonColor: '#2563eb',
                    customClass: {
                        popup: 'rounded-3xl'
                    }
                });
            }
        } catch (error) {
            console.error("Error al conectar con el servidor:", error);
            Swal.fire({
                title: 'Error de conexión',
                text: 'Ocurrió un error al intentar publicar el pedido. Verifica que tu backend esté encendido.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                customClass: {
                    popup: 'rounded-3xl'
                }
            });
        } finally {
            // Restaurar el botón a la normalidad
            btnPublicar.innerText = textoOriginal;
            btnPublicar.disabled = false;
        }
    });
}

function actualizarEstiloConmutador(tabActual) {
    const switcherContainer = document.querySelector("#role-switcher-bar > div");
    const btnAlumno = document.getElementById("role-btn-alumno");
    const btnRunner = document.getElementById("role-btn-runner");
    if (!switcherContainer || !btnAlumno || !btnRunner) return;

    const sobreHeroDegradado = (tabActual === "inicio" || tabActual === "runner");

    if (sobreHeroDegradado) {
        // Modo cristal sobre degradado (Inicio / Runner)
        switcherContainer.className = "bg-white/20 backdrop-blur-md p-1 rounded-full grid grid-cols-2 gap-1 w-64 border border-white/25 shadow-sm transition-all";
        
        btnAlumno.className = activeRole === "alumno"
            ? "py-1.5 px-4 rounded-full text-xs font-bold transition-all bg-white text-blue-700 shadow-sm"
            : "py-1.5 px-4 rounded-full text-xs font-bold transition-all text-white/90 hover:bg-white/10";

        btnRunner.className = activeRole === "runner"
            ? "py-1.5 px-4 rounded-full text-xs font-bold transition-all bg-white text-emerald-700 shadow-sm"
            : "py-1.5 px-4 rounded-full text-xs font-bold transition-all text-white/90 hover:bg-white/10";
    } else {
        // Modo fondo claro para otras pestañas (Pedidos, Historial, Perfil)
        switcherContainer.className = "bg-slate-100 p-1 rounded-full grid grid-cols-2 gap-1 w-64 border border-slate-200/80 transition-all";

        btnAlumno.className = activeRole === "alumno"
            ? "py-1.5 px-4 rounded-full text-xs font-bold transition-all bg-blue-600 text-white shadow-sm"
            : "py-1.5 px-4 rounded-full text-xs font-bold transition-all text-slate-600";

        btnRunner.className = activeRole === "runner"
            ? "py-1.5 px-4 rounded-full text-xs font-bold transition-all bg-emerald-600 text-white shadow-sm"
            : "py-1.5 px-4 rounded-full text-xs font-bold transition-all text-slate-600";
    }
}

// --- CARGAR PEDIDOS DISPONIBLES PARA EL RUNNER ---
async function cargarPedidosDisponibles() {
    const contenedor = document.getElementById('runner-disponibles');
    if (!contenedor) return;

    try {
        // Consultamos la ruta GET que creaste en tu backend
        const respuesta = await fetch('/api/pedidos');
        const todos = await respuesta.json();
        if (!respuesta.ok || !Array.isArray(todos)) return;
        const miId = JSON.parse(sessionStorage.getItem('usuario') || '{}').id_usuario;
        const pedidos = Array.isArray(todos)
    ? todos.filter(p => String(p.id_cliente) !== String(miId))
    : todos;

        // Limpiamos el contenedor (quitamos las tarjetas estáticas de prueba)
        contenedor.innerHTML = '';

        if (pedidos.length === 0) {
            contenedor.innerHTML = '<p class="text-[12.5px] text-slate-400 text-center py-8">No hay pedidos disponibles en este momento.</p>';
            return;
        }

        // Recorremos los pedidos de la base de datos y creamos una tarjeta para cada uno
        pedidos.forEach(pedido => {
            // Formateamos la tarifa para que siempre tenga 2 decimales
            const tarifaFormateada = parseFloat(pedido.tarifa_entrega).toFixed(2);

           // --- NUEVO: Construir la lista de productos y favores ---
        let detallesHTML = '';

        // 1. Mostrar favor personalizado si existe en la base de datos
        if (pedido.descripcion_pedido) {
            const costoAprox = pedido.costo_aproximado ? parseFloat(pedido.costo_aproximado).toFixed(2) : '0.00';
            detallesHTML += `
                <div class="flex justify-between items-start text-[12px] text-slate-700 mb-1.5">
                    <span class="pr-2">🛒 1x ${pedido.descripcion_pedido}</span>
                    <span class="font-mono-stat font-semibold">S/ ${costoAprox}</span>
                </div>
            `;
        }

        // 2. Mostrar productos del catálogo (si el backend los envía en un arreglo 'productos')
        if (pedido.productos && pedido.productos.length > 0) {
            pedido.productos.forEach(prod => {
                // Si el backend envía subtotal o precio unitario
                const precioTotal = parseFloat(prod.subtotal || (prod.precio_unitario * prod.cantidad)).toFixed(2);
                detallesHTML += `
                    <div class="flex justify-between items-start text-[12px] text-slate-700 mb-1.5">
                        <span class="pr-2">📦 ${prod.cantidad}x ${prod.nombre_producto || 'Producto'}</span>
                        <span class="font-mono-stat font-semibold">S/ ${precioTotal}</span>
                    </div>
                `;
            });
        }
        
        // Mensaje por defecto si la base de datos no mandó detalles
        if (detallesHTML === '') {
             detallesHTML = '<div class="text-[11.5px] text-slate-400 italic">No hay detalles de compra especificados.</div>';
        }
        // --------------------------------------------------------

                const tarjeta = `
    <div class="runner-order-card relative overflow-hidden rounded-2xl border border-amber-200 bg-white p-4 pt-5 mb-3 shadow-sm"
         data-student="..."
         ...
         data-price="${tarifaFormateada}">
                <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 to-orange-400"></div>
                <div class="flex items-center justify-between mb-3">
                    <span class="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                        <i data-lucide="package" class="w-3.5 h-3.5 text-amber-600"></i> Pedido #${pedido.id_pedido}
                    </span>
                    <span class="card-time text-[11px] font-mono-stat text-slate-400">${pedido.metodo_pago}</span>
                </div>

                <!-- CONTENEDOR DE PRODUCTOS A COMPRAR (LO NUEVO) -->
                <div class="mb-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2">A comprar:</p>
                    ${detallesHTML}
                </div>

                <div class="rounded-xl bg-blue-600 px-3 py-2.5 flex items-start gap-2">
                    <span class="text-[14px] leading-none shrink-0 mt-0.5">📍</span>
                    <div class="min-w-0">
                        <p class="text-[9px] font-semibold text-blue-200 uppercase tracking-wide leading-none">Entregar en</p>
                        <p class="text-[13px] font-bold text-white leading-tight mt-1">${pedido.ubicacion_entrega}</p>
                    </div>
                </div>

                <div class="flex items-center justify-between mt-3 gap-2">
                    <div>
                         <p class="text-[9px] font-bold text-slate-400 uppercase tracking-wide">Tarifa Runner</p>
                         <span class="font-mono-stat text-[15px] font-bold text-blue-600">S/ ${tarifaFormateada}</span>
                    </div>
                    <button onclick="aceptarPedido(${pedido.id_pedido})" class="text-[12.5px] font-bold px-4 py-2.5 rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm">
                        Aceptar pedido
                    </button>
                </div>
            </div>
        `;
            contenedor.innerHTML += tarjeta;
        });

        // Actualizamos los íconos de Lucide en las nuevas tarjetas
        if (window.lucide) {
            lucide.createIcons();
        }

    } catch (error) {
        console.error("Error al cargar los pedidos:", error);
        contenedor.innerHTML = '<p class="text-[12.5px] text-red-500 text-center py-8">Error al conectar con el servidor.</p>';
    }
}

if (sessionStorage.getItem('token') || localStorage.getItem('token')) {
    cargarPedidosDisponibles();
}

// --- ACEPTAR UN PEDIDO (FUNCIÓN PARA EL RUNNER) ---
async function aceptarPedido(id_pedido) {
    // 1. Confirmación interactiva con SweetAlert2
    const confirmacion = await Swal.fire({
        title: '¿Aceptar pedido?',
        text: `¿Estás seguro de que quieres aceptar el pedido #${id_pedido}?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#f59e0b',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Sí, aceptar',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) {
        return;
    }

    try {
        // 2. Extraemos la información real de la memoria del navegador
        const userStr = sessionStorage.getItem('usuario');
        if (!userStr) {
            Swal.fire({
                title: 'Sesión expirada',
                text: 'No se encontró la sesión del usuario. Vuelve a iniciar sesión.',
                icon: 'warning',
                confirmButtonColor: '#2563eb'
            });
            return;
        }
        const userData = JSON.parse(userStr);

        // 3. Petición PUT al servidor
        const respuesta = await fetch(`/api/pedidos/${id_pedido}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify({
                id_runner: userData.id_usuario,
                estado: 'En Camino'
            })
        });

        const datos = await respuesta.json();

        if (respuesta.ok) {
            Swal.fire({
                title: '¡Pedido asignado!',
                text: 'Has aceptado el pedido con éxito.',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });

            // Refrescamos las vistas del Runner
            if (typeof cargarPedidosDisponibles === 'function') cargarPedidosDisponibles();
            if (typeof cargarEntregasActivas === 'function') cargarEntregasActivas();
            if (typeof cambiarVistaRunner === 'function') cambiarVistaRunner('activos');

        } else {
            Swal.fire({
                title: 'Error al aceptar',
                text: datos.error || 'No se pudo aceptar el pedido.',
                icon: 'error',
                confirmButtonColor: '#2563eb'
            });
        }
    } catch (error) {
        console.error("Error al conectar con el servidor:", error);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un error al intentar conectar con el servidor.',
            icon: 'error',
            confirmButtonColor: '#2563eb'
        });
    }
}

// Hacemos que la función esté disponible globalmente para que el HTML pueda usarla en el 'onclick'
window.aceptarPedido = aceptarPedido;

// --- CARGAR "MIS PEDIDOS" (FUNCIÓN PARA EL ALUMNO) ---
async function cargarMisPedidos() {
    const contenedorActivos = document.getElementById('pedidos-activos');
    if (!contenedorActivos) return;

    try {
        // 1. Extraemos tu información real de la memoria
        const userStr = sessionStorage.getItem('usuario');
        if (!userStr) return;
        const userData = JSON.parse(userStr);

        // 2. Consultamos usando tu ID real
        const respuesta = await fetch(`/api/pedidos/cliente/${userData.id_usuario}`);
        const misPedidos = await respuesta.json();

        // Filtramos para mostrar solo los que están "Pendiente" o "En Camino"
        const pedidosActivos = misPedidos.filter(p => p.estado === 'Pendiente' || p.estado === 'En Camino');

        // === ACTUALIZAR EL CONTADOR EN LA CABECERA DE PEDIDOS ACTIVOS ===
        const badgeActivos = document.getElementById('badge-activos-count');
        if (badgeActivos) {
            badgeActivos.textContent = `${pedidosActivos.length} activo${pedidosActivos.length === 1 ? '' : 's'}`;
        }
        // ================================================

        if (pedidosActivos.length === 0) {
            contenedorActivos.innerHTML = '<p id="pedidos-empty-text" class="text-[12.5px] text-slate-400 text-center py-8">No tienes pedidos activos.<br />Publica uno desde Inicio.</p>';
            return;
        }

        // Limpiamos el contenedor
        contenedorActivos.innerHTML = '';

        window.mostrarAvisoNoSePuedeCancelar = function() {
    Swal.fire({
        title: 'Pedido en camino',
        text: 'Tu pedido ya fue aceptado por un Runner. No puedes cancelarlo de forma automática. Coordina con tu Runner desde el chat.',
        icon: 'warning',
        confirmButtonColor: '#2563eb',
        confirmButtonText: 'Entendido'
    });
};

pedidosActivos.forEach(pedido => {
    const tieneRunner = !!(pedido.nombre_runner && pedido.nombre_runner !== 'null');
    const esEnCamino = pedido.estado === 'En Camino';
    const nombreRunner = tieneRunner ? pedido.nombre_runner : 'Buscando Runner...';
    const runnerSafe = nombreRunner.replace(/'/g, "\\'");
    const lugarSafe = (pedido.ubicacion_entrega || '').replace(/'/g, "\\'");
    const foto = (pedido.runner_foto || '').trim();
    const iniciales = inicialesDeNombre(nombreRunner);
        // Colores por estado: Pendiente = ámbar, En camino = azul
    const t = esEnCamino
        ? { borde: 'border-blue-200', franja: 'from-blue-600 to-cyan-400', pin: 'text-blue-600' }
        : { borde: 'border-amber-200', franja: 'from-amber-400 to-orange-400', pin: 'text-amber-600' };

        const pill = esEnCamino
        ? `<span class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full">
               <i class="ti ti-walk w-3 h-3"></i> En camino
           </span>`
        : `<span class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
               <span class="relative flex w-2 h-2">
                   <span class="animate-ping absolute inline-flex w-full h-full rounded-full bg-amber-400 opacity-75"></span>
                   <span class="relative inline-flex w-2 h-2 rounded-full bg-amber-500"></span>
               </span> Pendiente
           </span>`;

    // Fila del Runner (o "buscando" si aún no hay)
    const filaRunner = tieneRunner
        ? `<div class="flex items-center gap-3 mt-4">
               <div class="w-11 h-11 rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 text-white font-display font-bold text-[14px] flex items-center justify-center overflow-hidden shrink-0">
                   ${foto ? `<img src="${foto}" alt="" class="w-full h-full object-cover">` : iniciales}
               </div>
               <div class="min-w-0">
                   <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tu Runner</p>
                   <p class="text-[14px] font-bold text-slate-900 leading-tight">${nombreRunner}</p>
               </div>
           </div>`
        : `<div class="flex items-center gap-3 mt-4">
               <div class="w-11 h-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                   <i data-lucide="search" class="w-5 h-5"></i>
               </div>
               <div class="min-w-0">
                   <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tu Runner</p>
                   <p class="text-[13.5px] font-bold text-slate-500 leading-tight">Buscando Runner…</p>
               </div>
           </div>`;

    // Botón de chat: azul degradado, sin brillo
    const botonChat = esEnCamino
        ? `<button onclick="openChatModal({ id_pedido: ${pedido.id_pedido}, student: '${runnerSafe}', foto: '${foto}', route: '${lugarSafe}', item: 'Pedido #${pedido.id_pedido}' })"
                   class="w-full mt-4 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white text-[13px] font-bold flex items-center justify-center gap-2 shadow-md shadow-blue-500/30 active:scale-[0.98] transition">
               <i data-lucide="message-circle" class="w-4 h-4"></i> Chatear con tu Runner
           </button>`
        : `<div class="w-full mt-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-[12.5px] font-semibold flex items-center justify-center gap-2 cursor-not-allowed">
       <i data-lucide="lock" class="w-3.5 h-3.5"></i> Chat disponible al aceptar
   </div>`;

    // Cancelar: enlace rojo centrado
    const botonCancelar = pedido.estado === 'Pendiente'
        ? `<button onclick="cancelarPedidoAlumno(${pedido.id_pedido})" class="block mx-auto mt-3 text-[13px] font-semibold text-red-500 hover:text-red-600 transition-colors">Cancelar pedido</button>`
        : `<button onclick="mostrarAvisoNoSePuedeCancelar()" class="block mx-auto mt-3 text-[13px] font-semibold text-red-400 hover:text-red-500 transition-colors">Cancelar pedido</button>`;

    const tarjeta = `
    <div class="relative overflow-hidden rounded-2xl bg-white border ${t.borde} shadow-md p-4 pt-5 mb-3">
    <!-- Línea de acento arriba -->
    <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${t.franja}"></div>

    <div class="flex items-center justify-between">
        ${pill}
        <span class="text-[11px] font-mono-stat text-slate-400">#${pedido.id_pedido}</span>
    </div>

    ${filaRunner}

    <!-- Destino -->
    <div class="flex items-center gap-2.5 mt-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
        <i data-lucide="map-pin" class="w-4 h-4 ${t.pin} shrink-0"></i>
        <div class="min-w-0">
            <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Entregar en</p>
            <p class="text-[13px] font-semibold text-slate-900 leading-tight break-words">${pedido.ubicacion_entrega}</p>
        </div>
    </div>

    ${botonChat}
    ${botonCancelar}
</div>`;
    contenedorActivos.innerHTML += tarjeta;
});

        if (window.lucide) {
            lucide.createIcons();
        }

    } catch (error) {
        console.error("Error al cargar mis pedidos:", error);
        contenedorActivos.innerHTML = '<p class="text-[12.5px] text-red-500 text-center py-8">Error de conexión.</p>';
    }
}

if (sessionStorage.getItem('token') || localStorage.getItem('token')) {
    cargarMisPedidos();
}

function actualizarBadgeRunnerActivos(n) {
    const b = document.getElementById('badge-runner-activos');
    if (!b) return;
    b.textContent = n;
    b.classList.toggle('hidden', n === 0);
}


async function cargarEntregasActivas() {
    const contenedor = document.getElementById('runner-entregas');
    if (!contenedor) return;

    // Evita que un texto de la base de datos rompa o inyecte HTML
    const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    try {
        const userStr = sessionStorage.getItem('usuario');
        if (!userStr) return;
        const userData = JSON.parse(userStr);

        const respuesta = await fetch(`/api/pedidos/runner/${userData.id_usuario}`);
        const entregas = await respuesta.json();

        if (!Array.isArray(entregas) || entregas.length === 0) {
    actualizarBadgeRunnerActivos(0);
    contenedor.innerHTML = '<p class="text-[12.5px] text-slate-400 text-center py-8">No tienes entregas en curso.<br />Acepta un pedido desde "Disponibles".</p>';
    return;
}
actualizarBadgeRunnerActivos(entregas.length);

        const tarjetas = entregas.map((pedido) => {
            const nombre = pedido.nombre_cliente || pedido.alumno_nombre || 'Cliente';
            const destino = pedido.ubicacion_entrega || 'Ubicación no especificada';
            const foto = pedido.alumno_foto || pedido.foto_perfil || '';
            const iniciales = nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'C';
            const id = Number(pedido.id_pedido);
            const tarifa = (parseFloat(pedido.tarifa_entrega) || 0).toFixed(2);
            const esExterno = pedido.externo === true;

            const avatar = foto
                ? `<img src="${esc(foto)}" alt="" class="w-11 h-11 rounded-full object-cover border-2 border-white shadow-sm shrink-0">`
                : `<div class="w-11 h-11 rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 text-white font-display font-bold text-sm flex items-center justify-center shadow-sm shrink-0">${esc(iniciales)}</div>`;

            // ===== Paso 1 (solo pedidos externos): recoger en la tienda =====
            let pasoTienda = '';
            let avisoPago = '';
            if (esExterno) {
                const nombreTienda = pedido.tienda || 'Local externo';
                const rutaUrl = (pedido.tienda_lat && pedido.tienda_lng)
                    ? `https://www.google.com/maps/dir/?api=1&destination=${pedido.tienda_lat},${pedido.tienda_lng}&travelmode=walking`
                    : (pedido.tienda_direccion
                        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${nombreTienda} ${pedido.tienda_direccion}`)}`
                        : '');

                pasoTienda = `
                    <div class="flex gap-3">
                        <div class="flex flex-col items-center">
                            <span class="w-8 h-8 rounded-full bg-cyan-100 text-cyan-700 flex items-center justify-center shrink-0">
                                <i data-lucide="store" class="w-4 h-4"></i>
                            </span>
                            <span class="flex-1 w-0.5 my-1 rounded-full bg-gradient-to-b from-cyan-300 to-blue-400"></span>
                        </div>
                        <div class="flex-1 min-w-0 pb-4">
                            <p class="text-[10px] font-bold uppercase tracking-wider text-cyan-700">1 · Recoger fuera del campus</p>
                            <p class="text-[14px] font-bold text-slate-900 leading-tight mt-0.5">${esc(nombreTienda)}</p>
                            ${pedido.tienda_direccion ? `<p class="text-[11.5px] text-slate-500 leading-snug mt-1">${esc(pedido.tienda_direccion)}</p>` : ''}
                            ${pedido.tienda_horario ? `
                            <p class="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full mt-1.5">
                                <i data-lucide="clock" class="w-3 h-3"></i> ${esc(pedido.tienda_horario)}
                            </p>` : ''}
                            ${rutaUrl ? `
                            <a href="${rutaUrl}" target="_blank" rel="noopener"
                               class="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-cyan-300 bg-cyan-50 text-blue-700 text-[12px] font-bold px-3.5 py-1.5 hover:bg-cyan-100 active:scale-95 transition">
                                <i data-lucide="navigation" class="w-3.5 h-3.5"></i> Cómo llegar
                            </a>` : ''}
                        </div>
                    </div>`;

                avisoPago = `
                    <div class="mt-3 flex items-start gap-2 rounded-xl bg-blue-50 border border-blue-100 px-3 py-2.5">
                        <i data-lucide="shield-alert" class="w-4 h-4 text-blue-600 shrink-0 mt-0.5"></i>
                        <p class="text-[11.5px] text-blue-900 leading-snug">
                            <span class="font-bold">Pago adelantado:</span> No compres hasta que el alumno te pague y te envíe el comprobante por el chat.
                        </p>
                    </div>`;
            }

            // ===== Paso final: llevar al aula =====
            const pasoDestino = `
                <div class="flex gap-3">
                    <span class="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 text-white flex items-center justify-center shrink-0 shadow-sm shadow-blue-500/30">
                        <i data-lucide="map-pin" class="w-4 h-4"></i>
                    </span>
                    <div class="flex-1 min-w-0">
                        <p class="text-[10px] font-bold uppercase tracking-wider text-blue-700">${esExterno ? '2 · Llevar a' : 'Llevar a'}</p>
                        <p class="text-[14px] font-bold text-slate-900 leading-tight mt-0.5">${esc(destino)}</p>
                    </div>
                </div>`;

            return `
            <div class="runner-order-card relative overflow-hidden rounded-2xl border border-blue-200 bg-white shadow-md shadow-blue-100/70 mb-3"
                 data-student="${esc(nombre)}" data-foto="${esc(foto)}" data-item="Pedido #${id}" data-route="${esc(destino)}">
                <div class="h-1.5 bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-400"></div>

                <div class="p-4">
                    <!-- Estado + número -->
                    <div class="flex items-center justify-between">
                        <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full">
                            <span class="relative flex w-2 h-2">
                                <span class="animate-ping absolute inline-flex w-full h-full rounded-full bg-cyan-400 opacity-75"></span>
                                <span class="relative inline-flex w-2 h-2 rounded-full bg-cyan-500"></span>
                            </span>
                            En camino
                        </span>
                        <span class="font-mono-stat text-[11px] text-slate-400">#${id}</span>
                    </div>

                    <!-- Cliente + ganancia -->
                    <div class="flex items-center gap-3 mt-3.5">
                        ${avatar}
                        <div class="min-w-0 flex-1">
                            <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cliente</p>
                            <p class="text-[14px] font-bold text-slate-900 truncate">${esc(nombre)}</p>
                        </div>
                        <div class="text-right shrink-0">
                            <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ganas</p>
                            <p class="font-mono-stat text-[15px] font-bold text-blue-600">S/ ${tarifa}</p>
                        </div>
                    </div>

                    <!-- Recorrido -->
                    <div class="mt-4 rounded-2xl bg-slate-50/80 border border-slate-100 p-3.5">
                        ${pasoTienda}
                        ${pasoDestino}
                    </div>

                    ${avisoPago}

                    <!-- Acciones -->
                    <div class="grid grid-cols-[auto_1fr] gap-2 mt-4">
                        <button type="button" onclick="openChatModal({ id_pedido: ${id}, ...this.closest('.runner-order-card').dataset })"
                            class="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-blue-200 bg-white text-blue-700 text-[12.5px] font-semibold hover:bg-blue-50 active:scale-95 transition">
                            <i data-lucide="message-square" class="w-4 h-4"></i> Chat
                        </button>
                        <button type="button" onclick="marcarEntregado(${id})"
                            class="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-[12.5px] font-bold whitespace-nowrap shadow-md shadow-blue-500/25 hover:brightness-105 active:scale-95 transition">
                            <i data-lucide="check-circle-2" class="w-4 h-4"></i> Marcar entregado
                        </button>
                    </div>

                    <button type="button" onclick="anularPedido(${id})"
                        class="w-full mt-2 py-1.5 text-[12px] font-semibold text-red-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition">
                        Cancelar entrega
                    </button>
                </div>
            </div>`;
        }).join('');

        contenedor.innerHTML = `
            <div class="pt-3 pb-1 space-y-3">
                <div class="flex items-center justify-between px-1">
                    <p class="font-display text-[15px] font-bold text-slate-900">Entrega en curso</p>
                    <span class="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                        ${entregas.length} ${entregas.length === 1 ? 'activa' : 'activas'}
                    </span>
                </div>
                ${tarjetas}
            </div>`;

        if (window.lucide) lucide.createIcons();

    } catch (error) {
        console.error("Error al cargar entregas:", error);
    }
}

// --- MARCAR UN PEDIDO COMO ENTREGADO ---
async function marcarEntregado(id_pedido) {
    // 1. Confirmación interactiva con SweetAlert2
    const confirmacion = await Swal.fire({
        title: '¿Confirmar entrega?',
        text: `¿Confirmas que ya entregaste el pedido #${id_pedido} al cliente?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Sí, entregado',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    try {
        // 2. Extraemos la información real de la memoria
        const userStr = sessionStorage.getItem('usuario');
        if (!userStr) {
            Swal.fire({
                title: 'Sesión expirada',
                text: 'No se encontró la sesión del usuario.',
                icon: 'warning',
                confirmButtonColor: '#2563eb'
            });
            return;
        }
        const userData = JSON.parse(userStr);

        // 3. Petición PUT para actualizar el estado
        const respuesta = await fetch(`/api/pedidos/${id_pedido}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id_runner: userData.id_usuario, // Tu ID real dinámico
                estado: 'Entregado'
            })
        });

        if (respuesta.ok) {
            Swal.fire({
                title: '¡Excelente trabajo!',
                text: 'Entrega finalizada con éxito.',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            
            // Recargamos las vistas para que desaparezca de "En curso"
           if (typeof cargarEntregasActivas === 'function') cargarEntregasActivas();
            if (typeof cargarMisPedidos === 'function') cargarMisPedidos(); // Actualiza la vista del alumno si está abierta
            if (typeof cargarHistorialRunner === 'function') cargarHistorialRunner();
            
        } else {
            Swal.fire({
                title: 'Error',
                text: 'No se pudo actualizar el estado del pedido.',
                icon: 'error',
                confirmButtonColor: '#2563eb'
            });
        }
    } catch (error) {
        console.error("Error:", error);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un problema al intentar conectar con el servidor.',
            icon: 'error',
            confirmButtonColor: '#2563eb'
        });
    }
}

// Hacemos global la función del botón
window.marcarEntregado = marcarEntregado;

// Ejecutar al cargar la página
cargarEntregasActivas();

// ================= LÓGICA DEL CHAT =================
let pedidoChatActual = null; 


// 1. Abrir la ventana de chat
// 1. Abrir la ventana de chat / detalles
let intervaloChatReal = null;          // NUEVO: Para el temporizador de tiempo real
let cantidadMensajesAnterior = -1;     // NUEVO: Truco para evitar que la pantalla parpadee

// 1. Abrir la ventana de chat
async function abrirChat(id_pedido, nombreUsuario, ubicacionEntrega) {
    pedidoChatActual = id_pedido;
    cantidadMensajesAnterior = -1; // Reiniciamos el contador al abrir un chat nuevo
    
    const modalChat = document.getElementById('chat-modal');

    if (modalChat) {
        const nombreSeguro = (nombreUsuario && nombreUsuario !== 'null' && nombreUsuario !== 'undefined') 
            ? nombreUsuario 
            : "Buscando Runner...";

        const nombreEl = document.getElementById('chat-student-name');
        if (nombreEl) nombreEl.textContent = nombreSeguro;

        const avatarEl = document.getElementById('chat-student-avatar');
        if (avatarEl) {
            if (nombreSeguro === "Buscando Runner...") {
                avatarEl.textContent = "⏳";
            } else {
                const iniciales = inicialesDeNombre(nombreSeguro);
                avatarEl.textContent = iniciales;
            }
        }

        const resumenEl = document.getElementById('chat-order-summary');
        if (resumenEl) {
            resumenEl.textContent = `Entregar en: ${ubicacionEntrega || "Ubicación pendiente"}`;
        }

        modalChat.classList.remove('hidden');
        
        // Carga inicial inmediata
        await cargarMensajes(id_pedido);

        // === MAGIA DEL TIEMPO REAL: Preguntar a la BD cada 1.5 segundos ===
        if (intervaloChatReal) clearInterval(intervaloChatReal);
        intervaloChatReal = setInterval(() => {
            cargarMensajes(id_pedido);
        }, 1500);

    } else {
        console.error("No se encontró el contenedor del chat en el HTML.");
    }
}

// 2. Cerrar el chat
function cerrarChat() {
    document.getElementById('chat-modal').classList.add('hidden');
    pedidoChatActual = null;
    
    // === APAGAR EL TIEMPO REAL AL CERRAR LA VENTANA ===
    if (intervaloChatReal) clearInterval(intervaloChatReal);
}

// 3. Cargar el historial de mensajes de la base de datos (OPTIMIZADO CON CACHÉ DE CANTIDAD Y CARGA ASÍNCRONA)
let cacheCantidadMensajes = -1;

async function cargarMensajes(id_pedido) {
    const contenedor = document.getElementById('chat-messages');
    if (!contenedor) return;

    try {
        const userStr = sessionStorage.getItem('usuario');
        if (!userStr) return;
        const miIdUsuarioReal = JSON.parse(userStr).id_usuario;
        
        const token = sessionStorage.getItem('token'); 
        
        const respuesta = await fetch(`/api/chat/${id_pedido}`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` },
            cache: 'no-store'
        });

        if (!respuesta.ok) return;

        const mensajes = await respuesta.json();

        // Evitar parpadeos o renderizados pesados si no hay mensajes nuevos
        if (Array.isArray(mensajes) && mensajes.length === cacheCantidadMensajes) {
            return;
        }

        cacheCantidadMensajes = mensajes.length;
        contenedor.innerHTML = ''; 

        if (!Array.isArray(mensajes) || mensajes.length === 0) {
            contenedor.innerHTML = '<p class="text-center text-slate-400 text-[12px] py-4">No hay mensajes aún. ¡Escribe para coordinar!</p>';
            return;
        }

                let html = '';
        mensajes.forEach(msg => {
            const soyYo = msg.id_remitente === miIdUsuarioReal;
            const alineacion = soyYo ? 'flex justify-end' : 'flex justify-start';
            const estiloBurbuja = soyYo 
                ? 'max-w-[75%] bg-blue-600 text-white text-[12.5px] leading-snug px-3.5 py-2 rounded-2xl rounded-br-sm' 
                : 'max-w-[75%] bg-white border border-slate-100 text-slate-700 text-[12.5px] leading-snug px-3.5 py-2 rounded-2xl rounded-bl-sm';

            let contenidoMensaje = msg.mensaje || "";
            if (contenidoMensaje.startsWith('[IMG]')) {
                const base64Data = contenidoMensaje.replace('[IMG]', '');
                // Solo se pinta si de verdad es una imagen en base64 (evita código raro dentro del chat)
                if (/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(base64Data)) {
                    contenidoMensaje = `<img src="${base64Data}" loading="lazy" decoding="async" class="chat-img cursor-zoom-in rounded-xl max-w-full max-h-60 object-cover" alt="Evidencia">`;
                } else {
                    contenidoMensaje = '<span class="italic opacity-70">[Imagen no válida]</span>';
                }
            }

            html += `
                <div class="${alineacion} mb-2.5">
                    <div class="${estiloBurbuja}">
                        ${contenidoMensaje}
                    </div>
                </div>
            `;
        });
        contenedor.innerHTML = html;
        

        // Bajar el scroll automáticamente al final
        contenedor.scrollTop = contenedor.scrollHeight;

    } catch (error) {
        console.error("Error crítico al cargar mensajes:", error);
    }
}

// ===== VISOR DE IMÁGENES DEL CHAT (clic para ampliar, zoom con dedos y doble toque) =====
function activarGestosVisor(visor, img) {
    const MIN = 1, MAX = 5;
    let s = 1, tx = 0, ty = 0;                 // escala y desplazamiento actuales
    const punteros = new Map();                // dedos activos: id -> {x, y}
    let inicio = null;                         // datos al empezar el gesto de pellizco
    let origen = { x: 0, y: 0 };               // dónde empezó el toque
    let movio = false, tDown = 0;
    let ultimoToque = { t: 0, x: 0, y: 0 };    // para detectar el doble toque

    img.style.touchAction = 'none';
    visor.style.touchAction = 'none';
    img.draggable = false;

    const centro = () => {
        const r = visor.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };

    // Evita que la imagen se salga demasiado de la pantalla
    function limitar() {
        const maxX = Math.max(0, (img.offsetWidth * s - visor.clientWidth) / 2);
        const maxY = Math.max(0, (img.offsetHeight * s - visor.clientHeight) / 2);
        tx = Math.min(maxX, Math.max(-maxX, tx));
        ty = Math.min(maxY, Math.max(-maxY, ty));
        if (s <= MIN) { tx = 0; ty = 0; }
    }

    function aplicar(animar) {
        img.style.transition = animar ? 'transform 200ms ease-out' : 'none';
        img.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
        img.style.cursor = s > 1 ? 'grab' : 'zoom-in';
    }

    // Cambia el zoom manteniendo fijo el punto (px, py) de la pantalla
    function zoomEn(px, py, nuevaEscala, animar) {
        const c = centro();
        const lx = (px - c.x - tx) / s;
        const ly = (py - c.y - ty) / s;
        s = Math.min(MAX, Math.max(MIN, nuevaEscala));
        tx = px - c.x - s * lx;
        ty = py - c.y - s * ly;
        limitar();
        aplicar(animar);
    }

    img.addEventListener('pointerdown', (e) => {
        img.setPointerCapture(e.pointerId);
        punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (punteros.size === 1) {
            movio = false;
            tDown = Date.now();
            origen = { x: e.clientX, y: e.clientY };
        }
        if (punteros.size === 2) {
            const [a, b] = [...punteros.values()];
            const c = centro();
            const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
            inicio = {
                dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
                s,
                lx: (mx - c.x - tx) / s,   // punto de la imagen que queda bajo los dedos
                ly: (my - c.y - ty) / s
            };
            movio = true;                  // ya no es un toque simple
        }
    });

    img.addEventListener('pointermove', (e) => {
        if (!punteros.has(e.pointerId)) return;
        const previo = punteros.get(e.pointerId);
        punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (punteros.size === 2 && inicio) {
            // Pellizco: acerca o aleja
            const [a, b] = [...punteros.values()];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
            const c = centro();
            s = Math.min(MAX, Math.max(MIN, inicio.s * dist / inicio.dist));
            tx = mx - c.x - s * inicio.lx;
            ty = my - c.y - s * inicio.ly;
            limitar();
            aplicar(false);
        } else if (punteros.size === 1) {
            if (Math.hypot(e.clientX - origen.x, e.clientY - origen.y) > 10) movio = true;
            if (s > 1) {
                // Arrastrar con un dedo cuando ya hay zoom
                tx += e.clientX - previo.x;
                ty += e.clientY - previo.y;
                limitar();
                aplicar(false);
            }
        }
    });

    function soltar(e) {
        if (!punteros.has(e.pointerId)) return;
        const eraUnico = punteros.size === 1;
        punteros.delete(e.pointerId);
        if (punteros.size < 2) inicio = null;

        // Toque simple: si es el segundo seguido, es doble toque
        if (eraUnico && !movio && e.type === 'pointerup' && Date.now() - tDown < 300) {
            const ahora = Date.now();
            const cerca = Math.hypot(e.clientX - ultimoToque.x, e.clientY - ultimoToque.y) < 40;
            if (ahora - ultimoToque.t < 300 && cerca) {
                zoomEn(e.clientX, e.clientY, s > 1.05 ? 1 : 2.5, true);
                ultimoToque = { t: 0, x: 0, y: 0 };
            } else {
                ultimoToque = { t: ahora, x: e.clientX, y: e.clientY };
            }
        }
        // Si quedó casi sin zoom, vuelve al centro
        if (s <= 1.02) { s = 1; tx = 0; ty = 0; aplicar(true); }
    }
    img.addEventListener('pointerup', soltar);
    img.addEventListener('pointercancel', soltar);

    // Rueda del mouse (computador)
    visor.addEventListener('wheel', (e) => {
        e.preventDefault();
        zoomEn(e.clientX, e.clientY, s * Math.exp(-e.deltaY * 0.002), false);
    }, { passive: false });

    // Evita el zoom de página de Safari en iPhone mientras el visor está abierto
    ['gesturestart', 'gesturechange'].forEach(ev => visor.addEventListener(ev, (e) => e.preventDefault()));

    // Volver a tamaño normal (al abrir una foto nueva)
    visor._resetZoom = () => {
        s = 1; tx = 0; ty = 0;
        punteros.clear(); inicio = null;
        ultimoToque = { t: 0, x: 0, y: 0 };
        aplicar(false);
    };
}

function abrirVisorImagen(src) {
    let visor = document.getElementById('visor-imagen-chat');
    if (!visor) {
        visor = document.createElement('div');
        visor.id = 'visor-imagen-chat';
        visor.className = 'fixed inset-0 z-[200] hidden items-center justify-center bg-black/90 p-4 overflow-hidden';
        visor.innerHTML = `
            <button type="button" id="visor-imagen-cerrar" aria-label="Cerrar"
                class="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center text-xl hover:bg-white/25 active:scale-95 transition">&#10005;</button>
            <img id="visor-imagen-img" alt="Imagen ampliada" class="max-w-full max-h-full object-contain rounded-lg shadow-2xl select-none">
        `;
        document.body.appendChild(visor);
        // Cerrar al tocar el fondo o la X (no al tocar la imagen)
        visor.addEventListener('click', (e) => {
            if (e.target.id !== 'visor-imagen-img') cerrarVisorImagen();
        });
        activarGestosVisor(visor, document.getElementById('visor-imagen-img'));
    }
    visor._resetZoom();
    document.getElementById('visor-imagen-img').src = src;
    visor.classList.remove('hidden');
    visor.classList.add('flex');
    if (visor.animate) visor.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
}

function cerrarVisorImagen() {
    const visor = document.getElementById('visor-imagen-chat');
    if (!visor) return;
    visor.classList.add('hidden');
    visor.classList.remove('flex');
    document.getElementById('visor-imagen-img').src = '';
}

// Escape cierra el visor
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cerrarVisorImagen();
});

// Un solo listener para todas las imágenes del chat (sirve aunque el chat se vuelva a pintar)
document.addEventListener('click', (e) => {
    const img = e.target.closest ? e.target.closest('img.chat-img') : null;
    if (img) abrirVisorImagen(img.src);
});

// 4. Enviar un nuevo mensaje
async function enviarMensaje() {
    // Apuntamos exclusivamente al nuevo ID
const input = document.getElementById('caja-chat-verdadera');
    const texto = input.value.trim();

    console.log("1. Botón de enviar presionado");
    console.log("2. Texto a enviar:", texto);
    console.log("3. ID del pedido vinculado al chat:", pedidoChatActual);

    if (!texto || !pedidoChatActual) {
        console.warn("⛔ ENVÍO CANCELADO: Falta escribir texto o no se sabe el ID del pedido.");
        return; // Aquí es donde se estaba muriendo silenciosamente
    }

   try {
        // 1. Extraemos tu información real de la memoria
        const userStr = sessionStorage.getItem('usuario');
        if (!userStr) {
            console.error("Error: No se encontró la sesión del usuario.");
            return;
        }
        const userData = JSON.parse(userStr);
        
        // 2. Recuperamos el token de sesión guardado en el navegador
        const token = sessionStorage.getItem('token');

        const respuesta = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}` 
            },
            body: JSON.stringify({
                id_pedido: pedidoChatActual,
                id_remitente: userData.id_usuario, // <-- Tu ID real dinámico
                id_rol: userData.id_rol,           // <-- Tu rol real dinámico
                mensaje: texto
            })
        });

        console.log("5. El backend respondió con código:", respuesta.status);

        if (respuesta.ok) {
            input.value = ''; // Limpiamos la caja de texto
            await cargarMensajes(pedidoChatActual); // Recargamos para ver el mensaje
        }
    } catch (error) {
        console.error("Error al conectar con el backend:", error);
    }
}

// 5. Enviar una imagen en el chat (CON COMPRESIÓN ULTRA RÁPIDA VÍA CANVAS)
async function enviarImagenChat(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!pedidoChatActual) {
        console.warn("No hay pedido vinculado al chat.");
        return;
    }

    const input = document.getElementById('caja-chat-verdadera');
    const placeholderOriginal = input ? input.placeholder : '';

    if (input) {
        input.placeholder = "Comprimiendo imagen...";
        input.disabled = true;
    }

        if (!file.type.startsWith('image/')) {
        Swal.fire({ icon: 'warning', title: 'Archivo no permitido', text: 'Solo puedes enviar imágenes (JPG, PNG o WEBP).', confirmButtonColor: '#2563eb' });
        event.target.value = '';
        return;
    }
    if (file.size > 15 * 1024 * 1024) {
        Swal.fire({ icon: 'warning', title: 'Imagen muy pesada', text: 'El tamaño máximo es 15 MB.', confirmButtonColor: '#2563eb' });
        event.target.value = '';
        return;
    }

    // Convertir y comprimir la foto usando Canvas HTML5
    const reader = new FileReader();
    reader.onload = function (e) {
        const img = new Image();
        img.onload = async function () {
            // Dimensiones máximas de 800px para mantener nitidez pero bajo peso
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const maxSize = 800;

            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > maxSize) {
                    height *= maxSize / width;
                    width = maxSize;
                }
            } else {
                if (height > maxSize) {
                    width *= maxSize / height;
                    height = maxSize;
                }
            }

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            // Genera un Base64 ultra liviano en JPEG al 65% de calidad
            const base64Comprimido = canvas.toDataURL('image/jpeg', 0.65);
            const mensajeConPrefijo = "[IMG]" + base64Comprimido;

            try {
                const userStr = sessionStorage.getItem('usuario');
                if (!userStr) return;
                const userData = JSON.parse(userStr);
                const token = sessionStorage.getItem('token');

                if (input) input.placeholder = "Enviando imagen...";

                const respuesta = await fetch('/api/chat', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        id_pedido: pedidoChatActual,
                        id_remitente: userData.id_usuario,
                        id_rol: userData.id_rol,
                        mensaje: mensajeConPrefijo
                    })
                });

                if (respuesta.ok) {
                    await cargarMensajes(pedidoChatActual);
                } else {
                    console.error("Error al enviar imagen al backend");
                }
            } catch (error) {
                console.error("Error crítico al enviar imagen:", error);
            } finally {
                if (input) {
                    input.placeholder = placeholderOriginal;
                    input.disabled = false;
                }
                event.target.value = '';
            }
        };

                img.onerror = function () {
            if (input) {
                input.placeholder = placeholderOriginal;
                input.disabled = false;
            }
            event.target.value = '';
            Swal.fire({ icon: 'error', title: 'No se pudo leer la imagen', text: 'Prueba con otra imagen.', confirmButtonColor: '#2563eb' });
        };

        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// ==================== CARGAR TABLERO DE MISIONES ====================
async function cargarPedidosPendientes() {
    const contenedor = document.getElementById('runner-disponibles');
    if (!contenedor) return;

    try {
        // 1. Pedimos los datos a tu backend
        const respuesta = await fetch('/api/pedidos', { headers: { 'ngrok-skip-browser-warning': 'true' } });
        const todos = await respuesta.json();
        const miId = JSON.parse(sessionStorage.getItem('usuario') || '{}').id_usuario;
        const pedidos = Array.isArray(todos)
    ? todos.filter(p => String(p.id_cliente) !== String(miId))
    : todos;

        // 2. Si no hay pedidos, mostramos la ilustración animada sin reiniciar si ya está pintada
        if (pedidos.length === 0) {

            if (!contenedor.querySelector('.runner-idle-scene')) {
                contenedor.innerHTML = `
                  <div class="runner-idle-scene flex flex-col items-center justify-center py-6 px-4 text-center">
                    <div class="w-64 h-48 mb-3">
                      <svg viewBox="0 0 320 230" class="w-full h-full overflow-visible" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <style>
                          .runner-head {
                            transform-origin: 162px 84px;
                            animation: headBob 2.6s ease-in-out infinite;
                          }
                          @keyframes headBob {
                            0%, 100% { transform: rotate(-3.5deg) translateY(0px); }
                            50% { transform: rotate(3.5deg) translateY(1.5px); }
                          }
                          .steam-1 { animation: steamRise 2.8s ease-in-out infinite; }
                          .steam-2 { animation: steamRise 2.8s ease-in-out 1.2s infinite; }
                          @keyframes steamRise {
                            0% { opacity: 0; transform: translateY(4px); }
                            40% { opacity: 0.85; }
                            100% { opacity: 0; transform: translateY(-9px); }
                          }
                          .phone-glow { animation: screenPulse 2.4s ease-in-out infinite; }
                          @keyframes screenPulse {
                            0%, 100% { opacity: 0.45; }
                            50% { opacity: 1; }
                          }
                        </style>

                        <!-- Sombra en el suelo -->
                        <ellipse cx="160" cy="204" rx="112" ry="6" fill="#E2E8F0" />

                        <!-- BANCA DEL CAMPUS -->
                        <g stroke="#1E293B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M84 162V198M236 162V198" />
                          <rect x="66" y="102" width="188" height="15" rx="6" fill="#F8FAFC" />
                          <rect x="66" y="124" width="188" height="15" rx="6" fill="#F1F5F9" />
                          <rect x="54" y="150" width="212" height="12" rx="5" fill="#FFFFFF" />
                          <path d="M70 162L66 200M250 162L254 200" />
                        </g>

                        <!-- MOCHILA UNIVERSITARIA (Izquierda) -->
                        <g stroke="#1E293B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M88 106C88 99 100 99 100 106" />
                          <path d="M114 114C123 118 124 140 113 148" />
                          <path d="M72 138C72 116 82 106 94 106C106 106 116 116 116 138C116 147 109 150 94 150C79 150 72 147 72 138Z" fill="#ECFDF5" />
                          <path d="M77 120C84 125 104 125 111 120" />
                          <rect x="91" y="120" width="6" height="7" rx="2" fill="#10B981" />
                          <rect x="77" y="132" width="32" height="16" rx="6" fill="#FFFFFF" />
                          <path d="M83 138H103" stroke-width="2.5" />
                        </g>

                        <!-- VASO DE CAFÉ + VAPOR (Derecha) -->
                        <g stroke="#1E293B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                          <path class="steam-1" d="M225 114C220 107 230 101 225 93" stroke="#10B981" stroke-width="2.8" />
                          <path class="steam-2" d="M234 112C230 105 239 100 235 92" stroke="#64748B" stroke-width="2.6" />
                          <path d="M219 126H239L236 150H222L219 126Z" fill="#FFFFFF" />
                          <path d="M220.2 133H237.8L237.1 141H220.9L220.2 133Z" fill="#A7F3D0" stroke="none" />
                          <path d="M220.2 133H237.8M220.9 141H237.1" stroke-width="2.4" />
                          <rect x="216" y="121" width="26" height="5" rx="2.5" fill="#10B981" />
                          <path d="M219 121L221 118H237L239 121" fill="#ECFDF5" />
                        </g>

                        <!-- ESTUDIANTE: PIERNAS Y ZAPATILLAS -->
                        <g stroke="#1E293B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                          <!-- Pantalón oscuro con pliegues en rodillas -->
                          <path d="M128 142C120 144 118 156 123 190H139L143 160H177L181 190H197C202 156 200 144 192 142Z" fill="#334155" />
                          <path d="M124 156C131 157 137 156 142 154" stroke-width="2.3" />
                          <path d="M196 156C189 157 183 156 178 154" stroke-width="2.3" />

                          <!-- Zapatillas deportivas con suela y pasadores -->
                          <path d="M121 190H139L138 196C138 200 115 201 115 196C115 192 118 190 121 190Z" fill="#FFFFFF" />
                          <path d="M116 196.5H138" stroke-width="2.2" />
                          <path d="M125 192L128 193.5" stroke-width="2" />

                          <path d="M181 190H199C202 190 205 192 205 196C205 201 182 200 182 196L181 190Z" fill="#FFFFFF" />
                          <path d="M182 196.5H204" stroke-width="2.2" />
                          <path d="M195 192L192 193.5" stroke-width="2" />
                        </g>

                        <!-- ESTUDIANTE: TORSO ANATÓMICO, CAPUCHA Y MANOS -->
                        <g stroke="#1E293B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                          <!-- Capucha caída detrás de los hombros -->
                          <path d="M138 80C132 84 132 94 142 97H178C188 94 188 84 182 80Z" fill="#059669" />

                          <!-- Cuerpo principal de la polera con cintura y hombros definidos -->
                          <path d="M136 85C122 90 116 106 117 125C118 135 123 140 131 141L133 147H187L189 141C197 140 202 135 203 125C204 106 198 90 184 85C175 91 145 91 136 85Z" fill="#10B981" />

                          <!-- Cuello interno y cordones de la polera -->
                          <path d="M145 83C149 91 171 91 175 83" fill="#ECFDF5" />
                          <path d="M153 89V103" stroke-width="2.5" />
                          <path d="M167 89V101" stroke-width="2.5" />

                          <!-- Bolsillo delantero tipo canguro -->
                          <path d="M141 139L145 127H175L179 139" stroke-width="2.4" />

                          <!-- Pliegues de mangas y antebrazos descansando -->
                          <path d="M132 103C129 112 130 121 134 126" stroke-width="2.6" />
                          <path d="M188 103C191 112 190 121 186 126" stroke-width="2.6" />
                          <path d="M119 124C121 134 131 136 146 131" fill="#10B981" />
                          <path d="M201 124C199 134 189 136 174 131" fill="#10B981" />
                          <!-- Puños -->
                          <path d="M144 121C146 125 146 129 144 132" stroke-width="2.5" />
                          <path d="M176 121C174 125 174 129 176 132" stroke-width="2.5" />

                          <!-- Celular inclinado -->
                          <g transform="rotate(-7 161 116)">
                            <rect x="150" y="100" width="22" height="33" rx="4.5" fill="#FFFFFF" />
                            <circle class="phone-glow" cx="157" cy="107" r="2.2" fill="#10B981" stroke="none" />
                          </g>

                          <!-- Mano izquierda con pulgar y dedos articulados -->
                          <path d="M144 121C148 119 153 119 155 122C155 125 151 126 148 126" fill="#FFFFFF" />
                          <path d="M145 126H153C155 126 155 129 153 129H145" fill="#FFFFFF" />
                          <path d="M145 129H152C154 129 154 132 152 132H145" fill="#FFFFFF" />

                          <!-- Mano derecha sosteniendo el borde del celular -->
                          <path d="M177 115C172 114 168 115 168 118C168 120 172 120 176 120" fill="#FFFFFF" />
                          <path d="M177 120H169C167 120 167 123 169 123H177" fill="#FFFFFF" />
                          <path d="M177 123H169C167 123 167 126 169 126H177" fill="#FFFFFF" />
                          <path d="M176 126H170C168 126 168 129 170 129H176" fill="#FFFFFF" />
                        </g>

                        <!-- CABEZA + AUDÍFONOS DE VINCHA DEFINIDOS (Grupo animado) -->
                        <g class="runner-head" stroke="#1E293B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                          <!-- Arco exterior e interior de la vincha acolchada -->
                          <path d="M135 55C135 28 187 28 187 55" stroke-width="3.4" />
                          <path d="M140 53C140 34 182 34 182 53" stroke-width="2.6" />
                          <!-- Relleno visual de la banda superior de vincha -->
                          <path d="M137.5 52C138.5 31.5 183.5 31.5 184.5 52" stroke="#10B981" stroke-width="4.5" />
                          <path d="M135 55C135 28 187 28 187 55" stroke="#1E293B" stroke-width="2.8" />
                          <path d="M140 54C140 34 182 34 182 54" stroke="#1E293B" stroke-width="2.5" />

                          <!-- Rostro -->
                          <path d="M143 55C143 74 150 84 161 84C172 84 179 74 179 55C179 43 171 38 161 38C151 38 143 43 143 55Z" fill="#FFFFFF" />

                          <!-- Cabello con flequillo -->
                          <path d="M143 55C145 47 149 43 149 43C152 49 159 52 164 52C162 48 161 45 161 45C168 50 175 51 179 54C179 41 170 36 161 36C151 36 143 42 143 55Z" fill="#1E293B" />

                          <!-- Expresión relajada mirando el celular -->
                          <path d="M150 55C152 54 154 54 156 55" stroke-width="2.2" />
                          <path d="M167 55C169 54 171 54 173 55" stroke-width="2.2" />
                          <circle cx="154" cy="61" r="2" fill="#1E293B" stroke="none" />
                          <circle cx="170" cy="61" r="2" fill="#1E293B" stroke="none" />
                          <path d="M163 61V66L161 67" stroke-width="2.2" />
                          <path d="M159 72C161 74 165 74 167 72" stroke-width="2.4" />

                          <!-- Copa izquierda de audífono (almohadilla + carcasa exterior + varilla) -->
                          <rect x="137" y="51" width="6" height="19" rx="3" fill="#334155" />
                          <rect x="130" y="50" width="9" height="21" rx="4.5" fill="#10B981" />
                          <path d="M134.5 47V52" stroke-width="2.8" />

                          <!-- Copa derecha de audífono (almohadilla + carcasa exterior + varilla) -->
                          <rect x="179" y="51" width="6" height="19" rx="3" fill="#334155" />
                          <rect x="183" y="50" width="9" height="21" rx="4.5" fill="#10B981" />
                          <path d="M187.5 47V52" stroke-width="2.8" />
                        </g>

                        <!-- Detalles de pasto -->
                        <g stroke="#64748B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M50 200L53 192L57 199L61 193L63 200" />
                          <path d="M258 200L261 192L265 199L269 194L271 200" />
                        </g>
                      </svg>
                    </div>

                    <h3 class="text-sm font-bold text-slate-800">Todo tranquilo por el campus</h3>
                    <p class="text-xs text-slate-500 mt-1 max-w-[240px] leading-relaxed">
                      No hay pedidos disponibles ahora. ¡Toma un descanso, te avisaremos apenas caiga uno!
                    </p>
                  </div>
                `;
            }
            return;
        }

        // Si SÍ hay pedidos, limpiamos el contenedor antes de dibujar las tarjetas
        contenedor.innerHTML = '';

       // 4. Dibujamos una tarjeta por cada pedido encontrado
    pedidos.forEach(pedido => {
      console.log("Radiografía del pedido:", pedido);
        
        // === NUEVA LÓGICA LOGÍSTICA: REGLAS POR SUCURSAL Y TORRE ===
        const ubicacionTexto = (pedido.ubicacion_entrega || '').toLowerCase();
        
        // Asumo que tienes una variable con el nombre de la tienda. ¡Cámbiala si es necesario!
        const tiendaTexto = (pedido.tienda || '').toLowerCase(); 
        
        let alertaLogistica = ''; 
        
                    const esExterno = pedido.externo === true;

        if (esExterno) {
            const enlaceRuta = (pedido.tienda_lat && pedido.tienda_lng)
                ? `https://www.google.com/maps/dir/?api=1&destination=${pedido.tienda_lat},${pedido.tienda_lng}&travelmode=walking`
                : '';
            alertaLogistica = `
            <div class="mt-2 mb-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <p class="text-[10px] font-bold uppercase tracking-wider text-emerald-700">📍 Pedido externo · fuera del campus</p>
                <p class="text-[13px] font-bold text-slate-900 mt-1">${pedido.tienda || 'Local externo'}</p>
                ${pedido.tienda_direccion ? `<p class="text-[11px] text-slate-600 mt-0.5 leading-snug">${pedido.tienda_direccion}</p>` : ''}
                ${pedido.tienda_horario ? `<p class="text-[11px] text-slate-500 mt-0.5">Horario: ${pedido.tienda_horario}</p>` : ''}
                <div class="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-2">
                    <span class="text-[12px] shrink-0">⚠️</span>
                    <p class="text-[11px] text-amber-900 leading-snug font-medium">No compres hasta que el alumno te pague y te envíe el comprobante.</p>
                </div>
                ${enlaceRuta ? `<a href="${enlaceRuta}" target="_blank" rel="noopener" class="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-500 text-white text-[12px] font-bold px-3 py-2 shadow-sm active:scale-[0.98] transition">Cómo llegar →</a>` : ''}
            </div>`;
        } else if (ubicacionTexto.includes('torre b')) {
            // Filtro 2: Si es de "Listo" (Alerta Roja - Compra obligatoria en Torre A)
            if (tiendaTexto.includes('listo')) {
                alertaLogistica = `
                <div class="mt-2 mb-2 bg-red-50 border border-red-200 rounded-lg p-2.5">
                    <p class="text-[11.5px] text-red-800 leading-tight">
                        <span class="font-bold">🚨 Compra obligatoria:</span> Vas a la Torre B. La tienda "Listo" no existe allá, debes comprar en la Torre A antes de cruzar.
                    </p>
                </div>`;
            } 
            // Filtro 1: Si es de Cafetería (Frago Gourmet) o Papelería (Alerta Amarilla - Stock limitado)
            else if (tiendaTexto.includes('cafeteria') || tiendaTexto.includes('frago') || tiendaTexto.includes('papeleria')) {
                alertaLogistica = `
                <div class="mt-2 mb-2 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                    <p class="text-[11.5px] text-amber-800 leading-tight">
                        <span class="font-bold">⚠️ Tip de ruta:</span> Vas a la Torre B. Esta tienda tiene stock limitado allá, asegura los productos en la Torre A.
                    </p>
                </div>`;
            }
            // Alerta genérica por si falta el dato de la tienda
            else {
                alertaLogistica = `
                <div class="mt-2 mb-2 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                    <p class="text-[11.5px] text-amber-800 leading-tight">
                        <span class="font-bold">⚠️ Tip de ruta:</span> Vas a la Torre B. Recuerda verificar tu compra en la Torre A antes de cruzar.
                    </p>
                </div>`;
            }
        }
        // ==========================================================
// --- NUEVO: Construir la lista de productos y favores ---
        let detallesHTML = '';
        let sumaTotal = 0;

        // 1. Favor personalizado
        if (pedido.descripcion_pedido) {
            const costoAprox = pedido.costo_aproximado ? parseFloat(pedido.costo_aproximado) : 0;
            sumaTotal += costoAprox; 
            
            detallesHTML += `
                <div class="flex justify-between items-start text-[11px] text-slate-700 mb-1.5">
                    <span class="pr-2 leading-tight">
                        🛒 1x ${pedido.descripcion_pedido}
                        <span class="text-[9px] text-slate-400 font-normal ml-1">(A coordinar)</span>
                    </span>
                    <span class="font-mono-stat font-semibold shrink-0 whitespace-nowrap">S/ ${costoAprox.toFixed(2)}</span>
                </div>
            `;
        }

        // 2. Productos de catálogo (AHORA MUESTRA LA TIENDA)
        if (pedido.productos && pedido.productos.length > 0) {
            pedido.productos.forEach(prod => {
                const precioTotal = parseFloat(prod.subtotal || (prod.precio_unitario * prod.cantidad));
                sumaTotal += precioTotal; 
                
                detallesHTML += `
                    <div class="flex justify-between items-start text-[11px] text-slate-700 mb-1.5">
                        <span class="pr-2 leading-tight">
                            📦 ${prod.cantidad}x ${prod.nombre_producto || 'Producto'}
                            <span class="text-[9px] text-slate-400 font-normal ml-1 block mt-0.5">📍 ${prod.tienda || 'Tienda no especificada'}</span>
                        </span>
                        <span class="font-mono-stat font-semibold shrink-0 whitespace-nowrap">S/ ${precioTotal.toFixed(2)}</span>
                    </div>
                `;
            });
        }
        
        if (detallesHTML === '') {
             detallesHTML = '<div class="text-[11px] text-slate-400 italic">No hay detalles de compra especificados.</div>';
        } else {
             detallesHTML += `
                <div class="flex justify-between items-center text-[11.5px] font-bold text-slate-800 mt-2 pt-2 border-t border-slate-200">
                    <span>Total de productos:</span>
                    <span class="font-mono-stat text-amber-600 shrink-0 whitespace-nowrap">S/ ${sumaTotal.toFixed(2)}</span>
                </div>
             `;
        }
        // --------------------------------------------------------

        const tarjeta = `
        <div class="runner-order-card relative overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-md shadow-amber-100/60 p-4 pt-5 mb-3"
     data-student="${pedido.alumno_nombre || pedido.nombres || 'Alumno'}"
     data-foto="${pedido.alumno_foto || pedido.foto_perfil || pedido.foto || pedido.avatar || pedido.imagen || ''}"
     data-item="Pedido #${pedido.id_pedido}"
     data-route="${pedido.ubicacion_entrega || ''}"
     data-price="${parseFloat(pedido.tarifa_entrega).toFixed(2)}">
     <div class="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 to-orange-400"></div>
            <div class="flex items-center justify-between mb-2">
                <span class="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    Pedido #${pedido.id_pedido}
                </span>
                <span class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
    <span class="relative flex w-2 h-2">
        <span class="animate-ping absolute inline-flex w-full h-full rounded-full bg-amber-400 opacity-75"></span>
        <span class="relative inline-flex w-2 h-2 rounded-full bg-amber-500"></span>
    </span> Pendiente
</span>
            </div>

            <p class="text-[13.5px] font-semibold text-slate-900 mb-1">
                Entregar en: ${pedido.ubicacion_entrega}
            </p>
            
            ${alertaLogistica}

            <!-- CONTENEDOR DE PRODUCTOS A COMPRAR (NUEVO) -->
            <div class="mb-3 p-3 bg-amber-50/60 rounded-xl border border-amber-100">
    <p class="text-[10px] font-bold text-amber-700/70 uppercase tracking-wide mb-2">A comprar:</p>
                ${detallesHTML}
            </div>

            <p class="text-[12px] text-slate-500 mb-3">
                Pago con: ${pedido.metodo_pago}
            </p>

            <div class="flex items-center justify-between mt-3 border-t border-amber-100 pt-3">
    <span class="font-mono-stat text-[14px] font-semibold text-amber-600">
        Propina: S/ ${parseFloat(pedido.tarifa_entrega).toFixed(2)}
    </span>
    <button onclick="aceptarPedido(${pedido.id_pedido})" class="text-[12px] font-bold px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-400 hover:from-amber-600 hover:to-orange-500 text-white shadow-md shadow-amber-500/30 active:scale-95 transition">
        Aceptar
    </button>
</div>
        </div>
        `;
        
        contenedor.innerHTML += tarjeta;
    });
           

    } catch (error) {
        console.error("Error al cargar los pedidos:", error);
    }
}

// ================= LÓGICA DEL CATÁLOGO (ALUMNO) =================
const storeEmojiMap = { "Fraga Gourmet": "🥐", "LISTO!": "🏪", "Listo": "🏪", "Papelería UTP": "📎", "KFC": "🍗", "Tambo (Exterior)": "🏪", "Little Caesars": "🍕", "Pizza Hut": "🍕" };
// Variable global para controlar la torre seleccionada en el modal
window.torreModalSeleccionada = 'A';

// Función para cambiar de torre y actualizar la interfaz
window.seleccionarTorreModal = function(torre) {
    window.torreModalSeleccionada = torre;
    
    const btnA = document.getElementById('btn-torre-a');
    const btnB = document.getElementById('btn-torre-b');
    
    if (btnA && btnB) {
        if (torre === 'A') {
            btnA.className = "flex-1 py-1.5 rounded-lg bg-white text-blue-600 shadow-sm transition-all flex items-center justify-center gap-1 font-bold";
            btnB.className = "flex-1 py-1.5 rounded-lg text-slate-500 hover:text-slate-700 transition-all flex items-center justify-center gap-1 font-normal";
        } else {
            btnB.className = "flex-1 py-1.5 rounded-lg bg-white text-blue-600 shadow-sm transition-all flex items-center justify-center gap-1 font-bold";
            btnA.className = "flex-1 py-1.5 rounded-lg text-slate-500 hover:text-slate-700 transition-all flex items-center justify-center gap-1 font-normal";
        }
    }
    
    // Recargamos el catálogo con el nuevo filtro
    cargarCatalogo();
};

async function cargarCatalogo() {
    const contenedorLista = document.getElementById('product-list');
    const contenedorTabs = document.getElementById('store-tabs');

    if (!contenedorLista) return;

    // Limpiar catálogo y pestañas anteriores de inmediato
    if (contenedorTabs) contenedorTabs.innerHTML = '';
    contenedorLista.innerHTML = `
        <div class="flex flex-col items-center justify-center py-10 text-slate-400">
            <div class="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2"></div>
            <p class="text-xs font-medium">Cargando catálogo...</p>
        </div>
    `;

    try {
        const respuesta = await fetch('/api/productos');
        const productos = await respuesta.json();

        // Mapeo de tiendas si no viene el nombre desde PostgreSQL
        const mapaTiendas = { 1: 'Frago Gourmet', 2: 'LISTO!', 3: 'Papelería UTP' };
        productos.forEach(p => {
            p.nombre_tienda = p.nombre_tienda || mapaTiendas[p.id_tienda] || 'Tienda UTP';
        });

        window.productosGlobales = productos;

        // Categoría seleccionada desde la app (snack, almuerzo, utiles)
        const catActiva = window.currentProductCategory || currentProductCategory;

        // --- OCULTAR/MOSTRAR EL SELECTOR DE TORRES SEGÚN LA CATEGORÍA ---
        const btnTorreA = document.getElementById('btn-torre-a');
        const selectorTorres = btnTorreA ? btnTorreA.parentElement : null;

        if (selectorTorres) {
            if (catActiva && ['almuerzo', 'externo'].includes(catActiva.toLowerCase())) {
                selectorTorres.classList.add('hidden'); // Ocultar selector en Almuerzo
                window.torreModalSeleccionada = 'A';    // Forzar Torre A siempre
            } else {
                selectorTorres.classList.remove('hidden'); // Mostrar selector en Snacks y Útiles
            }
        }

        const esExterno = !!(catActiva && catActiva.toLowerCase() === 'externo');
let productosFiltrados = productos.filter(p => esExterno ? p.tipo_tienda === 'externo' : p.tipo_tienda !== 'externo');

if (catActiva && catActiva !== 'todos') {
    productosFiltrados = productosFiltrados.filter(p => p.categoria && p.categoria.toLowerCase() === catActiva.toLowerCase());
}

        // Filtrar productos por Torre sólo si NO es Almuerzo
        if (!catActiva || !['almuerzo', 'externo'].includes(catActiva.toLowerCase())) {
            const esTorreB = window.torreModalSeleccionada === 'B';
            productosFiltrados = productosFiltrados.filter(p => {
                const esTiendaTorreB = p.nombre_tienda && p.nombre_tienda.includes('(Torre B)');
                return esTorreB ? esTiendaTorreB : !esTiendaTorreB;
            });
        }

        if (productosFiltrados.length === 0) {
            if (contenedorTabs) contenedorTabs.innerHTML = '';
            contenedorLista.innerHTML = '<p class="text-[13px] text-slate-400 text-center py-6">No hay productos disponibles en esta sección.</p>';
            return;
        }

        // Obtener SOLO las tiendas que contienen productos para esta categoría
        const tiendasUnicas = [...new Set(productosFiltrados.map(p => p.nombre_tienda))];

        if (contenedorTabs) {
            let tabsHTML = '';
            tiendasUnicas.forEach((tienda, index) => {
    const isActive = index === 0;
    const prodTienda = productosFiltrados.find(p => p.nombre_tienda === tienda);
    const logoTienda = prodTienda && prodTienda.logo_tienda;
    const iconoTienda = logoTienda
        ? `<img src="${logoTienda}" alt="${tienda}" class="w-full h-full object-contain p-1">`
        : `<span class="text-sm font-bold text-slate-400">${String(tienda || '?').charAt(0).toUpperCase()}</span>`;
    tabsHTML += `
        <button onclick="renderizarTienda('${tienda}')" class="store-tab-btn flex flex-col items-center gap-1 shrink-0" data-store="${tienda}">
            <div class="w-12 h-12 rounded-full flex items-center justify-center overflow-hidden bg-white border-2 ${isActive ? 'border-blue-600' : 'border-slate-200 opacity-60'} shadow-sm transition-all">
                ${iconoTienda}
            </div>
            <span class="text-[10px] font-semibold ${isActive ? 'text-blue-600 font-bold' : 'text-slate-400'}">${tienda}</span>
        </button>
    `;
});
            contenedorTabs.innerHTML = tabsHTML;
        }

        // Renderizar por defecto la primera tienda de esta categoría
        if (tiendasUnicas.length > 0) {
            renderizarTienda(tiendasUnicas[0]);
        }

    } catch (error) {
        console.error("Error al cargar el catálogo:", error);
        contenedorLista.innerHTML = '<p class="text-red-500 text-center py-4 text-[13px]">Error de conexión al cargar el catálogo.</p>';
    }
}

// Hacemos las funciones globales para usarlas desde el HTML
window.abrirChat = abrirChat;
window.cerrarChat = cerrarChat;
window.enviarMensaje = enviarMensaje;


// ================= LÓGICA DEL CATÁLOGO (ALUMNO) - DISEÑO EMOJI (ORIGINAL) =================
var productosGlobales = []; // Usamos var para evitar conflictos
const emojisLocales = { "Frago Gourmet": "🥐", "LISTO!": "🏪", "Papelería UTP": "📎" };
const coloresTarjetasPastel = ["bg-amber-50", "bg-blue-50", "bg-rose-50", "bg-emerald-50", "bg-violet-50"];

function obtenerEmojiExterno(nombre) {
    const n = (nombre || '').toLowerCase();
    if (n.includes('empanada')) return '🥟';
    if (n.includes('pizza') || n.includes('pepperoni')) return '🍕';
    if (n.includes('pieza') || n.includes('pollo') || n.includes('alitas') || n.includes('wings') || n.includes('nugget') || n.includes('crispy')) return '🍗';
    if (n.includes('chips') || n.includes('papa')) return '🍟';
    if (n.includes('hamburguesa')) return '🍔';
    if (n.includes('bread') || n.includes('pan ')) return '🥖';
    if (n.includes('sandwich') || n.includes('sánguche')) return '🥪';
    if (n.includes('helado')) return '🍦';
    if (n.includes('gaseosa') || n.includes('bebida') || n.includes('limonada') || n.includes('agua')) return '🥤';
    return '';
}

// Pequeño diccionario para asignar emojis según el nombre si no hay foto real
function obtenerEmoji(nombre) {
    const n = nombre.toLowerCase();
    if (n.includes('hamburguesa')) return '🍔';
    if (n.includes('brownie')) return '🍫';
    if (n.includes('cheesecake')) return '🍰';
    if (n.includes('alfajor')) return '🍪';
    if (n.includes('pan') || n.includes('combo')) return '🥖';
    if (n.includes('agua') || n.includes('bebida')) return '💧';
    if (n.includes('gatorade') || n.includes('kola')) return '🥤';
    if (n.includes('pringles') || n.includes('papita') || n.includes('chizito')) return '🍟';
    if (n.includes('folder')) return '📁';
    if (n.includes('bata')) return '🥼';
    if (n.includes('lomo') || n.includes('económico')) return '🍱';
    return '🛍️';
}

function renderizarTienda(nombreTienda) {
    const contenedorLista = document.getElementById('product-list');
    if (!contenedorLista || !window.productosGlobales) return;

    // 1. Actualizar estado de las pestañas
    document.querySelectorAll('.store-tab-btn').forEach(btn => {
        const isSelected = btn.dataset.store === nombreTienda;
        const iconDiv = btn.querySelector('div');
        const spanText = btn.querySelector('span');

        if (iconDiv) iconDiv.className = `w-12 h-12 rounded-full flex items-center justify-center overflow-hidden bg-white border-2 ${isSelected ? 'border-blue-600' : 'border-slate-200 opacity-60'} shadow-sm transition-all`;
        if (spanText) spanText.className = `text-[10px] font-semibold ${isSelected ? 'text-blue-600 font-bold' : 'text-slate-400'}`;
    });

    // 2. Filtrar productos según categoría activa y tienda
    const catActiva = window.currentProductCategory || currentProductCategory;
    let productosTienda = window.productosGlobales.filter(p => p.nombre_tienda === nombreTienda);

    if (catActiva && catActiva !== 'todos') {
        productosTienda = productosTienda.filter(p => p.categoria && p.categoria.toLowerCase() === catActiva.toLowerCase());
    }

    if (productosTienda.length === 0) {
        contenedorLista.innerHTML = '<p class="text-[13px] text-slate-400 text-center py-6">No hay productos en esta tienda para esta categoría.</p>';
        return;
    }

    // 3. Agrupar productos por subcategoría (sección)
    const grupos = {};
    productosTienda.forEach(p => {
        const subcat = (p.subcategoria && p.subcategoria.trim() !== '') ? p.subcategoria : (p.categoria || 'General');
        const subcatTitulo = subcat.charAt(0).toUpperCase() + subcat.slice(1).toLowerCase();
        if (!grupos[subcatTitulo]) {
            grupos[subcatTitulo] = [];
        }
        grupos[subcatTitulo].push(p);
    });

    // 4. Generar HTML agrupado por títulos de sección
    let htmlFinal = '';
        if (catActiva && catActiva.toLowerCase() === 'externo') {
        const dir = productosTienda[0].direccion_tienda;
        htmlFinal += `
            <div class="mb-3 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-snug flex gap-2">
                <i data-lucide="info" class="w-4 h-4 shrink-0 mt-0.5 text-amber-600"></i>
                <p><b>Precios referenciales.</b> El Runner confirmará el precio real en el local y deberás pagar por Yape o Plin <b>antes</b> de que compre. PataRunner no está afiliado a estas marcas.</p>
            </div>
            ${dir ? `<p class="text-[11px] text-slate-500 mb-2 px-1">📍 ${dir}</p>` : ''}`;
    }
        for (const [seccion, listaProductos] of Object.entries(grupos)) {
        htmlFinal += `<h4 class="text-xs font-bold text-slate-800 mt-4 mb-2 px-1">${seccion}</h4>`;

        listaProductos.forEach(producto => {
            const precioFormateado = Number(producto.precio).toFixed(2);

            const fotoProductoHTML = (producto.imagen && producto.imagen.trim() !== '' && producto.imagen !== 'placeholder.jpg')
    ? `<img src="${producto.imagen}" alt="${producto.nombre}" class="w-12 h-12 object-cover rounded-xl shrink-0" onerror="this.onerror=null; this.src='https://i.postimg.cc/YqKYgmdc/images.jpg';">`
    : `<div class="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center shrink-0"><i data-lucide="image" class="w-5 h-5 text-slate-300"></i></div>`;

            const nombreEscapado = producto.nombre.replace(/'/g, "\\'");
const badgePocasUnidades = (producto.stock !== undefined && producto.stock !== null && producto.stock <= 5 && producto.stock > 0)
    ? `<span class="text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-full inline-block mt-1">⚠️ Pocas unidades (${producto.stock})</span>`
    : '';
            htmlFinal += `
                <div class="bg-white border border-slate-100 rounded-2xl p-3 flex items-center justify-between shadow-sm mb-2">
                    <div class="flex items-center gap-3 flex-1 pr-2">
                        ${fotoProductoHTML}
                        <div>
                            <h3 class="text-xs font-bold text-slate-800">${producto.nombre}</h3>
                            ${producto.descripcion ? `<p class="text-[11px] text-slate-400 leading-snug mt-0.5">${producto.descripcion}</p>` : ''}
                            <p class="text-[11px] font-mono-stat font-semibold text-blue-600 mt-1">S/ ${precioFormateado}${producto.tipo_tienda === 'externo' ? ' <span class="text-[9px] font-bold text-amber-600">REF.</span>' : ''}</p>
                            ${badgePocasUnidades}
                        </div>
                    </div>
                    <button onclick="agregarAlCarrito(${producto.id_producto}, '${nombreEscapado}', ${producto.precio})" class="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0 hover:bg-blue-700 transition-colors">
                        +
                    </button>
                </div>
            `;
        });
    }

    contenedorLista.innerHTML = htmlFinal;

    if (window.lucide) lucide.createIcons();
}

// Hacerla global para los botones
window.renderizarTienda = renderizarTienda;
// ================= CONEXIÓN CON EL CARRITO =================
window.agregarAlCarrito = function(id_producto, nombre, precio) {

    const prod = (window.productosGlobales || []).find(p => String(p.id_producto) === String(id_producto))
          || (window.destacadosUTP || []).find(p => String(p.id_producto) === String(id_producto));
    const esExterno = prod?.tipo_tienda === 'externo';
    const idTienda = prod?.id_tienda ?? null;

    if (cart.length > 0) {
        const primero = cart[0];
        let motivo = null;
        if (!!primero.externo !== esExterno) {
            motivo = primero.externo
                ? 'Tu carrito tiene productos de un local externo. Publica o vacía ese pedido antes de pedir del campus.'
                : 'Tu carrito tiene productos del campus. Publica o vacía ese pedido antes de pedir en un local externo.';
        } else if (esExterno && primero.id_tienda !== idTienda) {
            motivo = 'Un pedido externo solo puede incluir un local a la vez.';
        }
        if (motivo) {
            Swal.fire({ title: 'Pedidos separados', text: motivo, icon: 'info', confirmButtonColor: '#2563eb', confirmButtonText: 'Entendido' });
            return;
        }
    }
    // Buscamos si el producto ya está en el carrito
    let item = cart.find(i => i.id === id_producto.toString());

    if (item) {
        item.qty++; // Si ya está, sumamos 1
    } else {
        // Si es nuevo, lo agregamos a la lista
        cart.push({ 
            externo: esExterno,
            id_tienda: idTienda,
            id: id_producto.toString(), 
            category: typeof currentProductCategory !== 'undefined' ? currentProductCategory : 'general', 
            name: nombre, 
            price: parseFloat(precio), 
            qty: 1 
        });
    }

    // Actualizamos la barra negra del carrito
    if (typeof updateCartUI === 'function') {
        updateCartUI();
    }
};

// ================= ANULAR PEDIDO Y LIBERAR PARA OTRO RUNNER =================
window.anularPedido = async function(id_pedido) {
    const confirmacion = await Swal.fire({
        title: '¿Abandonar entrega?',
        text: '¿Estás seguro de que deseas abandonar esta entrega? Esto liberará el pedido para que otro Runner lo tome.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Sí, abandonar',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    try {
        const respuesta = await fetch(`/api/pedidos/${id_pedido}/anular`, {
            method: 'PUT'
        });
        const resultado = await respuesta.json();

        if (resultado.success) {
            Swal.fire({
                title: 'Entrega liberada',
                text: 'El pedido ha vuelto a la lista disponible para otros Runners.',
                icon: 'info',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            
            if (typeof cargarEntregasActivas === 'function') cargarEntregasActivas(); 
            if (typeof cargarPedidosPendientes === 'function') cargarPedidosPendientes(); 
        } else {
            Swal.fire({
                title: 'Error',
                text: resultado.error || 'No se pudo liberar el pedido.',
                icon: 'error',
                confirmButtonColor: '#2563eb'
            });
        }
    } catch (error) {
        console.error("Error al anular:", error);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un problema al intentar anular la entrega.',
            icon: 'error',
            confirmButtonColor: '#2563eb'
        });
    }
};

// ================= BOTONES DEL MODAL DE CANCELACIÓN =================
window.cerrarModalCancelacion = function() {
    const modal = document.getElementById('modal-cancelacion');
    if (modal) {
        modal.classList.add('hidden');
        
        // Volvemos a mostrar el botón para cuando el modal se vuelva a usar
        const btnRepublicar = document.getElementById('republicar-btn') || modal.querySelector('button[onclick*="republicar"]');
        if (btnRepublicar) btnRepublicar.classList.remove('hidden');
    }
    
    // Refrescamos los pedidos del alumno
    if (typeof cargarMisPedidos === 'function') {
        cargarMisPedidos();
    }
};

// ================= BOTÓN: SÍ, PUBLICAR DE NUEVO =================
window.republicarPedido = async function() {
    if (!window.pedidoCanceladoTemporal) return;

    try {
        // Llamamos a la ruta clonadora de tu servidor (backend)
        const respuesta = await fetch(`/api/pedidos/${window.pedidoCanceladoTemporal}/republicar`, {
            method: 'POST'
        });
        
        const resultado = await respuesta.json();

        if (resultado.success) {
            Swal.fire({
                title: '¡Pedido republicado!',
                text: 'Buscando un nuevo Runner cercano...',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });

            if (typeof cerrarModalCancelacion === 'function') {
                cerrarModalCancelacion();
            }
            
            // Refresca la vista si tienes esta función
            if (typeof cargarMisPedidos === 'function') cargarMisPedidos();
        } else {
            Swal.fire({
                title: 'No se pudo republicar',
                text: resultado.error || 'Ocurrió un error al intentar republicar el pedido.',
                icon: 'error',
                confirmButtonColor: '#2563eb'
            });
        }
    } catch (error) {
        console.error("Error al republicar:", error);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Hubo un error de conexión al intentar republicar.',
            icon: 'error',
            confirmButtonColor: '#2563eb'
        });
    }
};
// ==========================================
// ALTERNAR ENTRE LOGIN Y REGISTRO
// ==========================================
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const showRegisterBtn = document.getElementById('show-register-btn');
const showLoginBtn = document.getElementById('show-login-btn');

if (showRegisterBtn && showLoginBtn) {
    // Cuando tocan "Regístrate aquí"
    showRegisterBtn.addEventListener('click', () => {
        loginForm.classList.add('hidden');
        registerForm.classList.remove('hidden');
    });

    // Cuando tocan "Inicia sesión"
    showLoginBtn.addEventListener('click', () => {
        registerForm.classList.add('hidden');
        loginForm.classList.remove('hidden');
    });
}

// ==========================================
// AUTOCOMPLETADO DE CÓDIGO (FASE 1)
// ==========================================
const inputRegistroCodigo = document.getElementById('register-codigo');

if (inputRegistroCodigo) {
    inputRegistroCodigo.addEventListener('input', (e) => {
        // Obtenemos lo que escribe, quitamos espacios y lo hacemos mayúscula
        let codigo = e.target.value.trim().toUpperCase();
        
        // Si empieza a escribir un número, le forzamos la "U" al inicio
        if (codigo.length > 0 && !codigo.startsWith('U')) {
            codigo = 'U' + codigo;
        }
        
        // Actualizamos el input visualmente
        e.target.value = codigo; 
    });
}

// =================================================================
// VIGILANTE SILENCIOSO: DETECTAR ESTADOS Y CANCELACIONES / ENTREGAS
// =================================================================
let cantidadMisionesAnterior = -1; // Para evitar que la pantalla del Runner parpadee

// ===== TARJETA "PEDIDO ASIGNADO" =====
function nombreCorto(completo) {
    const p = (completo || '').trim().split(/\s+/).filter(Boolean);
    if (p.length >= 4) return `${p[0]} ${p[2]}`;   // 2 nombres + 2 apellidos → 1er nombre + 1er apellido
    if (p.length >= 2) return `${p[0]} ${p[1]}`;
    return p[0] || 'Tu compañero';
}

function pintarTarjetaAsignada(pedido, totalActivos) {
    const caja     = document.getElementById('inicio-order-status');
    const avatar   = document.getElementById('inicio-order-avatar');
    const nombre   = document.getElementById('inicio-order-runner-nombre');
    const detalle  = document.getElementById('inicio-order-status-text');
    const etiqueta = document.getElementById('inicio-order-etiqueta-texto');
    if (!caja || !avatar || !nombre || !detalle || !etiqueta) return;

    let clave, html, textoNombre, textoDetalle, textoEtiqueta;

    if (totalActivos > 1) {
        clave = 'multiples';
        html = '<i data-lucide="package" class="w-5 h-5"></i>';
        textoEtiqueta = 'En curso';
        textoNombre = `${totalActivos} pedidos activos`;
        textoDetalle = 'Revisa cada uno en la pestaña Pedidos';
    } else {
        const completo = (pedido.nombre_runner || '').trim() || 'Tu compañero';
        const corto = nombreCorto(completo);   // solo para las iniciales
        const foto = (pedido.runner_foto || '').trim();
        const iniciales = corto.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

        clave = foto ? `foto:${foto}` : `ini:${iniciales}`;
        html = foto
            ? `<img src="${foto}" alt="${completo}" class="w-full h-full object-cover">`
            : iniciales;
        textoEtiqueta = 'Tu Runner · En camino';
        textoNombre = completo;   // nombre completo
        textoDetalle = pedido.ubicacion_entrega || 'Entrega en camino';
    }

    // El avatar solo se redibuja si cambió (el vigilante corre cada 1.5 s)
    if (avatar.dataset.clave !== clave) {
        avatar.innerHTML = html;
        avatar.dataset.clave = clave;
        if (clave === 'multiples' && window.lucide) lucide.createIcons();
    }
    etiqueta.textContent = textoEtiqueta;
    nombre.textContent = textoNombre;
    detalle.textContent = textoDetalle;
    caja.classList.remove('hidden');
}

setInterval(async () => {
    const userStr = sessionStorage.getItem('usuario');
    if (!userStr) return;
    const userData = JSON.parse(userStr);
    if (userData.id_rol === 3) return;

// 🚨 VERIFICACIÓN DE SEGURIDAD EN TIEMPO REAL
try {
    const resEstado = await fetch(`/api/usuarios/estado/${userData.id_usuario}`);
    if (resEstado.ok) {
        const dataEstado = await resEstado.json();

        // A. Si la cuenta fue bloqueada por completo (Login suspendido)
        if (dataEstado.blocked) {
            sessionStorage.clear();
            localStorage.clear();
            Swal.fire({
                title: 'Cuenta suspendida',
                text: 'Tu cuenta ha sido suspendida por un administrador.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            }).then(() => { window.location.reload(); });
            return;
        }

        // B. Si el admin le quitó el beneficio de Runner mientras estaba activo
        if (userData.id_rol === 2 && dataEstado.id_rol === 1) {
            userData.id_rol = 1;
            userData.bloqueado_runner = true;
            sessionStorage.setItem('usuario', JSON.stringify(userData));
            localStorage.setItem('usuario', JSON.stringify(userData));

            // Notificamos sin cerrar sesión y cambiamos la vista a Alumno
            Swal.fire({
                title: 'Acceso a Runner revocado',
                text: 'Un administrador ha revocado tus permisos de Runner. Podrás seguir usando la app como alumno normalmente.',
                icon: 'warning',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Entendido'
            }).then(() => {
                if (typeof setActiveRole === 'function') {
                    setActiveRole('alumno');
                }
                if (typeof aplicarEstadoRunner === 'function') {
                    aplicarEstadoRunner();
                }
            });
            return;
        }

        // C. Sincronización continua de roles y estados
        if (userData.id_rol !== dataEstado.id_rol || userData.bloqueado_runner !== dataEstado.bloqueado_runner) {
            userData.id_rol = dataEstado.id_rol;
            userData.bloqueado_runner = dataEstado.bloqueado_runner;
            sessionStorage.setItem('usuario', JSON.stringify(userData));
            localStorage.setItem('usuario', JSON.stringify(userData));

            if (typeof aplicarEstadoRunner === 'function') {
                aplicarEstadoRunner();
            }
        }
    }
} catch (e) {
    // Silencioso
}
    // 1. === VIGILANTE PARA EL RUNNER (¡NUEVO!) ===
    if (typeof activeRole !== 'undefined' && activeRole === 'runner') {
        try {
            // Revisamos silenciosamente si hay pedidos nuevos en la base de datos
            const resPedidos = await fetch('/api/pedidos');
            if (resPedidos.ok) {
                const pedidosNuevos = await resPedidos.json();
                
                // Solo recargamos la pantalla si hay más o menos pedidos que antes
                if (pedidosNuevos.length !== cantidadMisionesAnterior) {
                    cantidadMisionesAnterior = pedidosNuevos.length;
                    if (typeof cargarPedidosPendientes === 'function') cargarPedidosPendientes();
                }
            }
            
            // También mantenemos actualizadas las entregas en curso
            if (typeof cargarEntregasActivas === 'function') cargarEntregasActivas();
        } catch (error) {
            // Silencioso
        }
        return; // Cortamos aquí para que no ejecute la revisión del alumno
    }

    // 2. === VIGILANTE PARA EL ALUMNO (El que ya tenías) ===
    if (typeof activeRole !== 'undefined' && activeRole !== 'alumno') return;

    try {
        const respuesta = await fetch(`/api/pedidos/cliente/${userData.id_usuario}`);
        if (!respuesta.ok) return;
        const pedidosActuales = await respuesta.json();

        // 1. === LÓGICA DE LOS RECUADROS AZULES (CASOS A, B y C) ===
        const pedidosActivos = pedidosActuales.filter(p => p.estado === 'Pendiente' || p.estado === 'En Camino');
        
        const recuadroAsignado = document.getElementById("inicio-order-status");
        const textoRecuadro = document.getElementById("inicio-order-status-text");
        const recuadroBuscando = document.getElementById("searching-box");

        if (pedidosActivos.length > 1) {
            if (recuadroBuscando) { recuadroBuscando.classList.add("hidden"); recuadroBuscando.classList.remove("flex"); }
            pintarTarjetaAsignada(null, pedidosActivos.length);
        } else if (pedidosActivos.length === 1) {
            const pedidoUnico = pedidosActivos[0];
            if (pedidoUnico.estado === 'En Camino') {
                if (recuadroBuscando) { recuadroBuscando.classList.add("hidden"); recuadroBuscando.classList.remove("flex"); }
                pintarTarjetaAsignada(pedidoUnico, 1);
            } else if (pedidoUnico.estado === 'Pendiente') {
                if (recuadroAsignado) recuadroAsignado.classList.add("hidden");
                if (recuadroBuscando) { recuadroBuscando.classList.remove("hidden"); recuadroBuscando.classList.add("flex"); }

                const detalleBusqueda = document.getElementById('searching-box-detalle');
    if (detalleBusqueda) detalleBusqueda.textContent = `Pedido #${pedidoUnico.id_pedido} · ${pedidoUnico.ubicacion_entrega || 'Entrega por acordar'}`;
            }
        } else {
            if (recuadroAsignado) recuadroAsignado.classList.add("hidden");
            if (recuadroBuscando) { recuadroBuscando.classList.add("hidden"); recuadroBuscando.classList.remove("flex"); }
        }

        // 2. === LÓGICA DE EVENTOS AUTOMÁTICOS (CANCELACIÓN, CALIFICACIÓN Y ASIGNACIÓN) ===
        if (window.memoriaPedidosAlumno) {
            pedidosActuales.forEach(pedidoHoy => {
                const pedidoAyer = window.memoriaPedidosAlumno.find(p => p.id_pedido === pedidoHoy.id_pedido);
                
                if (pedidoAyer) {
                    // CASO C (¡NUEVO!): El pedido estaba "Pendiente" y ahora está "En Camino" (¡Un runner lo aceptó!)
                    if (pedidoAyer.estado === 'Pendiente' && pedidoHoy.estado === 'En Camino') {
                        // Recargamos la lista de pedidos para que aparezca el nombre del Runner
                        if (typeof cargarMisPedidos === 'function') cargarMisPedidos();
                    }

                    // Lógica que ya tenías para cuando el pedido ya estaba "En Camino"
                    if (pedidoAyer.estado === 'En Camino') {
                        
                       // CASO A: El Runner abandonó o la cuenta fue restringida (El pedido ya regresó a 'Pendiente')
if (pedidoHoy.estado === 'Cancelado' && !pedidoHoy.alerta_mostrada) {
    pedidoHoy.alerta_mostrada = true; // Evitar bucle de la alerta

    Swal.fire({
        title: 'Entrega cancelada',
        text: 'Tu Runner canceló la entrega. ¿Deseas volver a publicar tu pedido para que otro Runner lo tome?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#dc2626',
        confirmButtonText: 'Sí, volver a pedir',
        cancelButtonText: 'No, gracias',
        allowOutsideClick: false
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                const res = await fetch(`/api/pedidos/${pedidoHoy.id_pedido}/republicar`, {
                    method: 'PUT'
                });
                if (res.ok) {
                    Swal.fire({
                        title: '¡Pedido republicado!',
                        text: 'Buscando un nuevo Runner cercano...',
                        icon: 'success',
                        confirmButtonColor: '#2563eb'
                    });
                    if (typeof cargarMisPedidos === 'function') cargarMisPedidos();
                    if (typeof cargarPedidosPendientes === 'function') cargarPedidosPendientes();
                }
            } catch (err) {
                console.error("Error al republicar:", err);
            }
        } else {
            try {
                await fetch(`/api/pedidos/${pedidoHoy.id_pedido}/cancelar-definitivo`, {
                    method: 'PUT'
                });
                Swal.fire({
                    title: 'Pedido cancelado',
                    text: 'Tu pedido ha sido cancelado definitivamente.',
                    icon: 'info',
                    confirmButtonColor: '#2563eb'
                });
                if (typeof cargarMisPedidos === 'function') cargarMisPedidos();
            } catch (err) {
                console.error("Error al cancelar definitivo:", err);
            }
        }
    });
}
                        
                        // CASO B: El Runner ENTREGÓ el pedido
                        if (pedidoHoy.estado === 'Entregado') {
                            // Disparamos el modal de estrellas en la cara del alumno automáticamente
                            if (typeof window.abrirModalCalificacion === 'function') {
                                window.abrirModalCalificacion(pedidoHoy.id_pedido, pedidoHoy.id_runner, pedidoHoy.nombre_runner);
                            }
                            // Limpiamos los pedidos activos para que la tarjeta desaparezca
                            if (typeof cargarMisPedidos === 'function') cargarMisPedidos();
                        }
                    }
                }
            });
        }
        window.memoriaPedidosAlumno = pedidosActuales;

    } catch (error) {
        // Silencioso para no ensuciar la consola
    }
}, 1500);

// =================================================================
// --- NUEVAS FUNCIONES: DIRECTORIO DE TIENDAS PARA EL RUNNER ---
// =================================================================

function cambiarVistaRunner(vista) {
    const botones = {
        disponibles: document.getElementById('btn-tab-pedidos'),
        activos: document.getElementById('btn-tab-activos'),
        tiendas: document.getElementById('btn-tab-tiendas')
    };
    const contenedores = {
        disponibles: document.getElementById('runner-disponibles'),
        activos: document.getElementById('runner-entregas'),
        tiendas: document.getElementById('runner-tiendas')
    };
    if (!botones.disponibles || !botones.tiendas || !contenedores[vista]) return;

    const clsOn  = "runner-subtab py-2 px-2 rounded-full text-xs font-bold transition-all bg-white text-emerald-800 shadow-sm";
    const clsOff = "runner-subtab py-2 px-2 rounded-full text-xs font-bold transition-all bg-transparent text-white hover:bg-white/10";

    Object.keys(botones).forEach(k => {
        if (botones[k]) botones[k].className = (k === vista) ? clsOn : clsOff;
        if (contenedores[k]) contenedores[k].classList.toggle('hidden', k !== vista);
    });

    if (vista === 'activos' && typeof cargarEntregasActivas === 'function') cargarEntregasActivas();
    if (vista === 'tiendas') cargarDirectorioTiendas();
}
window.cambiarVistaRunner = cambiarVistaRunner;

// ===== DIRECTORIO DE TIENDAS (torres SVG clicables) =====
window.torreDirectorioActiva = null;

function infoPisoDirectorio(ubicacion) {
    const u = (ubicacion || '').toLowerCase();
    const num = (u.match(/\d+/) || ['1'])[0];
    if (u.includes('sótano') || u.includes('sotano'))
        return { code: 'S' + num, label: 'Sótano ' + num, nivel: -Number(num), color: '#1e3a5f' };
    if (u.includes('azotea'))
        return { code: 'AZ', label: 'Azotea', nivel: 100, color: '#b4532a' };
    if (u.includes('patio'))
        return { code: 'PA', label: 'Patio', nivel: 0, color: '#5f7a52' };
    const p = u.match(/piso\s*(\d+)/);
    if (p)
        return { code: 'P' + p[1], label: 'Piso ' + p[1], nivel: Number(p[1]), color: '#c8962e' };
    return { code: '•', label: (ubicacion || 'Otra ubicación').replace(/\s*[-–•]\s*Torre\s*[AB]\s*$/i, ''), nivel: -99, color: '#475569' };
}

// Ilustración: dos torres unidas por un puente (viewBox 360 x 380)
function svgTorresDirectorio(activa) {
    const torre = (letra, x) => {
        const on = activa === letra;
        const trazo = on ? '#059669' : '#334155';
        const relleno = on ? '#d1fae5' : '#ffffff';
        const colorLetra = on ? '#059669' : (activa === null ? '#0f766e' : '#94a3b8');
        const cx = x + 65;
        return `
            <g data-torre="${letra}" onclick="seleccionarTorreDirectorio('${letra}')" style="cursor:pointer" role="button" aria-label="Entrar a la Torre ${letra}">
                <rect class="cuerpo" x="${x}" y="30" width="130" height="320" rx="4" fill="${relleno}" stroke="${trazo}" stroke-width="2"/>
                <line x1="${x}" y1="64" x2="${x + 130}" y2="64" stroke="${trazo}" stroke-width="1.5"/>
                <text x="${cx}" y="53" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="20" font-weight="700" fill="${trazo}">UTP</text>
                <g stroke="${trazo}" stroke-width="1.4">
                    <line x1="${x + 34}" y1="70" x2="${x + 34}" y2="80"/>
                    <line x1="${x + 65}" y1="70" x2="${x + 65}" y2="80"/>
                    <line x1="${x + 96}" y1="70" x2="${x + 96}" y2="80"/>
                    <line x1="${x + 18}" y1="88" x2="${x + 112}" y2="88"/>
                    <line x1="${x + 18}" y1="102" x2="${x + 112}" y2="102"/>
                    <line x1="${x + 18}" y1="288" x2="${x + 112}" y2="288"/>
                </g>
                <text x="${cx}" y="224" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="78" font-weight="800" fill="${colorLetra}">${letra}</text>
                <rect class="puerta" x="${x + 48}" y="306" width="34" height="44" rx="2" fill="#ffffff" stroke="${trazo}" stroke-width="1.8"/>
                <line x1="${cx}" y1="306" x2="${cx}" y2="350" stroke="${trazo}" stroke-width="1.4"/>
                <circle cx="${cx - 5}" cy="330" r="1.6" fill="${trazo}"/>
                <circle cx="${cx + 5}" cy="330" r="1.6" fill="${trazo}"/>
            </g>`;
    };

    const arbol = (cx) => `
        <g stroke="#334155" stroke-width="1.3" fill="#ffffff">
            <ellipse cx="${cx}" cy="328" rx="9" ry="14"/>
            <line x1="${cx}" y1="342" x2="${cx}" y2="350"/>
        </g>`;

    const persona = (cx) => `
        <g stroke="#334155" stroke-width="1.3" fill="#ffffff" stroke-linecap="round">
            <circle cx="${cx}" cy="333" r="2.6"/>
            <line x1="${cx}" y1="336" x2="${cx}" y2="343"/>
            <line x1="${cx}" y1="343" x2="${cx - 2.5}" y2="350"/>
            <line x1="${cx}" y1="343" x2="${cx + 2.5}" y2="350"/>
        </g>`;

    // Puente entre torres
    let ticks = '';
    for (let i = 1; i <= 5; i++) ticks += `<line x1="${156 + i * 8}" y1="150" x2="${156 + i * 8}" y2="176" stroke="#334155" stroke-width="1"/>`;

    return `
        <rect x="156" y="150" width="48" height="26" fill="#ffffff" stroke="#334155" stroke-width="1.6"/>
        ${ticks}
        ${torre('A', 26)}
        ${torre('B', 204)}
        <line x1="6" y1="350" x2="354" y2="350" stroke="#334155" stroke-width="1.6"/>
        ${arbol(12)} ${arbol(166)} ${arbol(194)} ${arbol(347)}
        ${persona(180)}
    `;
}

// ===== ANIMACIÓN Y VISTAS DEL DIRECTORIO =====
const ZOOM_PUERTA = 9; // cuánto se acerca a la puerta

function animarDirectorio(el, fotogramas, opciones) {
    if (!el || !el.animate) return Promise.resolve();
    const reducir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const anim = el.animate(fotogramas, {
        ...opciones,
        duration: reducir ? 0 : opciones.duration,
        delay: reducir ? 0 : (opciones.delay || 0)
    });
    return anim.finished.catch(() => {});
}

// Transformación que lleva la puerta de la torre al centro de la escena
function transformPuerta(svg, torre, escala) {
    const W = svg.clientWidth, H = svg.clientHeight;
    const cx = (torre === 'B' ? 269 : 91) / 360 * W;   // centro de la puerta (x)
    const cy = 328 / 380 * H;                          // centro de la puerta (y)
    return `translate(${W / 2 - escala * cx}px, ${H / 2 - escala * cy}px) scale(${escala})`;
}

// Escena con las dos torres
function htmlEscenaDirectorio() {
    return `
        <div id="escena-directorio" style="grid-area:1/1" class="overflow-hidden bg-gradient-to-b from-sky-50 to-white rounded-3xl border border-slate-100 shadow-sm">
            <div class="px-5 pt-4 pb-1">
                <h2 class="text-[14px] font-bold text-slate-800">Directorio del campus</h2>
                <p class="text-[11.5px] text-slate-400">Toca una torre para entrar</p>
            </div>
            <svg id="svg-torres-directorio" viewBox="0 0 360 380" class="w-full h-auto block select-none" style="-webkit-tap-highlight-color:transparent" role="img" aria-label="Torres A y B del campus">
                ${svgTorresDirectorio(null)}
            </svg>
        </div>`;
}

// Tiendas fuera del campus (tienen su propio mapa): no van en el directorio de torres
function esTiendaExterior(t) {
    const texto = `${t.nombre || ''} ${t.ubicacion || ''}`.toLowerCase();
    return t.es_exterior === true
        || String(t.tipo || '').toLowerCase() === 'exterior'
        || texto.includes('exterior')
        || texto.includes('cerca de la utp');
}

// Lista de tiendas de una torre
function htmlTiendasDirectorio(activa) {
    const tiendas = window._tiendasDirectorio || [];
    const esB = (t) => t.nombre.includes('(Torre B)');
    const lista = tiendas
    .filter(t => !esTiendaExterior(t))
    .filter(t => activa === 'B' ? esB(t) : !esB(t));

    const grupos = {};
    lista.forEach(tienda => {
        const piso = infoPisoDirectorio(tienda.ubicacion);
        if (!grupos[piso.label]) grupos[piso.label] = { piso, tiendas: [] };
        grupos[piso.label].tiendas.push(tienda);
    });
    const pisos = Object.values(grupos).sort((a, b) => b.piso.nivel - a.piso.nivel);

    const filasPisos = pisos.map((g, idx) => {
        const ultimo = idx === pisos.length - 1;
        const filasTiendas = g.tiendas.map(tienda => {
            const nombre = tienda.nombre.replace(/\s*\(Torre B\)/, '');
            const stock = esB(tienda)
                ? `<span class="inline-block mt-1 text-[9px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded uppercase tracking-wide border border-amber-100">Stock limitado</span>`
                : '';
            return `
                <div class="flex items-center gap-3 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 mb-1.5">
                    <div class="w-9 h-9 rounded-lg bg-white border border-slate-100 shadow-sm flex items-center justify-center shrink-0 text-lg">🏪</div>
                    <div class="min-w-0 flex-1">
                        <h3 class="text-[13.5px] font-bold text-slate-800 leading-tight">${nombre}</h3>
                        ${stock}
                    </div>
                </div>`;
        }).join('');

        return `
            <div class="flex gap-3">
                <div class="flex flex-col items-center">
                    <div class="w-9 h-9 rounded-full flex items-center justify-center text-white font-display font-bold text-[11px] shadow-sm shrink-0" style="background:${g.piso.color}">${g.piso.code}</div>
                    ${ultimo ? '' : '<div class="flex-1 w-0.5 bg-slate-200 rounded my-1"></div>'}
                </div>
                <div class="flex-1 min-w-0 ${ultimo ? 'pb-1' : 'pb-3'}">
                    <p class="h-9 flex items-center text-[10.5px] font-bold uppercase tracking-wider text-slate-400">${g.piso.label}</p>
                    ${filasTiendas}
                </div>
            </div>`;
    }).join('');

    const n = lista.length;

    return `
        <section id="directorio-interior" style="grid-area:1/1" class="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden self-start">
            <div class="flex items-center gap-3 px-4 py-3 border-b border-slate-50">
                <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white flex items-center justify-center font-display font-extrabold text-base">${activa}</div>
                <div class="flex-1 min-w-0">
                    <p class="font-display font-bold text-[14px] text-slate-800 leading-tight">Torre ${activa}</p>
                    <p class="text-[11px] text-slate-400">${n} ${n === 1 ? 'tienda' : 'tiendas'} · ${pisos.length} ${pisos.length === 1 ? 'piso' : 'pisos'}</p>
                </div>
                <button type="button" onclick="volverATorresDirectorio()" aria-label="Volver a las torres"
                    class="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 active:scale-95 px-3 py-1.5 rounded-full transition">
                    <svg viewBox="0 0 24 24" class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
                    Torres
                </button>
            </div>
            <div class="px-4 pt-4 pb-2">
                ${filasPisos || '<p class="text-[12.5px] text-slate-400 text-center py-6">No hay tiendas en esta torre.</p>'}
            </div>
        </section>`;
}

// Dibuja la vista que corresponda (sin animación)
function dibujarDirectorio() {
    const contenedor = document.getElementById('runner-tiendas');
    window._animandoDirectorio = false;
    contenedor.innerHTML = `
        <div id="vista-directorio" class="grid">
            ${window.torreDirectorioActiva ? htmlTiendasDirectorio(window.torreDirectorioActiva) : htmlEscenaDirectorio()}
        </div>`;
}

// ENTRAR: zoom hacia la puerta y la lista aparece mezclándose desde dentro
window.seleccionarTorreDirectorio = async function (torre) {
    if (window._animandoDirectorio) return;
    const vista = document.getElementById('vista-directorio');
    const escena = document.getElementById('escena-directorio');
    const svg = document.getElementById('svg-torres-directorio');
    if (!vista || !escena || !svg) return;
    window._animandoDirectorio = true;
    window.torreDirectorioActiva = torre;

    // Se ilumina la torre y su puerta
    const g = svg.querySelector(`[data-torre="${torre}"]`);
    g.querySelector('.cuerpo').setAttribute('fill', '#d1fae5');
    g.querySelector('.cuerpo').setAttribute('stroke', '#059669');
    g.querySelector('.puerta').setAttribute('fill', '#059669');

    // La lista ya está debajo, lista para mezclarse
    vista.insertAdjacentHTML('beforeend', htmlTiendasDirectorio(torre));
    const interior = document.getElementById('directorio-interior');

    svg.style.transformOrigin = '0 0';
    await Promise.all([
        animarDirectorio(svg, [
            { transform: 'translate(0px, 0px) scale(1)' },
            { transform: transformPuerta(svg, torre, ZOOM_PUERTA) }
        ], { duration: 900, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' }),
        animarDirectorio(escena, [
            { opacity: 1 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }
        ], { duration: 900, fill: 'forwards' }),
        animarDirectorio(interior, [
            { opacity: 0, transform: 'scale(0.92)' },
            { opacity: 1, transform: 'scale(1)' }
        ], { duration: 450, delay: 480, easing: 'ease-out', fill: 'both' })
    ]);

    escena.remove();
    window._animandoDirectorio = false;
};

// SALIR: la lista se desvanece y la cámara se aleja de la puerta
window.volverATorresDirectorio = async function () {
    if (window._animandoDirectorio) return;
    const vista = document.getElementById('vista-directorio');
    const interior = document.getElementById('directorio-interior');
    if (!vista || !interior) return;
    window._animandoDirectorio = true;

    const previa = window.torreDirectorioActiva;
    window.torreDirectorioActiva = null;

    vista.insertAdjacentHTML('afterbegin', htmlEscenaDirectorio());
    const escena = document.getElementById('escena-directorio');
    const svg = document.getElementById('svg-torres-directorio');
    svg.style.transformOrigin = '0 0';

    await Promise.all([
        animarDirectorio(interior, [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(0.92)' }
        ], { duration: 350, easing: 'ease-in', fill: 'forwards' }),
        animarDirectorio(escena, [{ opacity: 0 }, { opacity: 1 }],
            { duration: 400, fill: 'both' }),
        animarDirectorio(svg, [
            { transform: transformPuerta(svg, previa, ZOOM_PUERTA) },
            { transform: 'translate(0px, 0px) scale(1)' }
        ], { duration: 750, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', fill: 'both' })
    ]);

    interior.remove();
    window._animandoDirectorio = false;
};

async function cargarDirectorioTiendas() {
    const contenedor = document.getElementById('runner-tiendas');

    // Si ya se cargaron, no se vuelve a pedir al servidor
    if (window._tiendasDirectorio) {
        window.torreDirectorioActiva = null;
        dibujarDirectorio();
        return;
    }

    try {
        const respuesta = await fetch('/api/tiendas', { headers: { 'ngrok-skip-browser-warning': 'true' } });
        const tiendas = await respuesta.json();

        if (tiendas.length === 0) {
            contenedor.innerHTML = '<p class="text-[12.5px] text-slate-400 text-center py-8">No hay tiendas registradas.</p>';
            return;
        }

        window._tiendasDirectorio = tiendas;
        dibujarDirectorio();

    } catch (error) {
        console.error("Error al cargar tiendas:", error);
        contenedor.innerHTML = '<p class="text-[12.5px] text-red-500 text-center py-8">Error al conectar con el servidor.</p>';
    }
}

// --- NUEVA FUNCIÓN: Cancelar pedido desde la vista del Alumno ---
async function cancelarPedidoAlumno(idPedido) {
    // 1. Confirmación interactiva con SweetAlert2 para evitar toques accidentales
    const confirmacion = await Swal.fire({
        title: '¿Cancelar pedido?',
        text: '¿Estás seguro de que deseas cancelar este pedido?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444', // Rojo de advertencia
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Sí, cancelar',
        cancelButtonText: 'No'
    });

    if (!confirmacion.isConfirmed) {
        return; 
    }

    try {
        const respuesta = await fetch(`/api/pedidos/${idPedido}/cancelar`, {
            method: 'PUT'
        });

        const data = await respuesta.json();

        if (respuesta.ok) {
            Swal.fire({
                title: 'Pedido cancelado',
                text: 'Tu pedido ha sido cancelado con éxito.',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });

            // Recargamos la lista de pedidos del alumno para que desaparezca
            if (typeof cargarMisPedidos === 'function') {
                cargarMisPedidos(); 
            }
        } else {
            // Si el backend responde con error (ej. ya fue aceptado)
            Swal.fire({
                title: 'No se pudo cancelar',
                text: data.error || 'El pedido no se puede cancelar en su estado actual.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Entendido'
            });
        }
    } catch (error) {
        console.error("Error al cancelar:", error);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un error al intentar conectarse con el servidor.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
}

// --- LÓGICA DEL CHECKBOX Y ACTIVACIÓN DEL MODO RUNNER ---
const runnerCheckbox = document.getElementById('runner-terms-checkbox');
const activateRunnerBtn = document.getElementById('activate-runner-btn');

// --- CONFETI DENTRO DE LA PANTALLA DE ACTIVACIÓN ---
function lanzarConfetiRunner() {
    const canvas = document.getElementById('runner-confetti');
    if (!canvas || typeof confetti !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const lanzar = confetti.create(canvas, { resize: true, useWorker: false });
    const colores = ['#10b981', '#34d399', '#059669', '#14b8a6', '#fcd34d', '#ffffff'];

    // Dos cañones laterales
    lanzar({ particleCount: 70, angle: 60,  spread: 65, startVelocity: 55, origin: { x: 0, y: 0.85 }, colors: colores });
    lanzar({ particleCount: 70, angle: 120, spread: 65, startVelocity: 55, origin: { x: 1, y: 0.85 }, colors: colores });

    // Lluvia desde arriba durante ~1.8 s
    const fin = Date.now() + 1800;
    (function lluvia() {
        lanzar({ particleCount: 3, angle: 90, spread: 120, startVelocity: 18, gravity: 0.9, ticks: 200,
                 origin: { x: Math.random(), y: -0.05 }, colors: colores });
        if (Date.now() < fin) requestAnimationFrame(lluvia);
    })();
}

// Muestra el estado de éxito + confeti y se resuelve cuando termina
function mostrarExitoRunner() {
    return new Promise((resolve) => {
        const modal = document.getElementById('postular-runner');
        const exito = document.getElementById('runner-exito');
        if (!modal || !exito) return resolve();

        modal.scrollTo(0, 0);
        modal.style.overflow = 'hidden';
        exito.classList.remove('hidden');
        exito.style.display = 'flex';
        if (window.lucide) lucide.createIcons();
        lanzarConfetiRunner();

        setTimeout(() => {
            modal.classList.add('hidden');
            modal.style.display = 'none';
            modal.style.overflow = '';
            exito.classList.add('hidden');
            exito.style.display = '';
            resolve();
        }, 2600);   // duración de la celebración
    });
}

// 1. FUNCIÓN PARA LEER TU BASE DE DATOS REAL Y APLICAR CAMBIOS
function aplicarEstadoRunner() {
    const botonAbrirPostulacion = document.getElementById('btn-abrir-postulacion');
    const tabRunner = document.getElementById('role-btn-runner');

    const userStr = sessionStorage.getItem('usuario');
    if (!userStr) return;

    const userData = JSON.parse(userStr);

    // CASO A: Si el usuario fue bloqueado explícitamente por un administrador
    if (userData.bloqueado_runner === true) {
        if (botonAbrirPostulacion) {
            botonAbrirPostulacion.disabled = true;
            botonAbrirPostulacion.removeAttribute('onclick');
            botonAbrirPostulacion.innerHTML = '<i data-lucide="lock" class="w-5 h-5"></i> Acceso restringido por Admin';
            botonAbrirPostulacion.className = 'w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-emerald-50/90 border border-emerald-200/80 cursor-default !mb-0';
        }
        if (tabRunner) {
            tabRunner.disabled = true;
            tabRunner.classList.add('opacity-50', 'cursor-not-allowed');
        }
        if (window.lucide) lucide.createIcons();
        return;
    }
    
    // CASO B: Si el usuario ya es Runner oficial (id_rol === 2)
    if (userData.id_rol === 2) { 
        if (botonAbrirPostulacion) {
            botonAbrirPostulacion.disabled = true;
            botonAbrirPostulacion.removeAttribute('onclick');
            botonAbrirPostulacion.className = 'w-full flex items-center gap-3 p-3.5 rounded-2xl bg-white border border-slate-100 shadow-2xs cursor-default';
            botonAbrirPostulacion.innerHTML = `
                <div class="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <i data-lucide="zap" class="w-4 h-4 fill-emerald-600 animate-pulse"></i>
                </div>
                <div class="text-left min-w-0">
                    <p class="text-[12.5px] font-bold text-slate-900 leading-tight">Runner Verificado</p>
                    <p class="text-[11px] text-slate-500 font-medium leading-snug mt-0.5">Habilitado para aceptar pedidos en campus y locales cercanos</p>
                </div>
            `;
        }
        
        if (tabRunner) {
            tabRunner.disabled = false;
            tabRunner.innerHTML = 'Runner';
            tabRunner.classList.remove('opacity-50', 'cursor-not-allowed');
        }
        if (window.lucide) lucide.createIcons();
        return;
    }

        // CASO C: Si es un alumno normal que aún no se ha postulado
    if (botonAbrirPostulacion) {
        botonAbrirPostulacion.disabled = false;
        botonAbrirPostulacion.setAttribute('onclick', "document.getElementById('postular-runner').classList.remove('hidden'); document.getElementById('postular-runner').style.display='flex';");
        botonAbrirPostulacion.className = 'relative w-full overflow-hidden rounded-3xl p-4 text-left text-white bg-gradient-to-br from-blue-600 via-blue-500 to-cyan-500 shadow-[0_12px_28px_-10px_rgba(37,99,235,0.65)] active:scale-[0.98] transition-transform';
        botonAbrirPostulacion.innerHTML = `
            <span class="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/20 blur-2xl pointer-events-none"></span>
            <span class="absolute -left-8 -bottom-12 w-32 h-32 rounded-full bg-cyan-300/25 blur-2xl pointer-events-none"></span>
            <i class="ti ti-walk runner-cta-bici absolute -right-2 bottom-10 w-24 h-24 text-white/[0.12] pointer-events-none"></i>

            <span class="relative flex items-center gap-3">
                <span class="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-200 to-amber-400 text-slate-900 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/30">
                    <i data-lucide="zap" class="w-6 h-6 fill-slate-900"></i>
                </span>
                <span class="min-w-0">
                    <span class="block text-[10px] font-bold tracking-[0.14em] uppercase text-cyan-100">Sé parte del equipo</span>
                    <span class="block font-display text-[18px] font-bold leading-tight mt-0.5">Conviértete en Runner</span>
                </span>
            </span>

            <span class="relative block text-[12px] text-blue-50/90 leading-snug mt-3">Gana dinero extra entregando pedidos entre tus clases.</span>

            <span class="btn-runner-cta relative flex items-center justify-center gap-2 mt-4 py-3 rounded-2xl bg-slate-900 text-white font-display font-bold text-[14px] shadow-lg shadow-slate-900/30">
                Postularme como Runner <i data-lucide="arrow-right" class="w-4 h-4 text-cyan-300"></i>
            </span>
        `;
    }
    if (tabRunner) {
        tabRunner.disabled = true;
        tabRunner.className = 'py-1.5 px-4 rounded-full text-xs font-bold transition-all text-white/90';
        tabRunner.innerHTML = '<i data-lucide="lock" class="w-3 h-3"></i> Runner';
    }
    if (window.lucide) lucide.createIcons();
}
// Hacemos que la función sea global para que otros archivos (como tu auth.js) puedan usarla
window.aplicarEstadoRunner = aplicarEstadoRunner;

// Ejecutar al cargar la página para mantener el estado si se recarga
document.addEventListener("DOMContentLoaded", aplicarEstadoRunner);
aplicarEstadoRunner();

// 2. LÓGICA DEL CHECKBOX Y BOTÓN DE ACTIVACIÓN
if (runnerCheckbox && activateRunnerBtn) {
    runnerCheckbox.addEventListener('change', (e) => {
        activateRunnerBtn.disabled = !e.target.checked;
        if (e.target.checked) {
            activateRunnerBtn.classList.remove('opacity-50', 'cursor-not-allowed');
            activateRunnerBtn.classList.add('hover:bg-emerald-700');
        } else {
            activateRunnerBtn.classList.add('opacity-50', 'cursor-not-allowed');
            activateRunnerBtn.classList.remove('hover:bg-emerald-700');
        }
    });

// 3. CONECTANDO A TU BACKEND REAL
    activateRunnerBtn.addEventListener('click', async () => {
        let token = sessionStorage.getItem('token') || localStorage.getItem('token');
        let userStr = sessionStorage.getItem('usuario') || localStorage.getItem('usuario');

        if (!userStr) {
            Swal.fire({
                title: 'Error de sesión',
                text: 'No se encontró tu sesión. Vuelve a iniciar sesión.',
                icon: 'warning',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            return;
        }

        let userData = JSON.parse(userStr);

        // 🚨 SI ESTÁ BLOQUEADO EXPLÍCITAMENTE POR ADMIN
        if (userData.bloqueado_runner === true) {
            Swal.fire({
                title: 'Acceso restringido',
                text: 'Un administrador ha revocado y restringido tu acceso para registrarte como Runner.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            return;
        }

        activateRunnerBtn.disabled = true;
        activateRunnerBtn.textContent = "Activando...";

        try {
            const respuesta = await fetch(`/api/usuarios/activar-runner`, {
                method: 'PUT',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': token ? `Bearer ${token}` : ''
                },
                body: JSON.stringify({
                    id_usuario: userData.id_usuario || userData.id
                })
            });

            const dataRespuesta = await respuesta.json();

            if (respuesta.ok && dataRespuesta.success) {
                // Actualizamos los objetos de sesión con la respuesta confirmada de la BD
                userData.id_rol = 2; 
                userData.bloqueado_runner = false;
                
                sessionStorage.setItem('usuario', JSON.stringify(userData));
                localStorage.setItem('usuario', JSON.stringify(userData));
                sessionStorage.setItem('isRunnerStatus', 'true');
                localStorage.setItem('isRunnerStatus', 'true');
                
                isRunner = true;

                // Aplicar el cambio visual por detrás (el modal lo tapa)
if (typeof aplicarEstadoRunner === 'function') {
    aplicarEstadoRunner();
}

// Celebración en la misma pantalla (sin SweetAlert)
await mostrarExitoRunner();

if (typeof setActiveRole === 'function') {
    setActiveRole('runner');
}
            } else {
                Swal.fire({
                    title: 'Error',
                    text: dataRespuesta.error || 'Error al actualizar tu perfil en el servidor.',
                    icon: 'error',
                    confirmButtonColor: '#2563eb'
                });
            }
        } catch (error) {
            console.error("Error de conexión al activar runner:", error);
            Swal.fire({
                title: 'Error de conexión',
                text: 'No se pudo conectar con el servidor.',
                icon: 'error',
                confirmButtonColor: '#2563eb'
            });
        } finally {
            // Restaurar botón siempre
            activateRunnerBtn.disabled = false;
            activateRunnerBtn.textContent = "Activar modo runner";
        }
    });
}

// CÓDIGO CORREGIDO:
async function cargarHistorialRunner() {
    try {
        // 1. Extraer la información real del usuario desde sessionStorage
        const userStr = sessionStorage.getItem('usuario');
        if (!userStr) return;
        const userData = JSON.parse(userStr);

        if (!userData || !userData.id_usuario) return;

        const res = await fetch(`/api/pedidos/historial-runner/${userData.id_usuario}`);
        if (!res.ok) throw new Error('Error al obtener el historial');

        const historial = await res.json();
        const contenedorList = document.getElementById('historial-runner-list');
        const totalGananciasEl = document.getElementById('runner-total-ganancias');

        if (!contenedorList) return;

        if (!historial || historial.length === 0) {
            contenedorList.innerHTML = `
                <div class="empty-state text-center py-8 text-slate-400 text-xs">
                    <p>Aún no tienes entregas registradas en tu historial.</p>
                </div>`;
            if (totalGananciasEl) totalGananciasEl.textContent = 'S/ 0.00';
            return;
        }

        let totalGanado = 0;
        contenedorList.innerHTML = '';

        historial.forEach(pedido => {
            const estadoLimpio = (pedido.estado || '').trim().toLowerCase();
            const esCancelado = estadoLimpio === 'cancelado';
            const tarifa = parseFloat(pedido.tarifa_entrega) || 0.00;

            if (!esCancelado) {
                totalGanado += tarifa;
            }

            const card = document.createElement('div');
            card.className = `rounded-2xl border ${esCancelado ? 'border-red-200 bg-red-50/40' : 'border-slate-100 bg-white'} p-4 mb-3 shadow-sm`;
            card.innerHTML = `
                <div class="flex items-center justify-between mb-2">
                    <span class="text-[11px] font-mono font-semibold text-slate-400">Pedido #${pedido.id_pedido}</span>
                    <span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${esCancelado ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}">
                        ${pedido.estado}
                    </span>
                </div>
                <div class="text-[12px] text-slate-700 space-y-1">
                    <p><strong>Cliente:</strong> ${pedido.nombre_cliente || 'Alumno'}</p>
                    <p><strong>Detalle:</strong> ${pedido.productos_resumen || 'Sin detalle'}</p>
                    <p><strong>Destino:</strong> ${pedido.ubicacion_entrega || 'Por acordar'}</p>
                    <p class="text-blue-600 font-mono-stat font-bold mt-2">Ganancia: S/ ${tarifa.toFixed(2)}</p>
                </div>
            `;
            contenedorList.appendChild(card);
        });

        if (totalGananciasEl) {
            totalGananciasEl.textContent = `S/ ${totalGanado.toFixed(2)}`;
        }

    } catch (error) {
        console.error("Error al cargar el historial del runner:", error);
    }
}


function togglePassword() {
    const passwordInput = document.getElementById('login-password');
    const toggleIcon = document.getElementById('toggle-icon');
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        toggleIcon.setAttribute('data-lucide', 'eye-off');
    } else {
        passwordInput.type = 'password';
        toggleIcon.setAttribute('data-lucide', 'eye');
    }
    
    lucide.createIcons();
}

// ==========================================
// LÓGICA DEL PANEL DE ADMINISTRACIÓN
// ==========================================

window.mostrarModulo = function(idModulo) {
    // Ocultar todos los módulos de la vista admin
    document.querySelectorAll('.modulo-admin').forEach(el => el.classList.add('hidden'));

    // Desactivar estilos activos en los botones
    document.querySelectorAll('.mod-btn').forEach(btn => {
        btn.classList.remove('bg-indigo-600', 'text-white');
        btn.classList.add('bg-white', 'text-slate-600');
    });

    // Mostrar el módulo seleccionado
    const modulo = document.getElementById(idModulo);
    if (modulo) modulo.classList.remove('hidden');

    // Resaltar botón activo
    const btnActivo = document.getElementById('btn-' + idModulo);
    if (btnActivo) {
        btnActivo.classList.remove('bg-white', 'text-slate-600');
        btnActivo.classList.add('bg-indigo-600', 'text-white');
    }

    // Cargar reseñas si entra al módulo correspondiente
    if (idModulo === 'mod-resenas' && typeof cargarResenasAdmin === 'function') {
        cargarResenasAdmin();
    }
};

// Manejo del formulario de reseña de la app
document.addEventListener('DOMContentLoaded', () => {
    let calificacionApp = 0;

    // Seleccionar estrellas
    document.querySelectorAll('.star-app-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            calificacionApp = parseInt(e.target.getAttribute('data-value'));
            document.querySelectorAll('.star-app-btn').forEach((s, idx) => {
                if (idx < calificacionApp) {
                    s.classList.remove('text-slate-300');
                    s.classList.add('text-amber-400');
                } else {
                    s.classList.remove('text-amber-400');
                    s.classList.add('text-slate-300');
                }
            });
        });
    });

    const formResena = document.getElementById('form-resena-app');
    if (formResena) {
        formResena.addEventListener('submit', async (e) => {
            e.preventDefault();

            if (!calificacionApp || calificacionApp === 0) {
                Swal.fire({
                    title: 'Atención',
                    text: 'Por favor selecciona al menos 1 estrella para calificar.',
                    icon: 'warning',
                    confirmButtonColor: '#2563eb'
                });
                return;
            }

            let token = localStorage.getItem('token') || sessionStorage.getItem('token');
            let usuarioStr = localStorage.getItem('usuario') || sessionStorage.getItem('usuario');
            let usuario = usuarioStr ? JSON.parse(usuarioStr) : {};
            const idUsuarioLocal = usuario.id_usuario || usuario.id;

            const comentarioInput = document.getElementById('input-comentario-resena');
            const comentario = comentarioInput ? comentarioInput.value.trim() : '';

            try {
                const res = await fetch('/api/resenas-app', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': token ? `Bearer ${token}` : ''
                    },
                    body: JSON.stringify({
                        id_usuario: idUsuarioLocal,
                        calificacion: calificacionApp,
                        comentario: comentario
                    })
                });

                const data = await res.json();

                if (res.ok) {
                    Swal.fire({
                        title: '¡Gracias!',
                        text: data.mensaje || 'Reseña enviada con éxito.',
                        icon: 'success',
                        confirmButtonColor: '#2563eb'
                    });

                    // Limpiar formulario y cerrar modal
                    if (comentarioInput) comentarioInput.value = '';
                    calificacionApp = 0;
                    document.querySelectorAll('.star-app-btn').forEach(s => {
                        s.classList.remove('text-amber-400');
                        s.classList.add('text-slate-300');
                    });

                    if (typeof cerrarModalResenaApp === 'function') cerrarModalResenaApp();
                } else {
                    Swal.fire({
                        title: 'Error',
                        text: data.error || 'No se pudo guardar tu reseña.',
                        icon: 'error',
                        confirmButtonColor: '#2563eb'
                    });
                }
            } catch (err) {
                console.error('Error enviando reseña:', err);
                Swal.fire({
                    title: 'Error de conexión',
                    text: 'No se pudo conectar con el servidor.',
                    icon: 'error',
                    confirmButtonColor: '#2563eb'
                });
            }
        });
    }
});

// ==========================================
// FUNCIONES DEL PANEL DE ADMINISTRACIÓN
// ==========================================
async function cargarUsuariosAdmin() {
    const contenedor = document.getElementById('mod-usuarios');
    if (!contenedor) return;

    try {
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');

        const respuesta = await fetch('/api/admin/usuarios', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!respuesta.ok) throw new Error("Error al obtener usuarios");
        const usuarios = await respuesta.json();

        // Cargamos los reportes en segundo plano al abrir el panel de admin
        if (typeof cargarReportesAdmin === 'function') {
            cargarReportesAdmin();
        }
        
        contenedor.innerHTML = '<p class="text-[12px] font-bold text-slate-800 uppercase mb-2">Gestión de Cuentas</p>';

        usuarios.forEach(user => {
            const esAdmin = user.id_rol === 3;

            let badgeVerificado = '';
            if (!esAdmin) {
                badgeVerificado = user.verificado 
                    ? `<span class="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-[9.5px] font-semibold px-2 py-0.5 rounded-full shrink-0">✓ Verificado</span>`
                    : `<span class="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200/60 text-[9.5px] font-semibold px-2 py-0.5 rounded-full shrink-0">⏳ No verificado</span>`;
            }

            let badgeHtml = '';
            let btnBloquearText = user.is_blocked ? 'Desbloquear' : 'Bloquear';
            let btnBloquearClass = user.is_blocked 
                ? 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-100' 
                : 'bg-red-50 text-red-600 border-red-100 hover:bg-red-100';

            let botonesHtml = `<button onclick="bloquearUsuario('${user.codigo}', ${user.is_blocked || false})" class="flex-1 py-1.5 text-[10.5px] font-semibold rounded-lg border transition-colors ${btnBloquearClass}">${btnBloquearText}</button>`;

            if (esAdmin) {
                badgeHtml = '<span class="bg-indigo-50 text-indigo-700 border border-indigo-100 text-[9px] font-bold px-2.5 py-1 rounded-md">ADMIN</span>';
                botonesHtml = ''; 
            } else if (user.id_rol === 2) {
                badgeHtml = '<span class="bg-emerald-50 text-emerald-700 border border-emerald-100 text-[9px] font-bold px-2.5 py-1 rounded-md">RUNNER</span>';
                botonesHtml += `<button onclick="quitarRunner('${user.codigo}')" class="flex-1 py-1.5 bg-amber-50 text-amber-700 text-[10.5px] font-semibold rounded-lg border border-amber-100 hover:bg-amber-100 transition-colors">Quitar Runner</button>`;
            } else {
                badgeHtml = '<span class="bg-slate-100 text-slate-600 border border-slate-200 text-[9px] font-bold px-2.5 py-1 rounded-md">ALUMNO</span>';
                botonesHtml += `<button onclick="asignarRunner('${user.codigo}')" class="flex-1 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-100 hover:bg-emerald-100 text-[10.5px] font-semibold rounded-lg border transition-colors">Dar Runner</button>`;
            }

            if (!esAdmin) {
                botonesHtml += `<button onclick="eliminarUsuarioAdmin('${user.codigo}')" class="flex-1 py-1.5 bg-red-600 text-white text-[10.5px] font-semibold rounded-lg hover:bg-red-700 transition-colors">Eliminar</button>`;
            }

            contenedor.innerHTML += `
                <div class="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm mb-3">
                    <div class="flex justify-between items-start gap-2">
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-1.5 mb-1 flex-wrap">
                                <p class="text-[13px] font-bold text-slate-900 leading-tight">${user.codigo} - ${user.nombre_completo}</p>
                                ${badgeVerificado}
                            </div>
                            <p class="text-[10.5px] text-slate-500 mt-0.5">${user.carrera}</p>
                        </div>
                        <div class="shrink-0">
                            ${badgeHtml}
                        </div>
                    </div>
                    ${botonesHtml !== '' ? `<div class="flex gap-2 mt-3">${botonesHtml}</div>` : ''}
                </div>
            `;
        });

    } catch (error) {
        console.error("Error crítico en cargarUsuariosAdmin:", error);
        const contenedor = document.getElementById('mod-usuarios');
        if (contenedor) {
            contenedor.innerHTML = '<p class="text-red-500 text-[11px] mt-2 border border-red-200 bg-red-50 p-2 rounded">Error de conexión: No se pudo cargar la base de datos.</p>';
        }
    }
}

// --- LÓGICA DE ACCIONES ADMIN ---
async function bloquearUsuario(codigo, estadoActual) {
    const nuevoEstado = !estadoActual;
    const accionTexto = nuevoEstado ? 'bloquear' : 'desbloquear';
    
    const confirmacion = await Swal.fire({
        title: `¿${nuevoEstado ? 'Bloquear' : 'Desbloquear'} usuario?`,
        text: `¿Deseas ${accionTexto} al usuario ${codigo}?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: nuevoEstado ? '#ef4444' : '#2563eb', // Rojo para bloquear, azul para desbloquear
        cancelButtonColor: '#64748b',
        confirmButtonText: nuevoEstado ? 'Sí, bloquear' : 'Sí, desbloquear',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    try {
        const res = await fetch(`/api/admin/usuarios/${codigo}/bloquear`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ blocked: nuevoEstado })
        });
        const data = await res.json();
        
        if (data.success) {
            Swal.fire({
                title: '¡Actualizado!',
                text: data.message || `El usuario ha sido ${accionTexto}do con éxito.`,
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            
            if (typeof cargarUsuariosAdmin === 'function') {
                cargarUsuariosAdmin();
            }
        } else {
            Swal.fire({
                title: 'Error',
                text: data.error || 'No se pudo actualizar el estado del usuario.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error("Error:", err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un error al intentar actualizar el usuario.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
}

async function quitarRunner(codigo) {
    const confirmacion = await Swal.fire({
        title: '¿Quitar rol de Runner?',
        text: `¿Deseas quitar el rol de Runner al usuario ${codigo}?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#f59e0b', // Ámbar/Naranja de advertencia
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Sí, quitar rol',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    try {
        const res = await fetch(`/api/admin/usuarios/${codigo}/runner`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isRunner: false })
        });
        const data = await res.json();
        
        if (data.success) {
            Swal.fire({
                title: '¡Rol actualizado!',
                text: data.message || 'Se ha quitado el rol de Runner correctamente.',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            
            if (typeof cargarUsuariosAdmin === 'function') {
                cargarUsuariosAdmin();
            }
        } else {
            Swal.fire({
                title: 'Error',
                text: data.error || 'No se pudo quitar el rol.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error("Error:", err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un error al intentar quitar el rol.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
}

async function asignarRunner(codigo) {
    const confirmacion = await Swal.fire({
        title: '¿Asignar rol de Runner?',
        text: `¿Deseas asignar el rol de Runner al usuario ${codigo}?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#2563eb', // Azul principal
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Sí, asignar',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    try {
        const res = await fetch(`/api/admin/usuarios/${codigo}/runner`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isRunner: true })
        });
        const data = await res.json();
        
        if (data.success) {
            Swal.fire({
                title: '¡Rol asignado!',
                text: data.message || 'Se ha asignado el rol de Runner correctamente.',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            
            if (typeof cargarUsuariosAdmin === 'function') {
                cargarUsuariosAdmin();
            }
        } else {
            Swal.fire({
                title: 'Error',
                text: data.error || 'No se pudo asignar el rol.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error("Error:", err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un error al intentar actualizar el usuario.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
}

window.bloquearUsuario = bloquearUsuario;
window.quitarRunner = quitarRunner;
window.asignarRunner = asignarRunner;
// --- NUEVA FUNCIÓN: ELIMINAR USUARIO ADMIN ---
async function eliminarUsuarioAdmin(codigo) {
    if (!confirm(`⚠️ ¿Estás completamente seguro de ELIMINAR la cuenta del usuario ${codigo}? Esta acción borra el registro de la base de datos y no se puede deshacer.`)) {
        return;
    }

    try {
        const res = await fetch(`/api/admin/usuarios/${codigo}`, {
            method: 'DELETE'
        });
        const data = await res.json();

        if (res.ok && data.success) {
            alert(data.message);
            if (typeof cargarUsuariosAdmin === 'function') {
                cargarUsuariosAdmin();
            }
        } else {
            alert('Error: ' + (data.error || 'No se pudo eliminar el usuario'));
        }
    } catch (err) {
        console.error("Error al eliminar usuario:", err);
        alert('Ocurrió un error de conexión al intentar eliminar la cuenta.');
    }
}

window.eliminarUsuarioAdmin = eliminarUsuarioAdmin;

// ==========================================
// MÓDULO 3 ADMIN: AUDITORÍA Y REPORTES
// ==========================================

async function cargarReportesAdmin(silencioso = false) {
    const contenedor = document.getElementById('mod-auditoria');
    if (!contenedor) return;

    // Solo mostramos el spinner de carga la primera vez que entra
    if (!silencioso) {
        contenedor.innerHTML = '<div class="flex justify-center py-8"><i data-lucide="loader-2" class="w-6 h-6 text-indigo-600 animate-spin"></i></div>';
        if (window.lucide) lucide.createIcons();
    }

    try {
        const res = await fetch('/api/admin/reportes');
        if (!res.ok) throw new Error("Error al obtener reportes");
        const reportes = await res.json();

        if (reportes.length === 0) {
            contenedor.innerHTML = `
                <div class="bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
                    <i data-lucide="shield-check" class="w-8 h-8 text-emerald-500 mx-auto mb-2"></i>
                    <p class="text-[13px] font-medium text-slate-600">No hay incidencias ni reportes registrados.</p>
                </div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        let html = '<p class="text-[12px] font-bold text-slate-800 uppercase mb-3">Resolución de Reportes</p>';

        reportes.forEach(r => {
            const esPendiente = r.estado === 'Pendiente';
            
            let badgeClass = 'bg-amber-100 text-amber-800 border-amber-200';
            if (r.estado === 'Resuelto') badgeClass = 'bg-emerald-100 text-emerald-800 border-emerald-200';
            if (r.estado === 'Desestimado') badgeClass = 'bg-slate-100 text-slate-600 border-slate-200';

            const fecha = new Date(r.fecha_creacion).toLocaleDateString('es-PE', {
                day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
            });

            html += `
                <div class="bg-white border border-slate-200 rounded-xl p-3.5 mb-3 shadow-sm">
                    <div class="flex justify-between items-start mb-2">
                        <div>
                            <span class="text-[11px] font-bold text-slate-400">REPORTE #${r.id_reporte}</span>
                            <p class="text-[13px] font-bold text-slate-800">Pedido #${r.id_pedido || 'S/N'}</p>
                            <p class="text-[10px] text-slate-500">Reportado por: <span class="font-semibold text-slate-700">${r.codigo_reportador || 'Anónimo'} (${r.reportador || 'Usuario'})</span></p>
                        </div>
                        <span class="px-2 py-0.5 rounded-md border text-[9px] font-bold ${badgeClass}">${r.estado}</span>
                    </div>

                    <div class="bg-slate-50 p-2.5 rounded-lg border border-slate-100 mb-2.5">
                        <p class="text-[11.5px] text-slate-700 leading-snug">"${r.motivo || 'Sin descripción provista.'}"</p>
                        <p class="text-[9px] text-slate-400 mt-1">${fecha}</p>
                    </div>

                    ${esPendiente ? `
                        <div class="flex gap-2">
                            <button onclick="responderReporte(${r.id_reporte}, 'Resuelto')" class="flex-1 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-100 hover:bg-emerald-100 text-[10.5px] font-semibold rounded-lg transition-colors">
                                Resolver
                            </button>
                            <button onclick="responderReporte(${r.id_reporte}, 'Desestimado')" class="flex-1 py-1.5 bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200 text-[10.5px] font-semibold rounded-lg transition-colors">
                                Desestimar
                            </button>
                        </div>
                    ` : ''}
                </div>
            `;
        });

        contenedor.innerHTML = html;
        if (window.lucide) lucide.createIcons();

    } catch (err) {
        console.error("Error al cargar reportes:", err);
        if (!silencioso) {
            contenedor.innerHTML = '<p class="text-red-500 text-[11px]">Error al conectar con el servidor de reportes.</p>';
        }
    }
}

async function responderReporte(idReporte, nuevoEstado) {
    const confirmacion = await Swal.fire({
        title: '¿Actualizar reporte?',
        text: `¿Confirmas marcar el reporte #${idReporte} como ${nuevoEstado}?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Sí, confirmar',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    try {
        const res = await fetch(`/api/admin/reportes/${idReporte}/estado`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado: nuevoEstado })
        });
        const data = await res.json();
        
        if (data.success) {
            Swal.fire({
                title: '¡Reporte actualizado!',
                text: data.message || `El reporte #${idReporte} ha sido actualizado con éxito.`,
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            
            if (typeof cargarReportesAdmin === 'function') {
                cargarReportesAdmin();
            }
        } else {
            Swal.fire({
                title: 'Error',
                text: data.error || 'No se pudo actualizar el reporte.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error("Error:", err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un error al actualizar el reporte.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
}

window.cargarReportesAdmin = cargarReportesAdmin;
window.responderReporte = responderReporte;
// ==========================================
// AUTO-ACTUALIZACIÓN DE REPORTES EN TIEMPO REAL
// ==========================================
let intervaloReportesAdmin = null;

const btnModAuditoria = document.getElementById('btn-mod-auditoria');
if (btnModAuditoria) {
    btnModAuditoria.addEventListener('click', () => {
        // 1. Carga inmediata al hacer clic en la pestaña "Reportes / Auditoría"
        cargarReportesAdmin();

        // 2. Limpiamos intervalos anteriores para evitar duplicados
        if (intervaloReportesAdmin) clearInterval(intervaloReportesAdmin);

        // 3. Consultar reportes nuevos automáticamente cada 5 segundos mientras el módulo esté visible
        intervaloReportesAdmin = setInterval(() => {
            const modAuditoria = document.getElementById('mod-auditoria');
            if (modAuditoria && !modAuditoria.classList.contains('hidden')) {
              cargarReportesAdmin(true);
            } else {
                clearInterval(intervaloReportesAdmin);
            }
        }, 5000);
    });
}
// ==========================================
// MÓDULO 2 ADMIN: MONITOREO DE OPERACIONES
// ==========================================
async function cargarOperacionesAdmin(silencioso = false) {
    const contenedor = document.getElementById('contenedor-operaciones-admin');
    if (!contenedor) return;

    if (!silencioso) {
        contenedor.innerHTML = '<div class="flex justify-center py-8"><i data-lucide="loader-2" class="w-6 h-6 text-indigo-600 animate-spin"></i></div>';
        if (window.lucide) lucide.createIcons();
    }

    try {
        const response = await fetch('/api/admin/pedidos');
        if (!response.ok) throw new Error('Error al conectar con el servidor');
        
        const pedidos = await response.json();

        if (pedidos.length === 0) {
            contenedor.innerHTML = `
                <div class="bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
                    <i data-lucide="package-x" class="w-8 h-8 text-slate-300 mx-auto mb-2"></i>
                    <p class="text-[13px] font-medium text-slate-500">No hay pedidos activos en este momento.</p>
                </div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        let html = '';
        pedidos.forEach(p => {
            let colorEstado = 'bg-slate-100 text-slate-600';
            const estado = p.estado ? p.estado.toLowerCase() : '';
            
            if (estado.includes('pendiente')) colorEstado = 'bg-amber-100 text-amber-700';
            else if (estado.includes('camino') || estado.includes('curso')) colorEstado = 'bg-blue-100 text-blue-700';
            else if (estado.includes('entregado')) colorEstado = 'bg-emerald-100 text-emerald-700';
            else if (estado.includes('cancelado')) colorEstado = 'bg-red-100 text-red-700';

            // Lógica inteligente de costos: Suma catálogo + costo aproximado manual
            const costoManual = parseFloat(p.costo_aproximado) || 0;
            const costoCatalogo = parseFloat(p.total_catalogo) || 0;
            const costoTotalProductos = (costoManual + costoCatalogo).toFixed(2);
            
            const propina = p.tarifa_entrega ? parseFloat(p.tarifa_entrega).toFixed(2) : '0.00';

            // Detectamos si es un pedido "Otro" para mostrarle al admin qué pidió el usuario
            let etiquetaPersonalizado = '';
            if (costoManual > 0 || (p.descripcion_pedido && p.descripcion_pedido.trim() !== '')) {
                etiquetaPersonalizado = `
                    <div class="mt-1.5 bg-purple-50 border border-purple-100 rounded-md p-2 flex items-start gap-1.5">
                        <i data-lucide="pen-tool" class="w-3.5 h-3.5 text-purple-600 mt-0.5 shrink-0"></i>
                        <p class="text-[11px] text-purple-800 leading-snug"><span class="font-bold">Pedido Especial:</span> ${p.descripcion_pedido || 'Producto fuera de catálogo'}</p>
                    </div>
                `;
            }

            html += `
                <div class="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col gap-2">
                    <div class="flex items-center justify-between border-b border-slate-100 pb-2">
                        <span class="text-[11px] font-bold text-slate-500 font-mono-stat">PEDIDO #${p.id_pedido}</span>
                        <span class="text-[9px] font-bold uppercase tracking-wider px-2 py-1 rounded-md ${colorEstado}">
                            ${p.estado || 'Desconocido'}
                        </span>
                    </div>
                    
                    <div class="flex flex-col gap-1.5 mt-1">
                        <div class="flex items-center gap-2">
                            <i data-lucide="user" class="w-3.5 h-3.5 text-slate-400"></i>
                            <p class="text-[12px] text-slate-700"><span class="font-semibold">Cliente:</span> ${p.nombre_cliente || 'Desconocido'}</p>
                        </div>
                        <div class="flex items-center gap-2">
                            <i data-lucide="zap" class="w-3.5 h-3.5 text-amber-500"></i>
                            <p class="text-[12px] text-slate-700"><span class="font-semibold">Runner:</span> ${p.nombre_runner || '<span class="text-slate-400 italic">Buscando runner...</span>'}</p>
                        </div>
                        
                        ${etiquetaPersonalizado}

                        <div class="grid grid-cols-2 gap-2 mt-1.5 p-2 bg-slate-50 rounded-lg border border-slate-100">
                            <div class="flex items-center gap-1.5">
                                <i data-lucide="shopping-bag" class="w-3.5 h-3.5 text-blue-500"></i>
                                <p class="text-[11px] text-slate-600 font-medium">Productos: <span class="font-bold text-slate-800 font-mono-stat">S/ ${costoTotalProductos}</span></p>
                            </div>
                            <div class="flex items-center gap-1.5">
                                <i class="ti ti-walk w-3.5 h-3.5 text-emerald-500"></i>
                                <p class="text-[11px] text-slate-600 font-medium">Propina: <span class="font-bold text-slate-800 font-mono-stat">S/ ${propina}</span></p>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });

        contenedor.innerHTML = html;
        if (window.lucide) lucide.createIcons();

    } catch (error) {
        console.error("Error en cargarOperacionesAdmin:", error);
        if (!silencioso) {
            contenedor.innerHTML = '<p class="text-[13px] text-red-500 text-center py-4 bg-red-50 rounded-xl border border-red-100">Hubo un error al cargar las operaciones.</p>';
        }
    }
}


// 6. Escuchamos el clic en la pestaña "2. Operaciones" para cargar los datos en el momento exacto
const btnModPedidos = document.getElementById('btn-mod-pedidos');
if (btnModPedidos) {
    btnModPedidos.addEventListener('click', () => {
        cargarOperacionesAdmin();
    });
}

    // Funcionalidad del botón "Salir" del Administrador
    document.addEventListener('click', (e) => {
        const adminLogoutBtn = e.target.closest('#admin-logout-btn');
        if (adminLogoutBtn) {
            const realLogout = document.getElementById('logout-btn');
            if (realLogout) {
                realLogout.click();
            } else {
                localStorage.clear();
                sessionStorage.clear();
                window.location.reload();
            }
        }
    });

    // ==========================================
// MÓDULO 4 ADMIN: KPIS Y ESTADÍSTICAS
// ==========================================

async function cargarKPIsAdmin(silencioso = false) {
    const contenedor = document.getElementById('mod-kpi');
    if (!contenedor) return;

    // Solo mostramos la animación de carga la primera vez (cuando silencioso es false)
    if (!silencioso) {
        contenedor.innerHTML = '<div class="flex justify-center py-8"><i data-lucide="loader-2" class="w-6 h-6 text-indigo-600 animate-spin"></i></div>';
        if (window.lucide) lucide.createIcons();
    }

    try {
        const res = await fetch('/api/admin/kpis');
        if (!res.ok) throw new Error("Error al obtener KPIs");
        const data = await res.json();

        const p = data.pedidos || {};
        const u = data.usuarios || {};
        const gananciasRunners = parseFloat(p.ganancias_runners_hoy || 0).toFixed(2);

        contenedor.innerHTML = `
            <p class="text-[12px] font-bold text-slate-800 uppercase mb-3">Estadísticas del Día</p>
            
            <!-- Resumen principal de transacciones del día -->
            <div class="grid grid-cols-2 gap-2.5 mb-3">
                <div class="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
                    <div class="flex items-center gap-1.5 text-slate-500 mb-1">
                        <i data-lucide="package" class="w-4 h-4 text-indigo-600"></i>
                        <span class="text-[10px] font-bold uppercase">Pedidos Hoy</span>
                    </div>
                    <p class="text-2xl font-bold font-mono-stat text-slate-900">${p.total_hoy || 0}</p>
                    <p class="text-[10px] text-slate-400 mt-0.5">${p.entregados_hoy || 0} entregados</p>
                </div>

                <div class="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
                    <div class="flex items-center gap-1.5 text-slate-500 mb-1">
                        <i data-lucide="coins" class="w-4 h-4 text-emerald-600"></i>
                        <span class="text-[10px] font-bold uppercase">Propinas Hoy</span>
                    </div>
                    <p class="text-2xl font-bold font-mono-stat text-emerald-600">S/ ${gananciasRunners}</p>
                    <p class="text-[10px] text-slate-400 mt-0.5">Generado por Runners</p>
                </div>
            </div>

            <!-- Desglose por Estado de Pedidos -->
            <div class="bg-white border border-slate-200 rounded-xl p-3.5 mb-3 shadow-sm">
                <p class="text-[11px] font-bold text-slate-500 uppercase mb-2.5">Estado de Pedidos Hoy</p>
                <div class="grid grid-cols-3 gap-2 text-center">
                    <div class="bg-amber-50 border border-amber-100 rounded-lg p-2">
                        <span class="text-[10px] font-bold text-amber-700 block">Pendientes</span>
                        <span class="text-base font-bold font-mono-stat text-amber-900">${p.pendientes_hoy || 0}</span>
                    </div>
                    <div class="bg-blue-50 border border-blue-100 rounded-lg p-2">
                        <span class="text-[10px] font-bold text-blue-700 block">En Camino</span>
                        <span class="text-base font-bold font-mono-stat text-blue-900">${p.en_camino_hoy || 0}</span>
                    </div>
                    <div class="bg-red-50 border border-red-100 rounded-lg p-2">
                        <span class="text-[10px] font-bold text-red-700 block">Cancelados</span>
                        <span class="text-base font-bold font-mono-stat text-red-900">${p.cancelados_hoy || 0}</span>
                    </div>
                </div>
            </div>

            <!-- Métricas de Usuarios (Solo Alumnos y Runners) -->
            <div class="bg-white border border-slate-200 rounded-xl p-3.5 mb-3 shadow-sm">
                <p class="text-[11px] font-bold text-slate-500 uppercase mb-2.5">Comunidad PataRunner</p>
                <div class="grid grid-cols-2 gap-2.5">
                    <div class="flex items-center gap-2.5 p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <div class="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                            🎓
                        </div>
                        <div>
                            <p class="text-[10px] text-slate-500 font-semibold uppercase">Alumnos</p>
                            <p class="text-base font-bold font-mono-stat text-slate-800">${u.total_alumnos || 0}</p>
                        </div>
                    </div>

                    <div class="flex items-center gap-2.5 p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <div class="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                            ⚡
                        </div>
                        <div>
                            <p class="text-[10px] text-slate-500 font-semibold uppercase">Runners</p>
                            <p class="text-base font-bold font-mono-stat text-slate-800">${u.total_runners || 0}</p>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Tienda Destacada -->
            <div class="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm flex items-center justify-between">
                <div>
                    <span class="text-[10px] font-bold text-slate-400 uppercase">Tienda Líder de Hoy</span>
                    <p class="text-[13px] font-bold text-slate-800">${data.topTienda}</p>
                </div>
                <div class="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
                    <i data-lucide="trophy" class="w-5 h-5"></i>
                </div>
            </div>
        `;

        if (window.lucide) lucide.createIcons();

    } catch (err) {
        console.error("Error al cargar KPIs:", err);
        if (!silencioso) {
            contenedor.innerHTML = '<p class="text-red-500 text-[11px]">Error al conectar con el servidor de estadísticas.</p>';
        }
    }
}

window.cargarKPIsAdmin = cargarKPIsAdmin;

// Listener para cargar KPIs al hacer clic y activar refresco automático
let intervaloKPIs = null;

const btnModKpi = document.getElementById('btn-mod-kpi');
if (btnModKpi) {
    btnModKpi.addEventListener('click', () => {
        // Carga inmediata
        cargarKPIsAdmin();

        // Limpiamos intervalos previos si existían
        if (intervaloKPIs) clearInterval(intervaloKPIs);

        // Auto-actualizar cada 10 segundos mientras la pestaña esté activa
        intervaloKPIs = setInterval(() => {
            const modKpi = document.getElementById('mod-kpi');
            if (modKpi && !modKpi.classList.contains('hidden')) {
                cargarKPIsAdmin(true);
            } else {
                clearInterval(intervaloKPIs);
            }
        }, 5000);
    });
}

// ==========================================
// MÓDULO 5 ADMIN: TIENDAS Y CATÁLOGO
// ==========================================

let listaTiendasGlobal = [];

async function cargarTiendasAdmin(silencioso = false) {
    const contenedor = document.getElementById('contenedor-tiendas-admin');
    if (!contenedor) return;
// 🟢 GUARDIÁN DE SEGURIDAD: Solo los administradores (id_rol = 3) pueden consultar esta API
    const userStr = sessionStorage.getItem('usuario');
    const userData = userStr ? JSON.parse(userStr) : null;
    if (!userData || userData.id_rol !== 3) return;

    if (!silencioso) {
        contenedor.innerHTML = '<div class="flex justify-center py-8"><i data-lucide="loader-2" class="w-6 h-6 text-indigo-600 animate-spin"></i></div>';
        if (window.lucide) lucide.createIcons();
    }

    try {
        const [resTiendas, resProductos] = await Promise.all([
            fetch('/api/admin/tiendas'),
            fetch('/api/productos')
        ]);
        
        if (!resTiendas.ok || !resProductos.ok) throw new Error("Error al consultar datos");
        
        listaTiendasGlobal = await resTiendas.json();
        const productos = await resProductos.json();

        if (listaTiendasGlobal.length === 0) {
            contenedor.innerHTML = '<p class="text-[12px] text-slate-400 text-center py-6">No hay tiendas registradas aún.</p>';
            return;
        }

        let html = '';
        listaTiendasGlobal.forEach(tienda => {
            // Filtrar productos pertenecientes a esta tienda
            const productosTienda = productos.filter(p => p.id_tienda === tienda.id_tienda);

            let listaProductosHTML = '';
            if (productosTienda.length === 0) {
                listaProductosHTML = '<p class="text-[11px] text-slate-400 italic py-2 text-center">No hay productos registrados en esta tienda.</p>';
            } else {
                productosTienda.forEach(p => {
                    const precio = Number(p.precio).toFixed(2);
                   listaProductosHTML += `
    <div class="flex items-center justify-between p-2 bg-slate-50 border border-slate-100 rounded-lg text-xs mb-1.5">
        <div class="flex items-center gap-2 min-w-0 pr-2">
            <span class="font-bold text-slate-800 truncate">${p.nombre}</span>
            <span class="text-[10px] text-slate-400 font-mono">S/ ${precio}</span>
            <span class="text-[9px] font-semibold px-1.5 py-0.5 rounded ${p.stock <= 5 ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600'}">
                Stock: ${p.stock !== undefined && p.stock !== null ? p.stock : 0}
            </span>
        </div>
        <div class="flex items-center gap-1">
            <button onclick="editarStockAdmin(${p.id_producto}, ${p.stock || 0})" class="text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 px-2 py-1 rounded text-[10px] font-semibold transition-colors">
                ✏️ Stock
            </button>
            <button onclick="eliminarProductoAdmin(${p.id_producto})" class="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-100 px-2 py-1 rounded text-[10px] font-semibold transition-colors">
                Eliminar
            </button>
        </div>
    </div>
`;
                });
            }

            html += `
                <div class="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm mb-3">
                    <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2.5">
                            <div class="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-sm shrink-0">
                                🏪
                            </div>
                            <div>
                                <h4 class="text-[13px] font-bold text-slate-800">${tienda.nombre}</h4>
                                <p class="text-[10px] text-slate-500">📍 ${tienda.ubicacion || 'Ubicación no especificada'}</p>
                            </div>
                        </div>
                        <div class="flex items-center gap-2">
                            <span class="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md">
                                ID: #${tienda.id_tienda}
                            </span>
                            <button onclick="toggleProductosTienda(${tienda.id_tienda})" class="text-[11px] font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-100 transition-colors">
                                Productos (${productosTienda.length}) 👇
                            </button>
                        </div>
                    </div>

                    <!-- Lista desplegable de productos -->
                    <div id="tienda-prod-list-${tienda.id_tienda}" class="hidden mt-3 pt-3 border-t border-slate-100">
                        <p class="text-[10px] font-bold text-slate-400 uppercase mb-2">Catálogo de la tienda:</p>
                        ${listaProductosHTML}
                    </div>
                </div>
            `;
        });

        contenedor.innerHTML = html;
        if (window.lucide) lucide.createIcons();

    } catch (err) {
        console.error("Error al cargar tiendas:", err);
        contenedor.innerHTML = '<p class="text-red-500 text-[11px] text-center py-4">Error al conectar con el servidor de tiendas.</p>';
    }
}

// Abrir y cerrar modal de tiendas
window.abrirModalNuevaTienda = function() {
    const modal = document.getElementById('modal-nueva-tienda');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.cerrarModalNuevaTienda = function() {
    const modal = document.getElementById('modal-nueva-tienda');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
};

// Abrir y cerrar modal de productos
window.abrirModalNuevoProducto = async function() {
    const selectTiendas = document.getElementById('select-tienda-producto');
    if (selectTiendas) {
        if (listaTiendasGlobal.length === 0) {
            try {
                const res = await fetch('/api/admin/tiendas');
                listaTiendasGlobal = await res.json();
            } catch (e) {}
        }
        selectTiendas.innerHTML = listaTiendasGlobal.map(t => `<option value="${t.id_tienda}">${t.nombre}</option>`).join('');
    }

    const modal = document.getElementById('modal-nuevo-producto');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.cerrarModalNuevoProducto = function() {
    const modal = document.getElementById('modal-nuevo-producto');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
};

// Evento submit para nueva tienda
document.addEventListener('submit', async (e) => {
    if (e.target.id === 'form-nueva-tienda') {
    e.preventDefault();
    const nombre = document.getElementById('input-nombre-tienda').value.trim();
    const ubicacion = document.getElementById('input-ubicacion-tienda').value.trim();

    try {
        const res = await fetch('/api/admin/tiendas', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre, ubicacion })
        });
        const data = await res.json();
        if (data.success) {
            Swal.fire({
                title: '¡Tienda agregada!',
                text: 'La tienda ha sido agregada con éxito.',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            document.getElementById('form-nueva-tienda').reset();
            if (typeof cerrarModalNuevaTienda === 'function') {
                cerrarModalNuevaTienda();
            }
            if (typeof cargarTiendasAdmin === 'function') {
                cargarTiendasAdmin(true);
            }
        } else {
            Swal.fire({
                title: 'Error',
                text: data.error || 'No se pudo agregar la tienda.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error("Error:", err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Error de conexión al guardar la tienda.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
}

    if (e.target.id === 'form-nuevo-producto') {
    e.preventDefault();
    const id_tienda = document.getElementById('select-tienda-producto').value;
    const nombre = document.getElementById('input-nombre-producto').value.trim();
    const precio = parseFloat(document.getElementById('input-precio-producto').value);
    const categoria = document.getElementById('select-categoria-producto').value;
    const subcategoria = document.getElementById('input-subcategoria-producto') ? document.getElementById('input-subcategoria-producto').value.trim() : '';
    const descripcion = document.getElementById('input-desc-producto').value.trim();
    const imagen = document.getElementById('input-imagen-producto').value.trim();
    const stock = parseInt(document.getElementById('input-stock-producto').value) || 0;

    try {
        const res = await fetch('/api/admin/productos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id_tienda, nombre, precio, categoria, subcategoria, descripcion, imagen, stock })
        });
        const data = await res.json();
        if (data.success) {
            Swal.fire({
                title: '¡Producto agregado!',
                text: '¡Producto agregado al catálogo correctamente!',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            document.getElementById('form-nuevo-producto').reset();
            if (typeof cerrarModalNuevoProducto === 'function') cerrarModalNuevoProducto();
            if (typeof cargarTiendasAdmin === 'function') cargarTiendasAdmin(true);
            if (typeof cargarCatalogo === 'function') cargarCatalogo();
        } else {
            Swal.fire({
                title: 'Error',
                text: data.error || 'No se pudo agregar el producto.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error("Error:", err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Error de conexión al guardar el producto.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
}
    });

// Listener para cargar Tiendas/Catálogo al hacer clic y activar refresco automático silencioso
let intervaloTiendas = null;

const btnModTiendas = document.getElementById('btn-mod-tiendas');
if (btnModTiendas) {
    btnModTiendas.addEventListener('click', () => {
        // Carga manual únicamente al hacer clic en la pestaña
        cargarTiendasAdmin();

        // Si existía un intervalo previo, lo cancelamos
        if (intervaloTiendas) clearInterval(intervaloTiendas);
    });
}

window.cargarTiendasAdmin = cargarTiendasAdmin;

// Desplegar/ocultar productos de una tienda
window.toggleProductosTienda = function(idTienda) {
    const el = document.getElementById(`tienda-prod-list-${idTienda}`);
    if (el) {
        el.classList.toggle('hidden');
    }
};

// Eliminar producto desde el panel de admin
window.eliminarProductoAdmin = async function(idProducto) {
    const confirmacion = await Swal.fire({
        title: '¿Eliminar producto?',
        text: '¿Estás seguro de que deseas eliminar este producto del catálogo?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444', // Rojo de advertencia/eliminación
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) {
        return;
    }

    try {
        const res = await fetch(`/api/admin/productos/${idProducto}`, {
            method: 'DELETE'
        });

        const data = await res.json();
        if (res.ok && data.success) {
            Swal.fire({
                title: '¡Eliminado!',
                text: 'El producto ha sido eliminado correctamente.',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });

            if (typeof cargarTiendasAdmin === 'function') cargarTiendasAdmin(); // Recargar el panel admin
            if (typeof cargarCatalogo === 'function') cargarCatalogo(); // Recargar el catálogo del alumno
        } else {
            Swal.fire({
                title: 'Error al eliminar',
                text: data.error || 'No se pudo eliminar el producto.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error("Error al eliminar producto:", err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un error de conexión al intentar eliminar el producto.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
};
// --- FUNCIONES PARA EL MODAL DE REPORTES ---
window.abrirModalReporte = function() {
    const inputMotivo = document.getElementById('input-motivo-reporte');
    if (inputMotivo) {
        inputMotivo.value = '';
    }

    const modal = document.getElementById('modal-reportar-incidencia');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.cerrarModalReporte = function() {
    const modal = document.getElementById('modal-reportar-incidencia');
    if (modal) {
        modal.classList.add('hidden');
        modal.style.display = 'none';
        const form = document.getElementById('form-nuevo-reporte');
        if (form) form.reset();
    }
};

// Escuchar el envío del formulario de reporte
document.addEventListener('submit', async function(e) {
    if (e.target && e.target.id === 'form-nuevo-reporte') {
        e.preventDefault();

        const usuarioStr = sessionStorage.getItem('usuario');
        if (!usuarioStr) {
            Swal.fire({
                title: 'Sesión requerida',
                text: 'Debes iniciar sesión para enviar un reporte.',
                icon: 'warning',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            return;
        }

        const usuario = JSON.parse(usuarioStr);
        const motivo = document.getElementById('input-motivo-reporte').value.trim();

        if (!motivo) {
            Swal.fire({
                title: 'Campo vacío',
                text: 'Por favor, ingresa el detalle del problema.',
                icon: 'warning',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            return;
        }

        try {
            const res = await fetch('/api/reportes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id_usuario: usuario.id_usuario,
                    motivo: motivo
                })
            });

            const data = await res.json();

            if (res.ok && data.success) {
                Swal.fire({
                    title: '¡Reporte enviado!',
                    text: '¡Reporte enviado correctamente al equipo de administración!',
                    icon: 'success',
                    confirmButtonColor: '#2563eb',
                    confirmButtonText: 'Aceptar'
                });
                if (typeof cerrarModalReporte === 'function') {
                    cerrarModalReporte();
                }
            } else {
                Swal.fire({
                    title: 'Error',
                    text: data.error || 'No se pudo registrar el reporte.',
                    icon: 'error',
                    confirmButtonColor: '#2563eb',
                    confirmButtonText: 'Aceptar'
                });
            }
        } catch (err) {
            console.error('Error al enviar el reporte:', err);
            Swal.fire({
                title: 'Error de conexión',
                text: 'Error de conexión al intentar enviar el reporte.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    }
});

// Editar/Reabastecer stock desde el Panel Admin
window.editarStockAdmin = async function(idProducto, stockActual) {
    const { value: nuevoStock, isConfirmed } = await Swal.fire({
        title: 'Actualizar stock',
        text: 'Ingresa la nueva cantidad de stock para este producto:',
        input: 'number',
        inputValue: stockActual,
        inputAttributes: {
            min: 0,
            step: 1
        },
        showCancelButton: true,
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Actualizar',
        cancelButtonText: 'Cancelar'
    });

    if (!isConfirmed || nuevoStock === undefined || nuevoStock.trim() === "") return;

    const cantidad = parseInt(nuevoStock);
    if (isNaN(cantidad) || cantidad < 0) {
        Swal.fire({
            title: 'Valor inválido',
            text: 'Por favor, ingresa un número válido mayor o igual a 0.',
            icon: 'warning',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
        return;
    }

    try {
        const res = await fetch(`/api/admin/productos/${idProducto}/stock`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stock: cantidad })
        });

        const data = await res.json();
        if (res.ok && data.success) {
            Swal.fire({
                title: '¡Stock actualizado!',
                text: '¡Stock actualizado con éxito!',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });

            if (typeof cargarTiendasAdmin === 'function') cargarTiendasAdmin(true); // Refresca el panel admin
            if (typeof cargarCatalogo === 'function') cargarCatalogo(); // Refresca el catálogo del alumno
        } else {
            Swal.fire({
                title: 'Error',
                text: data.error || 'No se pudo actualizar el stock.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error("Error al actualizar stock:", err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un error de conexión.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
};

// ==========================================
// --- LÓGICA DE PERFIL Y GALERÍA DE FOTOS ---
// ==========================================

let fotoPerfilTempBase64 = null;

// 1. Convertir foto de perfil seleccionada a Base64 para vista previa
window.convertirFotoPerfilABase64 = function(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        fotoPerfilTempBase64 = e.target.result;
        const imgPreview = document.getElementById('profile-img-preview');
        if (imgPreview) imgPreview.src = fotoPerfilTempBase64;
    };
    reader.readAsDataURL(file);
};


window.guardarPerfilUsuario = async function(e) {
    e.preventDefault();
    
    // Obtener token limpiamente
    let token = localStorage.getItem('token') || sessionStorage.getItem('token');
    if (token === 'undefined' || token === 'null') token = null;

    // Obtener usuario guardado para extraer id_usuario de respaldo
    let usuarioStr = localStorage.getItem('usuario') || sessionStorage.getItem('usuario');
    let usuario = usuarioStr ? JSON.parse(usuarioStr) : {};
    const idUsuarioLocal = usuario.id_usuario || usuario.id;

    const editNombre = document.getElementById('edit-nombre').value.trim();
    const editCarrera = document.getElementById('edit-carrera').value.trim();
    const valNombre = validarNombreCompleto(editNombre);
    if (!valNombre.ok) {
        Swal.fire({ title: 'Revisa tu nombre', text: valNombre.mensaje, icon: 'warning', confirmButtonColor: '#2563eb', confirmButtonText: 'Entendido' });
        return;
    }

    try {
        const res = await fetch('/api/usuarios/perfil', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': token ? `Bearer ${token}` : ''
            },
            body: JSON.stringify({
                id_usuario: idUsuarioLocal,
                nombre_completo: valNombre.valor,
                carrera: editCarrera
            })
        });

        const data = await res.json();

        if (res.ok) {
            Swal.fire({
                title: '¡Perfil actualizado!',
                text: '¡Perfil actualizado con éxito!',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });

            // Actualizar el almacenamiento local
            usuario.nombre_completo = editNombre;
            usuario.carrera = editCarrera;
            if (localStorage.getItem('usuario')) localStorage.setItem('usuario', JSON.stringify(usuario));
            if (sessionStorage.getItem('usuario')) sessionStorage.setItem('usuario', JSON.stringify(usuario));

            if (typeof cerrarModalEditarPerfil === 'function') cerrarModalEditarPerfil();
            if (typeof cargarDatosPerfil === 'function') cargarDatosPerfil();
        } else {
            Swal.fire({
                title: 'Error',
                text: 'Error al actualizar datos: ' + (data.error || ''),
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error('Error al actualizar perfil:', err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Error de conexión al actualizar el perfil.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
};
// Abrir y cerrar modal de editar perfil
window.cargarDatosPerfil = async function() {
    const usuarioStr = sessionStorage.getItem('usuario') || localStorage.getItem('usuario');
    if (!usuarioStr) return;

    const usuario = JSON.parse(usuarioStr);
    
    const editNombre = document.getElementById('edit-nombre');
    const editCarrera = document.getElementById('edit-carrera');
    const displayName = document.getElementById('profile-display-name');
    const displayCarrera = document.getElementById('profile-display-carrera');
    const imgPreview = document.getElementById('profile-img-preview');

    if (editNombre) editNombre.value = usuario.nombre_completo || '';
    if (editCarrera) editCarrera.value = usuario.carrera || '';
    if (displayName) displayName.textContent = usuario.nombre_completo || 'Estudiante';
    if (displayCarrera) displayCarrera.textContent = usuario.carrera || 'Estudiante UTP';
    
        if (imgPreview) {
        imgPreview.src = usuario.foto_perfil
            ? usuario.foto_perfil
            : `https://ui-avatars.com/api/?name=${encodeURIComponent(obtenerIniciales(usuario))}&length=2&background=0f172a&color=fff&bold=true&size=200`;
    }

    // 2. Obtener estado actualizado del backend
    try {
        const res = await fetch(`/api/usuarios/estado/${usuario.id_usuario}`);
        if (res.ok) {
            const dataServidor = await res.json();
            if (dataServidor.foto_perfil && imgPreview) {
                imgPreview.src = dataServidor.foto_perfil;
                usuario.foto_perfil = dataServidor.foto_perfil;
                sessionStorage.setItem('usuario', JSON.stringify(usuario));
            }
        }
    } catch (e) {
        // Ignorar si falla la red
    }
};

window.abrirModalEditarPerfil = function() {
    cargarDatosPerfil();
    const modal = document.getElementById('modal-editar-perfil');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.cerrarModalEditarPerfil = function() {
    const modal = document.getElementById('modal-editar-perfil');
    if (modal) modal.classList.add('hidden');
};
// 4. Cargar la Galería de Fotos
window.cargarGaleriaFotos = async function(idUsuario) {
    const contenedor = document.getElementById('grid-galeria-fotos');
    if (!contenedor) return;

    try {
        const res = await fetch(`/api/usuarios/fotos/${idUsuario}`);
        const fotos = await res.json();

        if (!Array.isArray(fotos) || fotos.length === 0) {
            contenedor.innerHTML = '<p class="text-[11px] text-slate-400 col-span-3 text-center py-4">Sin fotos subidas aún.</p>';
            return;
        }

        contenedor.innerHTML = fotos.map(f => `
            <div class="relative group aspect-square rounded-lg overflow-hidden border border-slate-200 shadow-sm">
                <img src="${f.url_foto}" class="w-full h-full object-cover" alt="Foto usuario">
                <button onclick="eliminarFotoGaleria(${f.id_foto})" class="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full opacity-90 hover:opacity-100 transition shadow">
                    <i data-lucide="trash-2" class="w-3 h-3"></i>
                </button>
            </div>
        `).join('');

        if (window.lucide) lucide.createIcons();
    } catch (err) {
        console.error('Error al cargar galería:', err);
    }
};

// 5. Subir Foto a la Galería
window.subirFotoGaleria = function(event) {
    const file = event.target.files[0];
    const usuarioStr = sessionStorage.getItem('usuario');
    if (!file || !usuarioStr) return;

    const usuario = JSON.parse(usuarioStr);
    const reader = new FileReader();

    reader.onload = async function(e) {
    const base64Foto = e.target.result;

    try {
        const res = await fetch('/api/usuarios/fotos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id_usuario: usuario.id_usuario,
                url_foto: base64Foto
            })
        });

        const data = await res.json();
        if (data.success) {
            cargarGaleriaFotos(usuario.id_usuario);
        } else {
            Swal.fire({
                title: 'Error',
                text: 'Error al subir la foto.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error('Error al subir foto:', err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un problema de conexión al intentar subir la foto.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
};
    reader.readAsDataURL(file);
};

// 6. Eliminar Foto de la Galería
window.eliminarFotoGaleria = async function(idFoto) {
    if (!confirm('¿Deseas eliminar esta foto de tu galería?')) return;

    try {
        const res = await fetch(`/api/usuarios/fotos/${idFoto}`, { method: 'DELETE' });
        const data = await res.json();
        if (data.success) {
            const usuario = JSON.parse(sessionStorage.getItem('usuario'));
            cargarGaleriaFotos(usuario.id_usuario);
        }
    } catch (err) {
        console.error('Error al eliminar foto:', err);
    }
};

let tempFotoPerfilBase64 = null;

// 1. Previsualizar y comprimir la foto de perfil
window.previsualizarFotoPerfil = function(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            // Crear un canvas para redimensionar la imagen a 250x250px
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const maxSize = 250;

            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > maxSize) {
                    height *= maxSize / width;
                    width = maxSize;
                }
            } else {
                if (height > maxSize) {
                    width *= maxSize / height;
                    height = maxSize;
                }
            }

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            // Generar una imagen comprimida en JPEG (calidad 70%)
            tempFotoPerfilBase64 = canvas.toDataURL('image/jpeg', 0.7);

            const imgConfirm = document.getElementById('img-preview-confirm');
            if (imgConfirm) imgConfirm.src = tempFotoPerfilBase64;

            const modal = document.getElementById('modal-preview-foto');
            if (modal) modal.classList.remove('hidden');
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
};

// 2. Cancelar y cerrar la vista previa
window.cancelarFotoPerfil = function() {
    tempFotoPerfilBase64 = null;
    const input = document.getElementById('input-foto-perfil');
    if (input) input.value = '';
    
    const modal = document.getElementById('modal-preview-foto');
    if (modal) modal.classList.add('hidden');
};

// 3. Confirmar y guardar foto en la Base de Datos
window.guardarFotoPerfilConfirmada = async function() {
    const usuarioStr = sessionStorage.getItem('usuario');
    if (!usuarioStr || !tempFotoPerfilBase64) return;

    const usuario = JSON.parse(usuarioStr);

    try {
        const res = await fetch('/api/usuarios/perfil', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id_usuario: usuario.id_usuario,
                nombre_completo: usuario.nombre_completo,
                carrera: usuario.carrera,
                foto_perfil: tempFotoPerfilBase64
            })
        });

        const data = await res.json();
        if (data.success) {
            // Actualizar vista de perfil e información local
            const imgPreview = document.getElementById('profile-img-preview');
            if (imgPreview) imgPreview.src = tempFotoPerfilBase64;

            usuario.foto_perfil = tempFotoPerfilBase64;
            sessionStorage.setItem('usuario', JSON.stringify(usuario));

            Swal.fire({
                title: '¡Foto guardada!',
                text: '¡Foto de perfil guardada con éxito!',
                icon: 'success',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });

            if (typeof cancelarFotoPerfil === 'function') {
                cancelarFotoPerfil();
            }
        } else {
            Swal.fire({
                title: 'Error',
                text: data.error || 'No se pudo guardar la foto',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
        }
    } catch (err) {
        console.error('Error al guardar foto de perfil:', err);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Error de conexión al guardar la foto.',
            icon: 'error',
            confirmButtonColor: '#2563eb',
            confirmButtonText: 'Aceptar'
        });
    }
};
// Mostrar / ocultar contraseña en el formulario de registro
window.toggleRegisterPassword = function() {
    const input = document.getElementById('register-password');
    const icon = document.getElementById('toggle-register-icon');
    if (!input) return;

    if (input.type === 'password') {
        input.type = 'text';
        if (icon) icon.setAttribute('data-lucide', 'eye-off');
    } else {
        input.type = 'password';
        if (icon) icon.setAttribute('data-lucide', 'eye');
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
};

async function sendChatMessage() {
    // 1. Apuntar directamente a la caja de texto correcta (caja-chat-verdadera)
    const chatInput = document.getElementById("caja-chat-verdadera") || document.getElementById("chat-input");
    const text = chatInput ? chatInput.value.trim() : "";
    
    // 2. Extraer el texto de la cabecera visible ("Pedido #117 · Torre b, piso 4")
    const orderSummary = document.getElementById("chat-order-summary");
    const headerText = orderSummary ? orderSummary.textContent : "";
    
    // 3. Obtener el ID obligatoriamente a prueba de fallos
    const match = headerText.match(/#(\d+)/);
    const idPedido = match ? match[1] : (window.idPedidoActual || pedidoChatActual);

    console.log("--- INTENTO DE ENVÍO ---");
    console.log("Texto:", text);
    console.log("ID Pedido extraído:", idPedido);

    if (!text || !idPedido) {
        console.warn("ENVÍO CANCELADO: Falta texto o el ID del pedido es nulo.");
        return;
    }

    try {
        const userStr = sessionStorage.getItem('usuario');
        if (!userStr) {
            Swal.fire({
                title: 'Sesión no válida',
                text: 'Debes iniciar sesión para enviar mensajes en el chat.',
                icon: 'warning',
                confirmButtonColor: '#2563eb',
                confirmButtonText: 'Aceptar'
            });
            return;
        }
        const userData = JSON.parse(userStr);

        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id_pedido: parseInt(idPedido),
                id_remitente: userData.id_usuario,
                id_rol: userData.id_rol || (sessionStorage.getItem('isRunnerStatus') === 'true' ? 2 : 1),
                mensaje: text
            })
        });

        if (res.ok) {
            chatInput.value = ""; // Limpia la caja al enviar exitosamente
        } else {
            console.error("Error al guardar mensaje en el servidor");
        }
    } catch (err) {
        console.error("Error en petición de chat:", err);
    }
}
// ==========================================
// LÓGICA DE RESEÑAS DE LA APLICACIÓN (USUARIO)
// ==========================================
let calificacionAppSeleccionada = 0;

window.abrirModalResenaApp = function() {
    calificacionAppSeleccionada = 0;
    document.querySelectorAll('.star-app-btn').forEach(btn => {
        btn.classList.remove('text-amber-400');
        btn.classList.add('text-slate-300');
    });

    // Validación segura para no romper la app si el input no existe
    const inputComentario = document.getElementById('input-comentario-resena');
    if (inputComentario) {
        inputComentario.value = '';
    }

    const modal = document.getElementById('modal-resena-app');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.cerrarModalResenaApp = function() {
    const modal = document.getElementById('modal-resena-app');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
};

// Selección interactiva de estrellas
document.addEventListener('click', (e) => {
    const starBtn = e.target.closest('.star-app-btn');
    if (starBtn) {
        calificacionAppSeleccionada = parseInt(starBtn.dataset.value);
        document.querySelectorAll('.star-app-btn').forEach(btn => {
            const val = parseInt(btn.dataset.value);
            if (val <= calificacionAppSeleccionada) {
                btn.classList.add('text-amber-400');
                btn.classList.remove('text-slate-300');
            } else {
                btn.classList.remove('text-amber-400');
                btn.classList.add('text-slate-300');
            }
        });
    }
});

// Enviar reseña desde el modal
document.addEventListener('submit', async (e) => {
    if (e.target.id === 'form-resena-app') {
        e.preventDefault();

        if (calificacionAppSeleccionada === 0) {
            Swal.fire({
                title: 'Selecciona una puntuación',
                text: 'Por favor, selecciona cuántas estrellas le das a la app.',
                icon: 'warning',
                confirmButtonColor: '#2563eb'
            });
            return;
        }

        const usuarioStr = localStorage.getItem('usuario') || sessionStorage.getItem('usuario');
        if (!usuarioStr) return;
        const usuario = JSON.parse(usuarioStr);
        const comentario = document.getElementById('input-comentario-resena').value.trim();

        try {
            const res = await fetch('/api/resenas-app', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id_usuario: usuario.id_usuario,
                    calificacion: calificacionAppSeleccionada,
                    comentario: comentario
                })
            });

            const data = await res.json();
            if (res.ok && data.success) {
                Swal.fire({
                    title: '¡Gracias por tu opinión!',
                    text: 'Tu reseña ha sido enviada con éxito.',
                    icon: 'success',
                    confirmButtonColor: '#2563eb'
                });
                cerrarModalResenaApp();
            } else {
                Swal.fire({
                    title: 'Error',
                    text: data.error || 'No se pudo guardar tu reseña.',
                    icon: 'error',
                    confirmButtonColor: '#2563eb'
                });
            }
        } catch (err) {
            console.error('Error al enviar reseña:', err);
            Swal.fire({
                title: 'Error de conexión',
                text: 'No se pudo conectar con el servidor.',
                icon: 'error',
                confirmButtonColor: '#2563eb'
            });
        }
    }
});


// ==========================================
// MÓDULO ADMIN: VISUALIZAR RESEÑAS DE LA APP
// ==========================================
async function cargarResenasAdmin() {
    const contenedor = document.getElementById('contenedor-resenas-admin');
    if (!contenedor) return;

    contenedor.innerHTML = '<div class="flex justify-center py-8"><i data-lucide="loader-2" class="w-6 h-6 text-indigo-600 animate-spin"></i></div>';
    if (window.lucide) lucide.createIcons();

    try {
        // Obtener el token guardado en la sesión
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');

        const res = await fetch('/api/admin/resenas-app', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!res.ok) throw new Error("Error al consultar reseñas");
        const resenas = await res.json();

        if (resenas.length === 0) {
            contenedor.innerHTML = `
                <div class="bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
                    <p class="text-[13px] font-medium text-slate-500">Aún no hay reseñas registradas sobre la aplicación.</p>
                </div>`;
            return;
        }

        let html = '<p class="text-[12px] font-bold text-slate-800 uppercase mb-3">Opiniones y Calificaciones de Usuarios</p>';

        resenas.forEach(r => {
            const estrellas = '★'.repeat(r.calificacion) + '☆'.repeat(5 - r.calificacion);
            const fecha = new Date(r.fecha_creacion).toLocaleDateString('es-PE', {
                day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
            });

            html += `
                <div class="bg-white border border-slate-200 rounded-xl p-3.5 mb-3 shadow-sm">
                    <div class="flex justify-between items-start mb-1.5">
                        <div>
                            <p class="text-[13px] font-bold text-slate-900">${r.nombre_completo || 'Usuario'}</p>
                            <p class="text-[10px] text-slate-400">${r.carrera || 'Estudiante'} • ${r.codigo || ''}</p>
                        </div>
                        <span class="text-amber-400 font-bold text-sm tracking-wider">${estrellas}</span>
                    </div>

                    <div class="bg-slate-50 p-2.5 rounded-lg border border-slate-100 mt-2">
                        <p class="text-[11.5px] text-slate-700 leading-relaxed font-normal">"${r.comentario || 'Sin comentario escrito.'}"</p>
                        <p class="text-[9px] text-slate-400 mt-1.5 text-right">${fecha}</p>
                    </div>
                </div>
            `;
        });

        contenedor.innerHTML = html;

    } catch (err) {
        console.error("Error al cargar reseñas admin:", err);
        contenedor.innerHTML = '<p class="text-red-500 text-[11px] text-center py-4">Error al conectar con el servidor.</p>';
    }
}
// Exponer función globalmente para que pueda llamarse desde el HTML o SweetAlert
window.cargarResenasAdmin = cargarResenasAdmin;

// Vincular directamente el botón "6. ⭐ Reseñas"
const btnModResenas = document.getElementById('btn-mod-resenas');
if (btnModResenas) {
    btnModResenas.addEventListener('click', () => {
        mostrarModulo('mod-resenas');
        cargarResenasAdmin();
    });
}
// ==========================================
// EXPOSICIÓN GLOBAL DE MODALES PARA EL HTML
// ==========================================
window.abrirModalEditarPerfil = function() {
    if (typeof cargarDatosPerfil === 'function') cargarDatosPerfil();
    const modal = document.getElementById('modal-editar-perfil');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.cerrarModalEditarPerfil = function() {
    const modal = document.getElementById('modal-editar-perfil');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
};

window.abrirModalReporte = function() {
    const inputMotivo = document.getElementById('input-motivo-reporte');
    if (inputMotivo) inputMotivo.value = '';
    const modal = document.getElementById('modal-reportar-incidencia');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.cerrarModalReporte = function() {
    const modal = document.getElementById('modal-reportar-incidencia');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
};

window.abrirModalResenaApp = function() {
    const inputComentario = document.getElementById('input-comentario-resena');
    if (inputComentario) inputComentario.value = '';
    const modal = document.getElementById('modal-resena-app');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.cerrarModalResenaApp = function() {
    const modal = document.getElementById('modal-resena-app');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
};
// Variable temporal para mantener la imagen comprimida antes de confirmar
let fotoPerfilComprimidaTemp = null;

// Variable global temporal para mantener la imagen comprimida
window.fotoPerfilComprimidaTemp = null;

// 1. SELECCIONAR Y COMPRIMIR LA IMAGEN (MUESTRA EL MODAL)
window.previsualizarFotoPerfil = function(event) {
    const file = event.target ? event.target.files[0] : null;
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        Swal.fire({ title: 'Error', text: 'Selecciona un archivo de imagen válido.', icon: 'error', confirmButtonColor: '#2563eb' });
        return;
    }

    Swal.fire({
        title: 'Procesando imagen...',
        text: 'Optimizando foto para previsualización',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            // Redimensionar a máximo 500x500 px
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const maxSize = 500;

            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > maxSize) {
                    height *= maxSize / width;
                    width = maxSize;
                }
            } else {
                if (height > maxSize) {
                    width *= maxSize / height;
                    height = maxSize;
                }
            }

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            // Guardar Base64 comprimido en la variable global
            window.fotoPerfilComprimidaTemp = canvas.toDataURL('image/jpeg', 0.70);

            // Mostrar modal de confirmación
            Swal.fire({
                title: '¿Usar esta foto de perfil?',
                html: `
                    <div class="flex flex-col items-center justify-center my-2">
                        <div class="w-36 h-36 rounded-full overflow-hidden border-4 border-blue-600 shadow-md">
                            <img src="${window.fotoPerfilComprimidaTemp}" class="w-full h-full object-cover" />
                        </div>
                    </div>
                `,
                showCancelButton: true,
                confirmButtonColor: '#2563eb',
                cancelButtonColor: '#dc2626',
                confirmButtonText: 'Sí, guardar foto',
                cancelButtonText: 'Cancelar',
                allowOutsideClick: false
            }).then((result) => {
                if (result.isConfirmed) {
                    window.guardarFotoPerfilConfirmada();
                } else {
                    window.fotoPerfilComprimidaTemp = null;
                    if (event.target) event.target.value = '';
                }
            });
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
};

// 2. GUARDAR LA FOTO EN EL SERVIDOR (GLOBAL PARA EVITAR ERRORES DE SCOPE)
window.guardarFotoPerfilConfirmada = async function() {
    if (!window.fotoPerfilComprimidaTemp) return;

    Swal.fire({
        title: 'Guardando foto...',
        text: 'Sincronizando con el servidor...',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    let token = sessionStorage.getItem('token') || localStorage.getItem('token');
    let usuarioStr = sessionStorage.getItem('usuario') || localStorage.getItem('usuario');
    let usuario = usuarioStr ? JSON.parse(usuarioStr) : {};
    const idUsuarioLocal = usuario.id_usuario || usuario.id;

    if (!idUsuarioLocal) {
        Swal.fire({ 
            title: 'Error de sesión', 
            text: 'No se pudo identificar al usuario.', 
            icon: 'error', 
            confirmButtonColor: '#2563eb' 
        });
        return;
    }

    try {
        const res = await fetch('/api/usuarios/foto', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': token ? `Bearer ${token}` : ''
            },
            body: JSON.stringify({
                id_usuario: idUsuarioLocal,
                foto_perfil: window.fotoPerfilComprimidaTemp
            })
        });

        const data = await res.json();

        if (res.ok) {
            // Actualizar vista previa en la interfaz
            const imgPreview = document.getElementById('profile-img-preview');
            if (imgPreview) imgPreview.src = window.fotoPerfilComprimidaTemp;

            // Actualizar sesión local
            usuario.foto_perfil = window.fotoPerfilComprimidaTemp;
            sessionStorage.setItem('usuario', JSON.stringify(usuario));
            localStorage.setItem('usuario', JSON.stringify(usuario));

            Swal.fire({
                title: '¡Foto actualizada!',
                text: 'Tu foto de perfil se ha guardado correctamente.',
                icon: 'success',
                confirmButtonColor: '#2563eb'
            });
        } else {
            Swal.fire({ 
                title: 'Error al guardar', 
                text: data.error || 'No se pudo procesar la imagen.', 
                icon: 'error', 
                confirmButtonColor: '#2563eb' 
            });
        }
    } catch (err) {
        console.error('Error al subir foto de perfil:', err);
        Swal.fire({ 
            title: 'Error de conexión', 
            text: 'Ocurrió un error al conectar con el servidor.', 
            icon: 'error', 
            confirmButtonColor: '#2563eb' 
        });
    } finally {
        window.fotoPerfilComprimidaTemp = null;
    }
};
// ==========================================
// REGISTRO DE EVENTOS DE NAVEGACIÓN EN ADMIN
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const btnModUsuarios = document.getElementById('btn-mod-usuarios');
    const btnModPedidos = document.getElementById('btn-mod-pedidos');
    const btnModAuditoria = document.getElementById('btn-mod-auditoria');
    const btnModKpi = document.getElementById('btn-mod-kpi');
    const btnModTiendas = document.getElementById('btn-mod-tiendas');
    const btnModResenas = document.getElementById('btn-mod-resenas');

    if (btnModUsuarios) {
        btnModUsuarios.addEventListener('click', () => {
            window.mostrarModulo('mod-usuarios');
            if (typeof cargarUsuariosAdmin === 'function') cargarUsuariosAdmin();
        });
    }

    if (btnModPedidos) {
        btnModPedidos.addEventListener('click', () => {
            window.mostrarModulo('mod-pedidos');
            if (typeof cargarOperacionesAdmin === 'function') cargarOperacionesAdmin();
        });
    }

    if (btnModAuditoria) {
        btnModAuditoria.addEventListener('click', () => {
            window.mostrarModulo('mod-auditoria');
            if (typeof cargarReportesAdmin === 'function') cargarReportesAdmin();
        });
    }

    if (btnModKpi) {
        btnModKpi.addEventListener('click', () => {
            window.mostrarModulo('mod-kpi');
            if (typeof cargarKPIsAdmin === 'function') cargarKPIsAdmin();
        });
    }

    if (btnModTiendas) {
        btnModTiendas.addEventListener('click', () => {
            window.mostrarModulo('mod-tiendas');
            if (typeof cargarTiendasAdmin === 'function') cargarTiendasAdmin();
        });
    }

    if (btnModResenas) {
        btnModResenas.addEventListener('click', () => {
            window.mostrarModulo('mod-resenas');
            if (typeof cargarResenasAdmin === 'function') cargarResenasAdmin();
        });
    }
});

async function cargarHistorialPedidos() {
    try {
        const userStr = sessionStorage.getItem('usuario') || localStorage.getItem('usuario');
        if (!userStr) return;

        const userData = JSON.parse(userStr);
        if (!userData || !userData.id_usuario) return;

        const res = await fetch(`/api/pedidos/historial/${userData.id_usuario}`);
        if (!res.ok) throw new Error('Error al obtener el historial del alumno');

        const historial = await res.json();
        const contenedor = document.getElementById('contenedor-historial');
        if (!contenedor) return;

        // Filtrar últimos 5 días
        const cincoDiasMs = 5 * 24 * 60 * 60 * 1000;
        const ahora = Date.now();
        const historialReciente = (historial || []).filter((p) => {
            const rawFecha = p.fecha_pedido || p.fecha_creacion || p.createdAt;
            if (!rawFecha) return true; // Si el backend ya lo filtró, lo dejamos pasar
            const fechaMs = new Date(rawFecha).getTime();
            return !isNaN(fechaMs) && (ahora - fechaMs) <= cincoDiasMs;
        });

        if (historialReciente.length === 0) {
            contenedor.innerHTML = `
                <p class="text-[12.5px] text-slate-400 text-center py-8">
                    No tienes pedidos finalizados o cancelados en los últimos 5 días.
                </p>`;
            return;
        }

        contenedor.innerHTML = '';

        historialReciente.forEach(pedido => {
            const estadoLimpio = (pedido.estado || '').trim().toLowerCase();
            const esEntregado = estadoLimpio === 'entregado' || estadoLimpio === 'finalizado';
            const esCancelado = estadoLimpio === 'cancelado';
            const runnerNombre = pedido.runner_nombre || pedido.nombre_runner || '';

            let botonCalificar = '';
            if (esEntregado) {
                if (pedido.calificacion) {
                    botonCalificar = `<span class="text-[11px] font-semibold text-amber-500 px-2">★ ${pedido.calificacion} calificado</span>`;
                } else if (pedido.id_runner) {
                    const runnerSafe = (runnerNombre || 'Runner').replace(/'/g, "\\'");
                    botonCalificar = `
                        <button onclick="abrirModalCalificacion(${pedido.id_pedido}, ${pedido.id_runner}, '${runnerSafe}')" class="flex-1 py-1.5 px-3 rounded-xl bg-amber-50 text-amber-700 text-[11px] font-semibold hover:bg-amber-100 transition-colors flex items-center justify-center gap-1">
                            ⭐ Calificar Runner
                        </button>`;
                }
            }

            const card = document.createElement('div');
            card.className = "rounded-2xl border border-slate-100 bg-white p-4 mb-3 shadow-sm";
            card.innerHTML = `
                <div class="flex items-center justify-between mb-2">
                    <span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                        esEntregado ? 'bg-emerald-100 text-emerald-700' : 
                        esCancelado ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'
                    }">
                        ${pedido.estado}
                    </span>
                    <span class="text-[11px] font-mono font-semibold text-slate-400">#${String(pedido.id_pedido).padStart(4, '0')}</span>
                </div>

                <p class="text-[13px] font-bold text-slate-900 leading-snug">
                    ${pedido.productos_resumen || 'Detalle del pedido'} • ${pedido.ubicacion_entrega || 'Sin ubicación'}
                </p>
                <p class="text-[11px] text-slate-400 mt-1">
                    Runner: <span class="text-slate-600 font-medium">${runnerNombre || 'Sin asignar'}</span>
                </p>

                <div class="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-50">
                    <button onclick="showTab('inicio')" class="flex-1 py-1.5 px-3 rounded-xl border border-slate-200 text-blue-600 text-[11px] font-semibold hover:bg-blue-50 transition-colors flex items-center justify-center gap-1">
                        <i data-lucide="rotate-ccw" class="w-3 h-3"></i> Volver a pedir
                    </button>
                    ${botonCalificar}
                </div>
            `;
            contenedor.appendChild(card);
        });

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }

    } catch (error) {
        console.error("Error al cargar historial del alumno:", error);
    }
}
window.cargarHistorialPedidos = cargarHistorialPedidos;



// ==========================================
// RECUPERACIÓN DE CONTRASEÑA
// ==========================================
window.recuperarContrasenaModal = async function() {
    const { value: correo, isConfirmed } = await Swal.fire({
        title: 'Recuperar Contraseña',
        text: 'Ingresa tu correo o código para enviarte las instrucciones de recuperación:',
        input: 'text',
        inputPlaceholder: 'Ej: mi_correo@gmail.com o U21227585',
        showCancelButton: true,
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Enviar enlace',
        cancelButtonText: 'Cancelar',
        inputValidator: (value) => {
            if (!value || !value.trim()) {
                return 'Debes ingresar un correo o código válido.';
            }
        }
    });

    if (!isConfirmed || !correo) return;

    try {
        Swal.fire({
            title: 'Enviando solicitud...',
            text: 'Por favor espera un momento.',
            allowOutsideClick: false,
            didOpen: () => { Swal.showLoading(); }
        });

        const respuesta = await fetch('/api/auth/recuperar-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ correo: correo.trim() })
        });

        const contentType = respuesta.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
            throw new Error("El servidor devolvió un error de ruta no encontrada.");
        }

        const data = await respuesta.json();

        if (respuesta.ok) {
            Swal.fire({
                title: '¡Correo enviado!',
                text: data.mensaje || 'Se han enviado las instrucciones a tu correo.',
                icon: 'success',
                confirmButtonColor: '#2563eb'
            });
        } else {
            Swal.fire({
                title: 'Atención',
                text: data.error || 'No se encontró una cuenta vinculada a este usuario.',
                icon: 'warning',
                confirmButtonColor: '#2563eb'
            });
        }
    } catch (error) {
        console.error("Error al solicitar recuperación:", error);
        Swal.fire({
            title: 'Error de conexión',
            text: 'Ocurrió un problema al procesar tu solicitud en el servidor.',
            icon: 'error',
            confirmButtonColor: '#2563eb'
        });
    }
};
// Detectar si la página se abrió desde el enlace del correo de recuperación
window.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const tokenReset = urlParams.get('token');
    const esReset = urlParams.get('reset');

    if (esReset && tokenReset) {
        const { value: nuevaPassword, isConfirmed } = await Swal.fire({
    title: 'Nueva Contraseña',
    html: `
        <p class="text-[13px] text-slate-500 mb-3">Ingresa tu nueva contraseña para la cuenta:</p>
        <div class="relative w-full max-w-xs mx-auto">
            <input id="swal-nueva-password" type="password" placeholder="Mínimo 6 caracteres"
                autocomplete="new-password" autocapitalize="off" autocorrect="off"
                class="w-full border border-slate-300 p-3 pr-11 rounded-xl text-slate-900 bg-slate-50 text-[14px] focus:outline-none focus:ring-2 focus:ring-blue-500">
            <button type="button" id="swal-toggle-password" aria-label="Mostrar contraseña"
                class="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600">
                <i data-lucide="eye" class="w-5 h-5"></i>
            </button>
        </div>`,
    confirmButtonColor: '#2563eb',
    confirmButtonText: 'Guardar nueva contraseña',
    allowOutsideClick: false,
    focusConfirm: false,
    didOpen: () => {
        const input = document.getElementById('swal-nueva-password');
        const btn = document.getElementById('swal-toggle-password');
        if (window.lucide) lucide.createIcons();
        input.focus();

        // Ojito: mostrar / ocultar
        btn.addEventListener('click', () => {
            const mostrar = input.type === 'password';
            input.type = mostrar ? 'text' : 'password';
            btn.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
            btn.innerHTML = `<i data-lucide="${mostrar ? 'eye-off' : 'eye'}" class="w-5 h-5"></i>`;
            if (window.lucide) lucide.createIcons();
            input.focus();
        });

        // Enter para guardar
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') Swal.clickConfirm();
        });
    },
    preConfirm: () => {
        const valor = document.getElementById('swal-nueva-password').value;
        if (!valor || valor.length < 6) {
            Swal.showValidationMessage('La contraseña debe tener al menos 6 caracteres.');
            return false;
        }
        return valor;
    }
});

        if (isConfirmed && nuevaPassword) {
            try {
                Swal.fire({
                    title: 'Actualizando...',
                    text: 'Guardando tu nueva contraseña.',
                    allowOutsideClick: false,
                    didOpen: () => { Swal.showLoading(); }
                });

                const respuesta = await fetch('/api/auth/actualizar-password-token', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token: tokenReset, nuevaPassword })
                });

                const data = await respuesta.json();

                if (respuesta.ok) {
                    await Swal.fire({
                        title: '¡Listo!',
                        text: 'Tu contraseña ha sido actualizada correctamente. Ya puedes iniciar sesión.',
                        icon: 'success',
                        confirmButtonColor: '#2563eb'
                    });
                    // Limpiar la URL para quitar el token
                    window.location.href = window.location.pathname;
                } else {
                    Swal.fire({
                        title: 'Error',
                        text: data.error || 'El enlace expiró o no es válido.',
                        icon: 'error',
                        confirmButtonColor: '#2563eb'
                    });
                }
            } catch (err) {
                console.error(err);
                Swal.fire({
                    title: 'Error de red',
                    text: 'No se pudo conectar con el servidor.',
                    icon: 'error',
                    confirmButtonColor: '#2563eb'
                });
            }
        }
    }

});

// ==========================================
// CARRUSEL AUTOMÁTICO DE DESTACADOS (INICIO)
// ==========================================
let indiceCarrusel = 0;
let totalSlidesCarrusel = 4;

window.moverCarruselDestacados = function(direccion) {
    const track = document.getElementById('carrusel-track');
    if (!track) return;

    indiceCarrusel = (indiceCarrusel + direccion + totalSlidesCarrusel) % totalSlidesCarrusel;
    track.style.transform = `translateX(-${indiceCarrusel * 100}%)`;

    document.querySelectorAll('.carrusel-dot').forEach((dot, idx) => {
        if (idx === indiceCarrusel) {
    dot.classList.remove('w-1.5', 'bg-white/40');
    dot.classList.add('w-5', 'bg-white');
} else {
    dot.classList.remove('w-5', 'bg-white');
    dot.classList.add('w-1.5', 'bg-white/40');
}
    });
};

// ===== DESTACADOS UTP: productos top reales desde la BD =====
window.destacadosUTP = [];

function textoSeguroDestacado(t) {
    return String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function imagenDestacadoHTML(p) {
    const c = String(p.categoria || '').toLowerCase();
    const n = String(p.nombre || '').toLowerCase();
    const emoji = n.includes('pizza') ? '🍕'
            : n.includes('burger') || n.includes('hamburg') ? '🍔'
            : c.includes('almuerzo') ? '🍱'
            : c.includes('til') ? '📁' : '🥤';
    const img = (p.imagen || '').trim();
    if (img && img !== 'placeholder.jpg') {
        return `<img src="${textoSeguroDestacado(img)}" alt="${textoSeguroDestacado(p.nombre)}"
            class="w-full h-full object-cover" onerror="this.parentElement.textContent='${emoji}'">`;
    }
    return emoji;
}

window.agregarDestacadoUTP = function (id) {
    const p = (window.destacadosUTP || []).find(x => Number(x.id_producto) === Number(id));
    if (!p) return;
    agregarAlCarrito(p.id_producto, p.nombre, p.precio);
    Swal.fire({ toast: true, position: 'top', icon: 'success', title: 'Añadido al carrito', showConfirmButton: false, timer: 1200 });
};

window.cargarDestacadosUTP = async function () {
    const track = document.getElementById('carrusel-track');
    if (!track) return;
    try {
        const res = await fetch('/api/productos/top');
        if (!res.ok) return;                       // si falla, quedan los slides fijos
        const top = await res.json();
        if (!Array.isArray(top) || top.length === 0) return;

        window.destacadosUTP = top;

        track.innerHTML = top.map((p, idx) => `
    <div class="w-full shrink-0 px-4 pt-4 pb-8 flex items-center justify-between gap-3.5 bg-gradient-to-br from-blue-600 via-blue-500 to-cyan-500 text-white relative overflow-hidden">
  <div class="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/20 blur-2xl pointer-events-none destacado-blob-a"></div>
  <div class="absolute -left-6 -bottom-10 w-32 h-32 rounded-full bg-cyan-200/30 blur-2xl pointer-events-none destacado-blob-b"></div>
  <div class="absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none destacado-brillo"></div>

    <div class="flex-1 min-w-0 z-10">
      <div class="flex items-center gap-1.5 mb-2 min-w-0">
        <span class="inline-flex items-center gap-1 min-w-0 bg-white/15 backdrop-blur border border-white/25 text-white text-[9.5px] font-bold px-2 py-0.5 rounded-full">
          <span class="truncate">📍 ${textoSeguroDestacado(p.tienda)}${p.ubicacion ? ' • ' + textoSeguroDestacado(p.ubicacion) : ''}</span>
        </span>
        ${idx === 0 ? '<span class="shrink-0 bg-amber-300 text-amber-900 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md">TOP #1</span>' : ''}
      </div>

      <h3 class="text-[16px] font-extrabold text-white leading-tight truncate">${textoSeguroDestacado(p.nombre)}</h3>
      <p class="text-[11px] text-white/80 line-clamp-2 leading-snug mt-0.5 mb-3">
        ${textoSeguroDestacado(p.descripcion || 'Favorito de los estudiantes en campus')}
      </p>

      <div class="flex items-center gap-3">
        <span class="font-mono-stat text-[16px] font-extrabold text-white tracking-tight">S/ ${Number(p.precio).toFixed(2)}</span>
        <button onclick="agregarDestacadoUTP(${Number(p.id_producto)})"
          class="px-4 py-2 rounded-full bg-white text-blue-700 hover:bg-blue-50 active:scale-95 text-[11px] font-extrabold flex items-center gap-1 transition-all shadow-lg shadow-blue-900/30">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i> Añadir
        </button>
      </div>
    </div>

    <div class="w-[92px] h-[92px] rounded-3xl bg-white/15 backdrop-blur border border-white/25 shadow-xl flex items-center justify-center text-5xl shrink-0 overflow-hidden z-10">
      ${imagenDestacadoHTML(p)}
    </div>
  </div>`).join('');

        const dots = document.querySelector('.carrusel-dot')?.parentElement;
        if (dots) {
            dots.innerHTML = top.map((_, i) =>
            `<span class="carrusel-dot ${i === 0 ? 'w-5 bg-white' : 'w-1.5 bg-white/40'} h-1.5 rounded-full transition-all"></span>`
            ).join('');
        }

        totalSlidesCarrusel = top.length;
        indiceCarrusel = 0;
        track.style.transform = 'translateX(0)';
        if (window.lucide) lucide.createIcons();
    } catch (e) {
        console.error('No se pudieron cargar los destacados:', e);
    }
};

window.addEventListener('DOMContentLoaded', () => window.cargarDestacadosUTP());

// ===== SWIPE TÁCTIL DEL CARRUSEL =====
(function () {
    const track = document.getElementById('carrusel-track');
    if (!track) return;
    const contenedor = track.parentElement;

    let inicioX = 0, inicioY = 0, deltaX = 0;
    let arrastrando = false, ejeDecidido = false, esHorizontal = false;

    contenedor.addEventListener('touchstart', (e) => {
        carruselAutoplayActivo = false;
    clearTimeout(timerReanudarCarrusel);
        const t = e.touches[0];
        inicioX = t.clientX;
        inicioY = t.clientY;
        deltaX = 0;
        arrastrando = true;
        ejeDecidido = false;
        esHorizontal = false;
        track.style.transition = 'none'; // el track sigue al dedo sin retraso
    }, { passive: true });

    contenedor.addEventListener('touchmove', (e) => {
        if (!arrastrando) return;
        const t = e.touches[0];
        const dx = t.clientX - inicioX;
        const dy = t.clientY - inicioY;

        // Decidir si el gesto es horizontal o vertical (scroll de página)
        if (!ejeDecidido && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
            ejeDecidido = true;
            esHorizontal = Math.abs(dx) > Math.abs(dy);
        }
        if (!esHorizontal) return;

        deltaX = dx;
        const ancho = contenedor.offsetWidth;
        const base = -indiceCarrusel * ancho;
        track.style.transform = `translateX(${base + deltaX}px)`;
    }, { passive: true });

    function terminar() {
    if (!arrastrando) return;
    arrastrando = false;

    clearTimeout(timerReanudarCarrusel);
    timerReanudarCarrusel = setTimeout(() => {
        carruselAutoplayActivo = true;
    }, ESPERA_REANUDAR_CARRUSEL);

    track.style.transition = ''; // vuelve la animación del CSS

    const umbral = contenedor.offsetWidth * 0.2; // 20% del ancho
    if (esHorizontal && deltaX < -umbral) {
        window.moverCarruselDestacados(1);
    } else if (esHorizontal && deltaX > umbral) {
        window.moverCarruselDestacados(-1);
    } else {
        track.style.transform = `translateX(-${indiceCarrusel * 100}%)`;
    }
}

    contenedor.addEventListener('touchend', terminar);
    contenedor.addEventListener('touchcancel', terminar);
})();

window.abrirModalPostulacion = function() {
    const modal = document.getElementById('postular-runner');
    if (modal) {
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
    }
};

// Barra superior: al bajar, el azul se difumina hacia el contenido
(function () {
    const barra = document.getElementById('role-switcher-bar');
    const scroller = document.querySelector('.flex-1.overflow-y-auto.pb-2');
    if (!barra || !scroller) return;
    const actualizar = () => barra.classList.toggle('con-scroll', scroller.scrollTop > 10);
    scroller.addEventListener('scroll', actualizar, { passive: true });
    actualizar();
})();

// ===== CERRAR MODALES AL TOCAR FUERA (zona en blanco) =====
(function activarCierreAlTocarFuera() {
    const ocultar = (el) => { el.classList.add('hidden'); el.classList.remove('flex'); };

    // id del modal → cómo se cierra. Los que tienen lógica propia usan su función.
    const MODALES = {
        'cart-modal':                ocultar,
        'product-modal':             ocultar,
        'specify-modal':             ocultar,
        'chat-modal':                () => window.cerrarChat && window.cerrarChat(),
        'modal-editar-perfil':       () => window.cerrarModalEditarPerfil && window.cerrarModalEditarPerfil(),
        'modal-reportar-incidencia': () => window.cerrarModalReporte && window.cerrarModalReporte(),
        'modal-resena-app':          () => window.cerrarModalResenaApp && window.cerrarModalResenaApp(),
        'modal-nueva-tienda':        () => window.cerrarModalNuevaTienda && window.cerrarModalNuevaTienda(),
        'modal-nuevo-producto':      () => window.cerrarModalNuevoProducto && window.cerrarModalNuevoProducto(),
    };

    // Recordamos dónde empezó la pulsación: si alguien arrastra desde dentro de la
    // tarjeta (por ejemplo, para seleccionar texto) y suelta fuera, NO debe cerrarse.
    let origenPulsacion = null;
    document.addEventListener('pointerdown', (e) => { origenPulsacion = e.target; }, true);

    document.addEventListener('click', (e) => {
        const fondo = e.target;
        if (!fondo || !fondo.id || !MODALES[fondo.id]) return;   // solo si tocó el fondo del propio modal
        if (origenPulsacion !== fondo) return;                    // la pulsación empezó dentro: no cerrar
        if (fondo.classList.contains('hidden')) return;           // ya está cerrado
        MODALES[fondo.id](fondo);
    });

    // De regalo: en computadora, la tecla Esc cierra el último modal abierto
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        const abierto = Object.keys(MODALES)
            .map(id => document.getElementById(id))
            .filter(el => el && !el.classList.contains('hidden'))
            .pop();
        if (abierto) MODALES[abierto.id](abierto);
    });
})();