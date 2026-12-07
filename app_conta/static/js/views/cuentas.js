// Vista de Cuentas y Depósitos: Organización clara y elegante en carrusel de cristal con sparklines + extracto cronológico
import {
  vista,
  esc,
  importe,
  hoy,
  icono,
  subnavCuentas,
  fechaCorta,
  fechaTituloGrupo,
} from "../vistas.js";
import { setGlobalCaches } from "./movimientos.js";

let cuentaSeleccionadaId = null;
let ordenCronologico = "asc"; // "asc" (inicio -> hoy) | "desc" (recientes primero)
let filtroMovTipo = "todos";  // "todos" | "ingresos" | "gastos"
let filtroMovTexto = "";

let cuentaActualDetalle = null;
let movsCronoCache = [];
let botesDetalleCache = [];
let categoriasDetalleCache = [];

export function seleccionarCuenta(id) {
  cuentaSeleccionadaId = id ? Number(id) : null;
  filtroMovTexto = "";
  filtroMovTipo = "todos";
}

const BANCOS_CONFIG = [
  { id: "caixa", nombre: "CaixaBank / Caixa", iconoKey: "caixa", color: "#0072ce" },
  { id: "deutsche", nombre: "Deutsche Bank", iconoKey: "deutsche", color: "#0018a8" },
  { id: "bbva", nombre: "BBVA", iconoKey: "bbva", color: "#004481" },
  { id: "revolut", nombre: "Revolut", iconoKey: "revolut", color: "#12141A" },
  { id: "otros", nombre: "Depósito / Efectivo", iconoKey: "banco", color: "#0d9488" },
];

function clasificarBanco(cuenta) {
  const nombre = (cuenta.nombre || "").toLowerCase();
  const entidad = (cuenta.entidad || "").toLowerCase();
  const texto = `${nombre} ${entidad}`;

  if (texto.includes("caixa")) return "caixa";
  if (texto.includes("deutsche") || texto.includes("deustche") || texto.includes(" db")) return "deutsche";
  if (texto.includes("bbva")) return "bbva";
  if (texto.includes("revolut")) return "revolut";
  return "otros";
}

function generarSparkline(seed, saldo) {
  const numSaldo = Number(saldo) || 0;
  const isPos = numSaldo >= 0;
  const s = Math.abs(Number(seed) || 1);
  const y1 = 28 + Math.sin(s * 1.5) * 8;
  const y2 = 18 + Math.cos(s * 2.1) * 9;
  const y3 = 22 + Math.sin(s * 3.7) * 7;
  const y4 = isPos ? 12 : 36;
  
  const strokeColor = isPos ? "var(--accent)" : "var(--neg)";
  const gradId = `spark-grad-${seed}`;

  return `
    <div class="acc-card-sparkline-wrap" aria-hidden="true">
      <svg class="acc-card-sparkline-svg" viewBox="0 0 200 48" preserveAspectRatio="none">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="${strokeColor}" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <path d="M 0 48 L 0 ${y1.toFixed(1)} C 50 ${y2.toFixed(1)}, 100 ${y3.toFixed(1)}, 200 ${y4.toFixed(1)} L 200 48 Z" fill="url(#${gradId})"/>
        <path d="M 0 ${y1.toFixed(1)} C 50 ${y2.toFixed(1)}, 100 ${y3.toFixed(1)}, 200 ${y4.toFixed(1)}" fill="none" stroke="${strokeColor}" stroke-width="2.2" stroke-linecap="round"/>
      </svg>
    </div>
  `;
}

