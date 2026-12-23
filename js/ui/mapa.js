// Mapa principal: estações por classe de uso e malha cicloviária do período.
// A legenda também é filtro: clicar numa classe ou num tipo de via mostra/oculta no mapa.
import { chave } from "../lib/periodo.js";
import { num } from "../lib/formato.js";
import { montarBusca } from "./busca.js";

export const CORES_CLASSE = { A: "#33260a", B: "#5a4815", C: "#79693F", D: "#a08a4e", E: "#c4b07a" };
const RAIO = { A: 10, B: 8, C: 6.5, D: 5, E: 4 };
const NOME_CLASSE = { A: "Muito alta", B: "Alta", C: "Média", D: "Baixa", E: "Muito baixa" };
export const CORES_MALHA = { ciclofaixa: "#34A6F4", ciclovia: "#e63946", ciclorrota: "#E07816", passeio: "#10B02E" };
const NOME_MALHA = { ciclofaixa: "Ciclofaixa", ciclovia: "Ciclovia", ciclorrota: "Ciclorrota", passeio: "Passeio compartilhado" };
const ORDEM = "EDCBA";
const ESTREITO = window.matchMedia("(max-width: 640px)").matches;

const ESTILO = {
  version: 8,
  sources: {
    carto: { type: "raster", tileSize: 256, maxzoom: 16, attribution: "Mapa base © Esri, HERE, Garmin, © OpenStreetMap",
      tiles: ["https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"] },
    satelite: { type: "raster", tileSize: 256, maxzoom: 18, attribution: "Imagens © Esri, Maxar, Earthstar Geographics",
      tiles: ["https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"] },
  },
  layers: [
    // fundo creme sob o mapa base translúcido: o cinza do Esri ganha o tom de papel do Ciclourb
    { id: "fundo", type: "background", paint: { "background-color": "#FFF8E5" } },
    { id: "carto", type: "raster", source: "carto", paint: { "raster-opacity": 0.72, "raster-saturation": -0.4 } },
    { id: "satelite", type: "raster", source: "satelite", layout: { visibility: "none" } },
  ],
};

const porZoom = (expr) => ["interpolate", ["linear"], ["zoom"], 10, ["*", 0.45, expr], 12, ["*", 0.85, expr], 15, ["*", 1.6, expr]];
const raioExpr = ["match", ["get", "classe"], ...Object.entries(RAIO).flat(), 4];
const corExpr = ["match", ["get", "classe"], ...Object.entries(CORES_CLASSE).flat(), "#999"];

function controle(el) {
  el.classList.add("maplibregl-ctrl");
  return { onAdd: () => el, onRemove: () => el.remove() };
}

