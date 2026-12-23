// Filtros de cada aba, agrupados (Onde / Quando / Como). Poucas opções viram botões; listas longas
// (bairros, estações) ficam numa lista suspensa. A chave "Escolher: Uma / Várias" decide se um clique
// troca a escolha ou acrescenta outra; em "Várias", as listas longas viram caixas de marcar com busca.
// Cada filtro guarda uma lista de valores (texto) ou null (= todos). Campos com `unico: true` aceitam
// sempre uma opção só. Os filtros ativos aparecem como etiquetas removíveis.
import { alternar, paraUma, resumo, normalizar, naOrdem } from "../lib/filtros.js";

const MAX_CHIPS = 12;

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function montarFiltros(el, campos, aoMudar, { aberto = false } = {}) {
  const box = document.createElement("div");
  box.className = "filtros filtros-locais";
  const idCorpo = `f-corpo-${Math.random().toString(36).slice(2, 8)}`;
  box.innerHTML = `<button type="button" class="f-cabeca" aria-expanded="${aberto}" aria-controls="${idCorpo}">
      <span class="f-titulo">Filtrar</span><span class="f-dims"></span><span class="f-conta"></span></button>
    <div class="f-corpo" id="${idCorpo}" ${aberto ? "" : "hidden"}></div><div class="f-ativos"></div>`;
  el.append(box);
  const cabeca = box.querySelector(".f-cabeca");
  cabeca.addEventListener("click", () => {
    const abrir = cabeca.getAttribute("aria-expanded") !== "true";
    cabeca.setAttribute("aria-expanded", String(abrir));
    box.querySelector(".f-corpo").hidden = !abrir;
  });
  const corpo = box.querySelector(".f-corpo");
  const ativos = box.querySelector(".f-ativos");
  const conta = box.querySelector(".f-conta");
  const dims = box.querySelector(".f-dims");
  const valores = {};
  const busca = {}; // texto digitado na busca de cada lista (sobrevive ao redesenho)
  let varias = false;

  const avisar = () => aoMudar({ ...valores });
  const visiveis = () => campos.filter((c) => !c.oculto);
  const multiplo = (c) => varias && !c.unico;
  const textoDe = (c, v) => (c.opcoes.find(([x]) => String(x) === String(v)) || [v, v])[1];
  const curtoDe = (c, v) => { const t = textoDe(c, v); return c.curto ? c.curto(v, t) : t; };

  function clicar(c, v) {
    valores[c.id] = alternar(valores[c.id], v, multiplo(c));
    desenhar(); avisar();
  }

  function trocarModo(novo) {
    if (novo === varias) return;
    varias = novo;
    let mudou = false;
    if (!varias) {
      for (const c of campos) {
        const antes = valores[c.id] || null, depois = paraUma(antes);
        if ((antes?.length || 0) !== (depois?.length || 0)) mudou = true;
        valores[c.id] = depois;
      }
    }
    desenhar();
    if (mudou) avisar();
  }

  function chave() {
    const d = document.createElement("div");
    d.className = "f-modo";
    d.innerHTML = `<span class="f-rot" id="${idCorpo}-modo">Escolher</span>
      <div class="modo-botoes" role="group" aria-labelledby="${idCorpo}-modo">
        <button type="button" data-modo="uma" aria-pressed="${!varias}" title="Um clique troca a opção escolhida">Uma</button>
        <button type="button" data-modo="varias" aria-pressed="${varias}" title="Cada clique acrescenta ou retira uma opção">Várias</button>
      </div>`;
    d.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => trocarModo(b.dataset.modo === "varias")));
    return d;
  }

  function listaMarcar(c, wrap, sel) {
    wrap.innerHTML = `<label class="f-rot" for="f-${c.id}">${esc(c.rotulo)}</label>
      <div class="f-lista">
        <input type="search" id="f-${c.id}" class="f-busca" placeholder="Buscar…" autocomplete="off" value="${esc(busca[c.id] || "")}">
        <div class="f-itens" role="group" aria-label="${esc(c.rotulo)}">${c.opcoes.map(([v, t]) =>
          `<label class="f-item"><input type="checkbox" data-valor="${esc(v)}" ${sel.includes(String(v)) ? "checked" : ""}>
            <span>${esc(t)}</span></label>`).join("")}</div>
      </div>`;
    const input = wrap.querySelector(".f-busca");
    const itens = [...wrap.querySelectorAll(".f-item")];
    const aplicarBusca = () => {
      const q = normalizar(input.value.trim());
      for (const it of itens) it.hidden = q !== "" && !normalizar(it.textContent).includes(q);
    };
    input.addEventListener("input", () => { busca[c.id] = input.value; aplicarBusca(); });
    aplicarBusca();
    wrap.querySelectorAll("input[type=checkbox]").forEach((cb) => cb.addEventListener("change", () => clicar(c, cb.dataset.valor)));
  }

  function controle(c) {
    const sel = valores[c.id] || [];
    const comoChips = c.tipo !== "lista" && c.opcoes.length <= MAX_CHIPS;
    const wrap = document.createElement("div");
    wrap.className = "f-campo";
    wrap.dataset.rotulo = c.rotulo;
    if (comoChips) {
      wrap.innerHTML = `<span class="f-rot" id="f-${c.id}">${esc(c.rotulo)}</span>
        <div class="chips" role="group" aria-labelledby="f-${c.id}">${c.opcoes.map(([v, t]) =>
          `<button type="button" class="chip" data-valor="${esc(v)}" aria-pressed="${sel.includes(String(v))}"
            ${c.dica ? `title="${esc(c.dica(v, t))}"` : ""}>${esc(c.curto ? c.curto(v, t) : t)}</button>`).join("")}</div>`;
      wrap.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => clicar(c, b.dataset.valor)));
    } else if (multiplo(c)) {
      listaMarcar(c, wrap, sel);
    } else {
      const atual = sel[0] ?? "";
      wrap.innerHTML = `<label class="f-rot" for="f-${c.id}">${esc(c.rotulo)}</label>
        <select id="f-${c.id}" class="${atual ? "escolhido" : ""}"><option value="">${esc(c.todos || "Todos")}</option>
        ${c.opcoes.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("")}</select>`;
      const s = wrap.querySelector("select");
      s.value = atual;
      s.addEventListener("change", () => { valores[c.id] = s.value === "" ? null : [s.value]; desenhar(); avisar(); });
    }
    return wrap;
  }

  function desenhar() {
    // preserva o foco e a rolagem das listas ao redesenhar (o clique num filtro não deve jogar o foco para o topo)
    const ae = document.activeElement;
    const foco = ae && box.contains(ae) ? { rot: ae.closest(".f-campo")?.dataset.rotulo, valor: ae.dataset?.valor,
      busca: ae.classList.contains("f-busca"), modo: ae.dataset?.modo } : null;
    const rolagem = new Map([...box.querySelectorAll(".f-campo")].map((w) => [w.dataset.rotulo, w.querySelector(".f-itens")?.scrollTop || 0]));

    corpo.innerHTML = "";
    if (visiveis().some((c) => !c.unico)) corpo.append(chave());
    const grupos = new Map();
    for (const c of visiveis()) {
      const g = c.grupo || "";
      if (!grupos.has(g)) grupos.set(g, []);
      grupos.get(g).push(c);
    }
    for (const [nome, cs] of grupos) {
      const fs = document.createElement("fieldset");
      fs.className = "f-grupo";
      fs.innerHTML = `<legend>${esc(nome)}</legend><div class="f-campos"></div>`;
      cs.forEach((c) => fs.querySelector(".f-campos").append(controle(c)));
      corpo.append(fs);
    }
    for (const w of corpo.querySelectorAll(".f-campo")) {
      const it = w.querySelector(".f-itens");
      if (it) it.scrollTop = rolagem.get(w.dataset.rotulo) || 0;
    }

    const lista = visiveis().filter((c) => valores[c.id] != null);
    conta.textContent = lista.length ? `${lista.length} ativo${lista.length > 1 ? "s" : ""}` : "";
    dims.textContent = `por ${visiveis().map((c) => c.rotulo.toLowerCase()).join(", ")}`;
    conta.classList.toggle("ativo", lista.length > 0);
    ativos.innerHTML = "";
    for (const c of lista) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "etiqueta";
      b.title = `Remover filtro: ${c.rotulo}`;
      const textos = naOrdem(valores[c.id], c.opcoes).map((v) => curtoDe(c, v));
      b.innerHTML = `<span>${esc(c.rotulo)}:</span> ${esc(resumo(textos, c.plural || "opções"))} <i class="x" aria-hidden="true">✕</i>`;
      b.addEventListener("click", () => { valores[c.id] = null; desenhar(); avisar(); });
      ativos.append(b);
    }
    if (lista.length > 1) {
      const l = document.createElement("button");
      l.type = "button";
      l.className = "limpar-tudo";
      l.textContent = "Limpar filtros";
      l.addEventListener("click", () => {
        for (const c of campos) valores[c.id] = null;
        desenhar(); avisar();
      });
      ativos.append(l);
    }
    if (foco?.modo) corpo.querySelector(`.f-modo [data-modo="${foco.modo}"]`)?.focus();
    else if (foco?.rot) {
      const alvo = [...box.querySelectorAll(".f-campo")].find((w) => w.dataset.rotulo === foco.rot);
      const el2 = foco.busca ? alvo?.querySelector(".f-busca")
        : foco.valor != null ? alvo?.querySelector(`[data-valor="${CSS.escape(foco.valor)}"]`)
          : alvo?.querySelector("select");
      el2?.focus();
    }
  }
  desenhar();
  return {
    valores: () => ({ ...valores }),
    definir(id, v) { valores[id] = v == null || v === "" ? null : [String(v)]; desenhar(); },
    opcoes(id, opcoes) { const c = campos.find((x) => x.id === id); c.opcoes = opcoes; desenhar(); },
  };
}

/** Lista de anos (inteiros) cobertos pelo intervalo do período. */
export function anosDoPeriodo({ inicio, fim }) {
  const a = [];
  for (let y = inicio.getUTCFullYear(); y <= fim.getUTCFullYear(); y++) a.push(y);
  return a;
}

export function aviso(el, texto) {
  const p = document.createElement("div");
  p.className = "aviso";
  p.textContent = texto;
  el.append(p);
  return p;
}