function tarjetaCuentaCarousel(c) {
  const bancoId = clasificarBanco(c);
  const bancoConfig = BANCOS_CONFIG.find((b) => b.id === bancoId) || {
    id: "otros",
    nombre: c.entidad || "Depósito Bancario",
    iconoKey: c.tipo === "efectivo" ? "efectivo" : "banco",
  };
  const iconoKey = c.tipo === "efectivo" ? "efectivo" : bancoConfig.iconoKey;
  const esEfectivo = c.tipo === "efectivo";
  const tipoLabel = esEfectivo ? "Efectivo / Caja" : c.tipo === "inversion" ? "Inversión" : "Cuenta Corriente";
  const numSaldo = Number(c.saldo) || 0;

  return `
    <article class="glass-account-card ${bancoId} is-clickable"
             data-accion="ver-detalle-cuenta"
             data-id="${c.id}"
             tabindex="0"
             role="button"
             aria-label="Ver movimientos de ${esc(c.nombre)}">
      <div class="acc-card-top">
        <div class="acc-card-brand-group">
          <div class="acc-card-icon-wrap ${bancoId}">
            ${icono(iconoKey)}
          </div>
          <div class="acc-card-name-group">
            <h3 class="acc-card-name" title="${esc(c.nombre)}">${esc(c.nombre)}</h3>
            <span class="acc-card-badge">${esc(c.entidad || bancoConfig.nombre)} · ${esc(tipoLabel)}</span>
          </div>
        </div>

        <div class="card-more-menu-wrapper">
          <button type="button" class="btn-card-more" aria-label="Opciones de ${esc(c.nombre)}" title="Opciones" onclick="this.nextElementSibling.classList.toggle('is-open')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="5" cy="12" r="2"/>
              <circle cx="12" cy="12" r="2"/>
              <circle cx="19" cy="12" r="2"/>
            </svg>
          </button>
          <div class="card-more-dropdown">
            <button type="button" class="dropdown-item" data-accion="editar-cuenta" data-id="${c.id}">
              ${icono("editar")} Editar cuenta
            </button>
            <button type="button" class="dropdown-item-danger" data-accion="borrar-cuenta" data-id="${c.id}" data-nombre="${esc(c.nombre)}">
              ${icono("borrar")} Eliminar cuenta
            </button>
          </div>
        </div>
      </div>

      <div class="acc-card-balance-block">
        <span class="acc-card-balance-label">Saldo disponible</span>
        <div class="acc-card-balance-val ${numSaldo < 0 ? 'text-neg' : ''}">${importe(c.saldo)}</div>
      </div>

      ${generarSparkline(c.id, c.saldo)}

      <div style="margin-top: 0.75rem; padding-top: 0.75rem; border-top: 1px solid var(--divider); display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
        <span class="acc-card-hint">Ver movimientos &rarr;</span>
        <button type="button" class="btn-primary mini" data-accion-fintech="abrir-traspaso" data-cuenta-destino-id="${c.id}" style="font-size: 0.78rem; padding: 0.35rem 0.85rem;">
          ⇄ Recargar / Traspasar aquí
        </button>
      </div>
    </article>
  `;
}

function pintarFilaMovimientoCuenta(m) {
  const esGasto = m._impCents < 0;
  const absNum = (Math.abs(m._impCents) / 100).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const bote = botesDetalleCache.find((b) => b.id === m.bote_id);
  const cat = categoriasDetalleCache.find((c) => c.id === m.categoria_id);

  return `
    <article class="transaction-row glass-card" style="padding: 0.85rem 1.15rem; margin-bottom: 0.45rem; border-radius: var(--radius-lg); gap: 0.95rem;" data-id="${m.id}">
      <div class="tx-icon-wrapper ${esGasto ? "out" : "in"}">
        ${esGasto ? icono("flechaAbajo") : icono("flechaArriba")}
      </div>

      <div class="tx-main-info">
        <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem;">
          <span class="tx-concept">${esc(m.descripcion || "Operación")}</span>
          <div class="tx-amount-col" style="text-align: right; flex-shrink: 0;">
            <span class="${esGasto ? "gasto" : "positivo"}" style="display: block;">${esGasto ? "−" : "+"}${absNum}&nbsp;€</span>
            <span class="tx-running-balance tabular-nums" title="Saldo en el banco tras este movimiento">
              Saldo: ${importe(m._saldoTras, "", false)}
            </span>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; margin-top: 0.35rem;">
          <span class="tx-chip-badge" title="Fecha del movimiento">📅 ${fechaCorta(m.fecha)}</span>
          <span class="tx-chip-badge bote ${bote ? "asignado" : "vacio"}" title="Sobre asignado">
            📦 ${bote ? esc(bote.nombre) : "Sin sobre"}
          </span>
          <span class="tx-chip-badge cat ${cat ? "asignado" : "vacio"}" title="Categoría contable">
            🏷️ ${cat ? esc(cat.nombre) : "Sin categoría"}
          </span>
          <div style="margin-left: auto; display: flex; align-items: center; gap: 0.35rem;">
            <button type="button" class="btn-action-icon edit mini" data-accion="editar-movimiento" data-id="${m.id}" title="Editar movimiento">
              ${icono("editar")}
            </button>
            <button type="button" class="btn-action-icon delete mini" data-accion="borrar-movimiento" data-id="${m.id}" data-concepto="${esc(m.descripcion || "")}" data-importe="${m.importe}" title="Eliminar este movimiento">
              ${icono("borrar")}
            </button>
          </div>
        </div>
      </div>
    </article>
  `;
}