export function montarMapa(el, estado, dados) {
  const { estacoes, malha, periodos } = dados;
  const mapa = new maplibregl.Map({ container: el, style: ESTILO, center: [-38.52, -3.76], zoom: 11.3,
    attributionControl: { compact: true }, cooperativeGestures: window.matchMedia("(max-width: 1023px)").matches });

  const classesVisiveis = new Set(ORDEM);
  const tiposVisiveis = new Set(Object.keys(NOME_MALHA));
  let fcAtual = null, legenda = null;

  function dadosDoPeriodo(s) {
    const per = periodos[chave(s)].estacoes;
    const feats = [];
    for (const f of estacoes.features) {
      const linha = per[f.properties.id];
      if (!linha) continue;
      const [ret, dev, dias, classe, perfil] = linha;
      feats.push({ ...f, properties: { ...f.properties, ret, dev, dias, classe, perfil,
        taxa: (ret + dev) / dias, ordem: ORDEM.indexOf(classe) } });
    }
    return { type: "FeatureCollection", features: feats };
  }

  const filtroMalha = (ano) => ["all", ["<=", ["coalesce", ["get", "ano_inicio"], 0], ano],
    ["any", ["==", ["get", "ano_fim"], null], [">", ["get", "ano_fim"], ano]],
    ["in", ["get", "tipologia"], ["literal", [...tiposVisiveis]]]];
  const filtroEstacoes = () => ["in", ["get", "classe"], ["literal", [...classesVisiveis]]];

  function pintarLegenda(fc) {
    const faixas = {};
    for (const f of fc.features) {
      const { classe, taxa } = f.properties;
      const x = faixas[classe] || (faixas[classe] = [Infinity, -Infinity]);
      x[0] = Math.min(x[0], taxa); x[1] = Math.max(x[1], taxa);
    }
    const fmt = (v) => num(v, v < 10 ? 1 : 0);
    legenda.querySelector(".leg-classes").innerHTML = [...ORDEM].reverse().filter((c) => faixas[c]).map((c) => `
      <button type="button" class="leg-item" data-classe="${c}" aria-pressed="${classesVisiveis.has(c)}">
        <span class="simb"><span class="bola" style="width:${RAIO[c] * 1.7}px;height:${RAIO[c] * 1.7}px;background:${CORES_CLASSE[c]}"></span></span>
        <span class="nome">${NOME_CLASSE[c]}</span><span class="faixa">${fmt(faixas[c][0])}–${fmt(faixas[c][1])}</span></button>`).join("");
  }

  function atualizar(s) {
    fcAtual = dadosDoPeriodo(s);
    mapa.getSource("estacoes").setData(fcAtual);
    mapa.setFilter("malha", filtroMalha(s.ano));
    mapa.setFilter("selecao", ["==", ["get", "id"], s.estacao ?? -1]);
    pintarLegenda(fcAtual);
  }

  function focar(id) {
    const f = estacoes.features.find((x) => x.properties.id === id);
    if (!f) return;
    mapa.easeTo({ center: f.geometry.coordinates, zoom: Math.max(mapa.getZoom(), 14), duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 600 });
    estado.set({ estacao: id });
  }

  // busca (canto superior esquerdo)
  const busca = document.createElement("div");
  montarBusca(busca, dados, estado, focar);
  mapa.addControl(controle(busca), "top-left");
  mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

  // dica ao passar o mouse (os dados completos da estação clicada vão para o painel à direita)
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const dica = document.createElement("div");
  dica.className = "dica";
  dica.hidden = true;
  el.append(dica);

  mapa.on("load", () => {
    mapa.addSource("malha", { type: "geojson", data: malha });
    mapa.addLayer({ id: "malha", type: "line", source: "malha",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": ["match", ["get", "tipologia"], ...Object.entries(CORES_MALHA).flat(), "#34A6F4"],
        "line-opacity": 0.78,
        "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.1, 13, 2.2, 16, 4] } });
    fcAtual = dadosDoPeriodo(estado.get());
    mapa.addSource("estacoes", { type: "geojson", data: fcAtual });
    mapa.addLayer({ id: "estacoes", type: "circle", source: "estacoes",
      layout: { "circle-sort-key": ["get", "ordem"] },
      paint: { "circle-color": corExpr, "circle-radius": porZoom(raioExpr),
        "circle-stroke-color": "#FFF8E5", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 10, 0.8, 14, 1.8] } });
    mapa.addLayer({ id: "selecao", type: "circle", source: "estacoes",
      paint: { "circle-color": "rgba(0,0,0,0)", "circle-radius": porZoom(["+", raioExpr, 4]),
        "circle-stroke-color": "#244A6B", "circle-stroke-width": 3 } });

    // legenda que filtra (canto inferior esquerdo)
    legenda = document.createElement("details");
    legenda.className = "flutua legenda";
    legenda.open = !ESTREITO;
    legenda.innerHTML = `<summary>No mapa</summary><div class="leg-corpo">
      <p class="leg-titulo">Estações, por viagens/dia</p><div class="leg-classes"></div>
      <p class="leg-titulo">Malha cicloviária</p>
      ${Object.entries(NOME_MALHA).map(([k, n]) => `<button type="button" class="leg-item" data-tip="${k}" aria-pressed="true">
        <span class="simb"><span class="traco" style="background:${CORES_MALHA[k]}"></span></span><span class="nome">${n}</span></button>`).join("")}
      <p class="leg-dica">Clique num item para mostrar ou ocultar.</p></div>`;
    mapa.addControl(controle(legenda), ESTREITO ? "top-left" : "bottom-left");
    legenda.addEventListener("click", (e) => {
      const b = e.target.closest(".leg-item");
      if (!b) return;
      const conj = b.dataset.classe ? classesVisiveis : tiposVisiveis;
      const k = b.dataset.classe || b.dataset.tip;
      if (conj.has(k)) conj.delete(k); else conj.add(k);
      b.setAttribute("aria-pressed", String(conj.has(k)));
      mapa.setFilter("estacoes", filtroEstacoes());
      mapa.setFilter("malha", filtroMalha(estado.get().ano));
    });

    // mapa / satélite (canto superior direito, abaixo do zoom)
    const base = document.createElement("div");
    base.className = "flutua base";
    base.setAttribute("role", "group");
    base.setAttribute("aria-label", "Mapa base");
    base.innerHTML = `<button type="button" data-base="carto" aria-pressed="true">Mapa</button><button type="button" data-base="satelite" aria-pressed="false">Satélite</button>`;
    mapa.addControl(controle(base), "bottom-right");
    base.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      base.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      mapa.setLayoutProperty("carto", "visibility", b.dataset.base === "carto" ? "visible" : "none");
      mapa.setLayoutProperty("satelite", "visibility", b.dataset.base === "satelite" ? "visible" : "none");
    });

    mapa.on("click", (e) => {
      const f = mapa.queryRenderedFeatures(e.point, { layers: ["estacoes"] })[0];
      estado.set({ estacao: f ? f.properties.id : null });
    });
    mapa.on("mousemove", "estacoes", (e) => {
      const p = e.features[0].properties;
      mapa.getCanvas().style.cursor = "pointer";
      dica.innerHTML = `<strong>${p.id} · ${esc(p.nome)}</strong>${num(p.taxa, 1)} viagens/dia`;
      dica.style.left = `${e.point.x}px`; dica.style.top = `${e.point.y}px`;
      dica.hidden = false;
    });
    mapa.on("mouseleave", "estacoes", () => { mapa.getCanvas().style.cursor = ""; dica.hidden = true; });
    mapa.on("movestart", () => { dica.hidden = true; });

    const b = new maplibregl.LngLatBounds();
    estacoes.features.forEach((f) => b.extend(f.geometry.coordinates));
    mapa.fitBounds(b, { padding: { top: 70, bottom: 40, left: ESTREITO ? 30 : 270, right: 50 }, duration: 0 });

    atualizar(estado.get());
    estado.assinar((s, mudou) => {
      if (mudou.has("modo") || mudou.has("ano")) atualizar(s);
      else if (mudou.has("estacao")) mapa.setFilter("selecao", ["==", ["get", "id"], s.estacao ?? -1]);
    });
    el.dataset.pronto = "1";
  });

  return { destacar: focar, mapa };
}