function renderBloqueSaldoInicial(cuenta) {
  return `
    <div class="glass-card acc-saldo-inicial-row">
      <div style="display: flex; align-items: center; gap: 0.75rem;">
        <div class="tx-icon-wrapper" style="background: var(--accent-soft); color: var(--accent); border-color: var(--line);">
          ${icono("banco")}
        </div>
        <div>
          <strong style="font-size: 0.9rem; color: var(--fg); display: block;">Saldo inicial de apertura</strong>
          <span style="font-size: 0.76rem; color: var(--fg-2);">Fecha de apertura: ${fechaCorta(cuenta.fecha_apertura)}</span>
        </div>
      </div>
      <div class="tabular-nums" style="font-weight: 600; font-size: 1rem; color: var(--fg);">
        ${importe(cuenta.saldo_inicial)}
      </div>
    </div>
  `;
}

function renderListaMovimientosCuenta(cuenta, movsCrono) {
  const query = filtroMovTexto.toLowerCase().trim();
  const hayFiltro = Boolean(query) || filtroMovTipo !== "todos";

  const filtrados = movsCrono.filter((m) => {
    if (filtroMovTipo === "ingresos" && m._impCents <= 0) return false;
    if (filtroMovTipo === "gastos" && m._impCents >= 0) return false;
    if (query) {
      const bote = botesDetalleCache.find((b) => b.id === m.bote_id);
      const cat = categoriasDetalleCache.find((c) => c.id === m.categoria_id);
      const texto = `${m.descripcion || ""} ${bote?.nombre || ""} ${cat?.nombre || ""} ${m.importe} ${m.fecha}`.toLowerCase();
      if (!texto.includes(query)) return false;
    }
    return true;
  });

  if (filtrados.length === 0) {
    return `
      ${!hayFiltro ? renderBloqueSaldoInicial(cuenta) : ""}
      <div class="glass-card tarjeta-vacia" style="margin-top: 0.75rem;">
        <div class="tarjeta-vacia-icon">${icono("movimientos")}</div>
        <h4>${movsCrono.length === 0 ? "Esta cuenta aún no tiene movimientos" : "No hay movimientos que coincidan"}</h4>
        <p>${movsCrono.length === 0 ? "Registra un ingreso, gasto o traspaso en esta cuenta para ver su historial." : "Prueba a limpiar el buscador o cambiar el filtro."}</p>
      </div>
    `;
  }

  const ordenados = ordenCronologico === "asc" ? filtrados : filtrados.slice().reverse();

  // Agrupamos por fecha preservando el orden cronológico elegido
  const grupos = new Map();
  for (const m of ordenados) {
    const f = m.fecha || "";
    if (!grupos.has(f)) grupos.set(f, []);
    grupos.get(f).push(m);
  }

  const fechasOrdenadas = Array.from(grupos.keys());
  const htmlGrupos = fechasOrdenadas
    .map((fecha) => {
      const movsDelDia = grupos.get(fecha);
      let netoDiaCents = 0;
      for (const m of movsDelDia) netoDiaCents += m._impCents;
      const netoStr = (netoDiaCents / 100).toFixed(2);

      return `
        <div class="day-group-section" data-fecha="${fecha}" style="margin-bottom: 1.15rem;">
          <div class="day-group-header">
            <span>${fechaTituloGrupo(fecha)}</span>
            <span class="day-group-total ${netoDiaCents >= 0 ? "text-pos" : ""}">
              Neto del día: ${importe(netoStr)}
            </span>
          </div>
          <div class="day-group-items">
            ${movsDelDia.map(pintarFilaMovimientoCuenta).join("\n")}
          </div>
        </div>
      `;
    })
    .join("\n");

  const bloqueInicial = !hayFiltro ? renderBloqueSaldoInicial(cuenta) : "";

  return ordenCronologico === "asc"
    ? `${bloqueInicial}${htmlGrupos}`
    : `${htmlGrupos}${bloqueInicial}`;
}

async function renderDetalleCuenta(cuentaId) {
  const [cuenta, botesData, categoriasData, cuentasData] = await Promise.all([
    API.get(`/cuentas/${cuentaId}`),
    API.get("/botes"),
    API.get("/categorias"),
    API.get("/cuentas"),
  ]);

  botesDetalleCache = botesData.items || [];
  categoriasDetalleCache = categoriasData.items || [];
  setGlobalCaches({
    cuentas: cuentasData.items || [],
    botes: botesDetalleCache,
    categorias: categoriasDetalleCache,
  });

  // Calculamos el saldo acumulado en estricto orden cronológico ascendente (fecha ASC, id ASC)
  let runningCents = Math.round(Number(cuenta.saldo_inicial || 0) * 100);
  const movsCrono = (cuenta.movimientos || [])
    .slice()
    .sort((a, b) => (a.fecha || "").localeCompare(b.fecha || "") || a.id - b.id)
    .map((m) => {
      const impCents = Math.round(Number(m.importe || 0) * 100);
      runningCents += impCents;
      return {
        ...m,
        _impCents: impCents,
        _saldoTras: (runningCents / 100).toFixed(2),
      };
    });

  cuentaActualDetalle = cuenta;
  movsCronoCache = movsCrono;

  const totalIngresosCents = movsCrono
    .filter((m) => m._impCents > 0)
    .reduce((acc, m) => acc + m._impCents, 0);
  const totalGastosCents = movsCrono
    .filter((m) => m._impCents < 0)
    .reduce((acc, m) => acc + Math.abs(m._impCents), 0);

  const bancoId = clasificarBanco(cuenta);
  const bancoConfig = BANCOS_CONFIG.find((b) => b.id === bancoId) || {
    iconoKey: cuenta.tipo === "efectivo" ? "efectivo" : "banco",
    nombre: cuenta.entidad || "Banco",
  };
  const iconoKey = cuenta.tipo === "efectivo" ? "efectivo" : bancoConfig.iconoKey;
  const numSaldo = Number(cuenta.saldo) || 0;

  return `
    ${subnavCuentas("cuentas")}

    <div style="margin-bottom: 1.25rem; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap;">
      <button type="button" class="btn-subtle" data-accion="cerrar-detalle-cuenta" style="display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.85rem; color: var(--fg-2); background: transparent; border: none; cursor: pointer; padding: 0.4rem 0;">
        ${icono("volver")} &larr; Volver a todas las cuentas
      </button>
    </div>

    <!-- Hero detalle del banco / cuenta -->
    <div class="accounts-hero-total">
      <div style="display: inline-flex; align-items: center; justify-content: center; gap: 0.6rem; margin-bottom: 0.4rem;">
        <div class="acc-card-icon-wrap ${bancoId}" style="width: 34px; height: 34px; border-radius: 10px;">
          ${icono(iconoKey)}
        </div>
        <span class="hero-total-label" style="margin: 0;">${esc(cuenta.nombre)}</span>
      </div>
      <div class="hero-total-amount ${numSaldo < 0 ? "text-neg" : ""}">${importe(cuenta.saldo)}</div>
      <span class="hero-total-sub">
        ${esc(cuenta.entidad || bancoConfig.nombre)} · Saldo inicial: ${importe(cuenta.saldo_inicial, "", false)} (${fechaCorta(cuenta.fecha_apertura)})
      </span>
      <div style="margin-top: 0.9rem; display: flex; justify-content: center; gap: 0.5rem; flex-wrap: wrap;">
        <button type="button" class="btn-primary mini" data-accion-fintech="abrir-traspaso" data-cuenta-destino-id="${cuenta.id}" style="font-size: 0.82rem; padding: 0.45rem 1.15rem; border-radius: var(--radius-pill);">
          ⇄ Traspasar / Recargar aquí
        </button>
        <button type="button" class="btn-secondary mini" data-accion="editar-cuenta" data-id="${cuenta.id}" style="font-size: 0.82rem; padding: 0.45rem 1rem; border-radius: var(--radius-pill);">
          ${icono("editar")} Editar cuenta
        </button>
      </div>
    </div>

    <!-- Chips resumen de este banco -->
    <section class="glass-summary-chips-row" style="margin-bottom: 1.35rem;">
      <div class="glass-capsule-chip">
        <span class="chip-glow-bullet dot-green"></span>
        <span class="chip-title">Total Entradas (+)</span>
        <strong class="chip-val" style="color: var(--pos);">+${(totalIngresosCents / 100).toLocaleString("es-ES", { minimumFractionDigits: 2 })} €</strong>
      </div>
      <div class="glass-capsule-chip">
        <span class="chip-glow-bullet dot-violet"></span>
        <span class="chip-title">Total Salidas (−)</span>
        <strong class="chip-val">−${(totalGastosCents / 100).toLocaleString("es-ES", { minimumFractionDigits: 2 })} €</strong>
      </div>
      <div class="glass-capsule-chip">
        <span class="chip-glow-bullet dot-blue"></span>
        <span class="chip-title">Movimientos</span>
        <strong class="chip-val">${movsCrono.length}</strong>
      </div>
    </section>

    <!-- Buscador, filtro y orden cronológico -->
    <div class="mov-search-bar-wrap" style="margin-bottom: 0.85rem;">
      <span class="mov-search-icon">${icono("buscar")}</span>
      <input type="text" id="filtro-cta-mov-buscar" class="mov-search-input" value="${esc(filtroMovTexto)}" placeholder="Buscar por concepto, sobre, importe o fecha en ${esc(cuenta.nombre)}..." aria-label="Buscar movimientos en cuenta">
    </div>

    <div style="display: flex; gap: 0.75rem; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-bottom: 1.25rem;">
      <div class="segmented-control">
        <button type="button" class="segmented-control-btn btn-filtro-cta-tipo ${filtroMovTipo === "todos" ? "activo" : ""}" data-filtro="todos">Todos</button>
        <button type="button" class="segmented-control-btn btn-filtro-cta-tipo ${filtroMovTipo === "ingresos" ? "activo" : ""}" data-filtro="ingresos">🟢 Entradas</button>
        <button type="button" class="segmented-control-btn btn-filtro-cta-tipo ${filtroMovTipo === "gastos" ? "activo" : ""}" data-filtro="gastos">🔴 Salidas</button>
      </div>

      <div class="segmented-control" aria-label="Orden cronológico">
        <button type="button" class="segmented-control-btn btn-orden-cta ${ordenCronologico === "asc" ? "activo" : ""}" data-orden="asc" title="Desde el saldo inicial hasta el último movimiento">
          ↑ Cronológico
        </button>
        <button type="button" class="segmented-control-btn btn-orden-cta ${ordenCronologico === "desc" ? "activo" : ""}" data-orden="desc" title="Últimos movimientos primero">
          ↓ Recientes primero
        </button>
      </div>
    </div>

    <!-- Extracto cronológico completo -->
    <section class="section-block">
      <div id="detalle-cuenta-movs-lista">
        ${renderListaMovimientosCuenta(cuenta, movsCrono)}
      </div>
    </section>
  `;
}

export default vista("cuentas", async () => {
  const data = await API.get("/cuentas");

  // Filtramos: solo cuentas y depósitos (excluimos tarjetas, van a su pestaña propia)
  const cuentasValidas = data.items.filter(
    (c) => c.tipo !== "tarjeta" && !c.nombre.toUpperCase().startsWith("TARJETA")
  );

  if (cuentaSeleccionadaId && data.items.some((c) => c.id === cuentaSeleccionadaId)) {
    return await renderDetalleCuenta(cuentaSeleccionadaId);
  }
  cuentaSeleccionadaId = null;
  cuentaActualDetalle = null;
  movsCronoCache = [];

  const totalCuentas = cuentasValidas.reduce((acc, c) => acc + Number(c.saldo), 0);

  return `
  ${subnavCuentas("cuentas")}

  <!-- 1. Total Arriba Protagonista -->
  <div class="accounts-hero-total">
    <span class="hero-total-label">Total en Cuentas y Depósitos</span>
    <div class="hero-total-amount">${importe(totalCuentas.toFixed(2))}</div>
    <span class="hero-total-sub">${cuentasValidas.length} cuentas y depósitos activos</span>
    <div style="margin-top: 0.95rem; display: flex; justify-content: center;">
      <button type="button" class="btn-primary mini" data-accion-fintech="abrir-traspaso" style="gap: 0.45rem; padding: 0.5rem 1.25rem; border-radius: var(--radius-pill); box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35); font-size: 0.85rem;">
        ⇄ Traspaso entre cuentas
      </button>
    </div>
  </div>

  <!-- 2. Carrusel Horizontal con Scroll-Snap -->
  <section class="section-block" style="margin-bottom: 1.5rem;">
    <div class="carousel-section-header">
      <h3 class="carousel-title">Posición por Entidad</h3>
      <span class="carousel-counter">${cuentasValidas.length} tarjetas</span>
    </div>

    ${
      cuentasValidas.length > 0
        ? `
        <div class="accounts-carousel" role="region" aria-label="Carrusel de cuentas">
          ${cuentasValidas.map(tarjetaCuentaCarousel).join("\n")}
        </div>
        `
        : `
        <div class="glass-card tarjeta-vacia">
          <div class="tarjeta-vacia-icon">${icono("banco")}</div>
          <h4>No tienes cuentas registradas todavía</h4>
          <p>Añade tu primera cuenta corriente, libreta de ahorro o depósito en el formulario inferior para comenzar a operar.</p>
        </div>
        `
    }
  </section>

  <!-- 3. Desglose detallado en lista limpia -->
  ${
    cuentasValidas.length > 0
      ? `
    <section class="glass-card accounts-breakdown-card">
      <div class="carousel-section-header" style="margin-bottom: 0.75rem;">
        <h3 class="carousel-title">Desglose de saldos</h3>
        <span class="carousel-counter">Liquidación</span>
      </div>
      <div class="acc-breakdown-stream">
        ${cuentasValidas
          .map((c) => {
            const bancoId = clasificarBanco(c);
            const numSaldo = Number(c.saldo) || 0;
            return `
            <div class="acc-breakdown-row is-clickable"
                 data-accion="ver-detalle-cuenta"
                 data-id="${c.id}"
                 tabindex="0"
                 role="button"
                 aria-label="Ver movimientos de ${esc(c.nombre)}">
              <div class="acc-breakdown-left">
                <div class="acc-card-icon-wrap ${bancoId}" style="width: 34px; height: 34px; border-radius: 10px;">
                  ${icono(c.tipo === "efectivo" ? "efectivo" : "banco")}
                </div>
                <div class="acc-breakdown-info">
                  <span class="acc-breakdown-name">${esc(c.nombre)}</span>
                  <span class="acc-breakdown-meta">${esc(c.entidad || "Banco")} · Inicial: ${c.saldo_inicial} € · Pulsa para ver movimientos</span>
                </div>
              </div>
              <div style="display: flex; align-items: center; gap: 0.65rem;">
                <div class="acc-breakdown-amount ${numSaldo < 0 ? 'text-neg' : ''}">
                  ${importe(c.saldo)}
                </div>
                <span style="color: var(--fg-2); font-size: 0.9rem;" aria-hidden="true">&rarr;</span>
              </div>
            </div>
            `;
          })
          .join("\n")}
      </div>
    </section>
    `
      : ""
  }

  <!-- 4. Formulario desplegable en acordeón de cristal -->
  <section class="section-block">
    <details class="glass-accordion">
      <summary>
        ${icono("plus")} Dar de alta nueva cuenta bancaria o depósito
      </summary>
      <div class="accordion-body">
        <form data-accion="crear-cuenta" data-err="err-cuenta" class="fintech-form">
          <p class="form-desc" style="margin-bottom: 1rem; color: var(--fg-2); font-size: 0.85rem;">
            Registra una cuenta corriente, depósito o caja de efectivo para gestionar cobros y transferencias.
          </p>

          <div class="form-grid-2">
            <div class="campo">
              <label for="ct-nombre">Nombre de la cuenta *</label>
              <input id="ct-nombre" name="nombre" placeholder="Ej. Cuenta Nómina Caixa, Disponible BBVA, Efectivo..." required>
            </div>
            <div class="campo">
              <label for="ct-entidad">Entidad Bancaria / Plataforma *</label>
              <select id="ct-entidad" name="entidad" required>
                <option value="Caixa">CaixaBank</option>
                <option value="Deutsche Bank">Deutsche Bank</option>
                <option value="BBVA">BBVA</option>
                <option value="Revolut">Revolut</option>
                <option value="Otros">Otra Entidad</option>
              </select>
            </div>
          </div>

          <div class="form-grid-3">
            <div class="campo">
              <label for="ct-tipo">Tipo de depósito</label>
              <select id="ct-tipo" name="tipo" required>
                <option value="banco">🏦 Cuenta Bancaria Corriente</option>
                <option value="efectivo">💵 Efectivo / Caja</option>
                <option value="inversion">📈 Inversión / Fondo</option>
              </select>
            </div>
            <div class="campo">
              <label for="ct-saldo">Saldo inicial (€)</label>
              <input id="ct-saldo" name="saldo_inicial" inputmode="decimal" placeholder="0.00" value="0.00">
            </div>
            <div class="campo">
              <label for="ct-apertura">Fecha de apertura</label>
              <input id="ct-apertura" name="fecha_apertura" type="date" value="${hoy()}" required>
            </div>
          </div>

          <div id="err-cuenta"></div>

          <div class="form-actions" style="margin-top: 1.25rem;">
            <button type="submit" class="btn-primary">
              ${icono("plus")} Crear Cuenta Bancaria
            </button>
          </div>
        </form>
      </div>
    </details>
  </section>
  `;
}, (vistaEl) => {
  // Abrir detalle del banco / cuenta al pinchar en tarjeta o fila de desglose
  vistaEl.querySelectorAll('[data-accion="ver-detalle-cuenta"]').forEach((el) => {
    const abrir = async (e) => {
      if (
        e.target.closest(".card-more-menu-wrapper") ||
        e.target.closest("[data-accion-fintech]") ||
        e.target.closest("button:not([data-accion='ver-detalle-cuenta'])")
      ) {
        return;
      }
      seleccionarCuenta(Number(el.dataset.id));
      if (window.navegar) await window.navegar();
    };
    el.addEventListener("click", abrir);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        if (e.target !== el) return;
        e.preventDefault();
        abrir(e);
      }
    });
  });

  // Volver al listado general de bancos
  const btnVolver = vistaEl.querySelector('[data-accion="cerrar-detalle-cuenta"]');
  if (btnVolver) {
    btnVolver.addEventListener("click", async () => {
      seleccionarCuenta(null);
      if (window.navegar) await window.navegar();
    });
  }

  // Controles interactivos dentro del extracto cronológico
  const contLista = vistaEl.querySelector("#detalle-cuenta-movs-lista");
  const refrescarListaLocal = () => {
    if (!contLista || !cuentaActualDetalle) return;
    contLista.innerHTML = renderListaMovimientosCuenta(cuentaActualDetalle, movsCronoCache);
  };

  const inputBuscar = vistaEl.querySelector("#filtro-cta-mov-buscar");
  if (inputBuscar) {
    inputBuscar.addEventListener("input", () => {
      filtroMovTexto = inputBuscar.value;
      refrescarListaLocal();
    });
  }

  vistaEl.querySelectorAll(".btn-filtro-cta-tipo").forEach((btn) => {
    btn.addEventListener("click", () => {
      filtroMovTipo = btn.dataset.filtro || "todos";
      vistaEl.querySelectorAll(".btn-filtro-cta-tipo").forEach((b) => {
        b.classList.toggle("activo", b === btn);
      });
      refrescarListaLocal();
    });
  });

  vistaEl.querySelectorAll(".btn-orden-cta").forEach((btn) => {
    btn.addEventListener("click", () => {
      ordenCronologico = btn.dataset.orden === "desc" ? "desc" : "asc";
      vistaEl.querySelectorAll(".btn-orden-cta").forEach((b) => {
        b.classList.toggle("activo", b === btn);
      });
      refrescarListaLocal();
    });
  });
});
