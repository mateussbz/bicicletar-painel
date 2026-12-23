// Busca de estação por nome, número ou bairro (caixa combinada acessível por teclado).
import { chave } from "../lib/periodo.js";
import { num } from "../lib/formato.js";

const norm = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function montarBusca(el, { estacoes, periodos }, estado, aoEscolher) {
  const itens = estacoes.features.map((f) => f.properties)
    .map((p) => ({ ...p, chave: norm(`${p.id} ${p.nome} ${p.bairro}`) }));
  el.className = "busca";
  el.innerHTML = `<svg class="lupa" viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.5" cy="6.5" r="5"/><path d="M10.5 10.5 15 15"/></svg>
    <input type="search" placeholder="Buscar estação, número ou bairro" autocomplete="off" role="combobox"
      aria-label="Buscar estação" aria-expanded="false" aria-controls="busca-lista" aria-autocomplete="list">
    <ul id="busca-lista" class="flutua" role="listbox" hidden></ul>`;
  const input = el.querySelector("input");
  const lista = el.querySelector("ul");
  let achados = [], ativo = -1;

  function filtrar() {
    const q = norm(input.value.trim());
    if (!q) return [];
    const ativas = periodos[chave(estado.get())].estacoes;
    const termos = q.split(/\s+/);
    return itens
      .filter((p) => termos.every((t) => p.chave.includes(t)))
      .map((p) => ({ p, linha: ativas[p.id], peso: String(p.id) === q ? 0 : norm(p.nome).startsWith(q) ? 1 : 2 }))
      .sort((a, b) => (!a.linha - !b.linha) || a.peso - b.peso || a.p.id - b.p.id)
      .slice(0, 8);
  }

  function pintar() {
    achados = filtrar();
    ativo = achados.findIndex((x) => x.linha);
    if (!input.value.trim()) { fechar(); return; }
    lista.hidden = false;
    input.setAttribute("aria-expanded", "true");
    lista.innerHTML = achados.length ? achados.map(({ p, linha }, i) => `
      <li role="option" id="busca-op-${i}" class="${linha ? "" : "off"}" aria-disabled="${!linha}" aria-selected="${i === ativo}" data-i="${i}">
        <span class="n">${p.id}</span><span>${esc(p.nome)}</span>
        <span class="b">${esc(p.bairro)}${linha ? `, ${num((linha[0] + linha[1]) / linha[2], 1)} viagens/dia` : ", sem viagens neste período"}</span>
      </li>`).join("")
      : `<li class="sem">Nenhuma estação encontrada para “${esc(input.value.trim())}”.</li>`;
    marcar();
  }

  function marcar() {
    lista.querySelectorAll("[role=option]").forEach((li) => li.setAttribute("aria-selected", String(+li.dataset.i === ativo)));
    if (ativo >= 0) { input.setAttribute("aria-activedescendant", `busca-op-${ativo}`); lista.querySelector(`#busca-op-${ativo}`)?.scrollIntoView({ block: "nearest" }); }
    else input.removeAttribute("aria-activedescendant");
  }

  function fechar() { lista.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); }

  function escolher(i) {
    const x = achados[i];
    if (!x || !x.linha) return;
    input.value = "";
    fechar();
    input.blur();
    aoEscolher(x.p.id);
  }

  input.addEventListener("input", pintar);
  input.addEventListener("focus", () => { if (input.value.trim()) pintar(); });
  input.addEventListener("keydown", (e) => {
    const validos = achados.map((x, i) => (x.linha ? i : null)).filter((i) => i != null);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!validos.length) return;
      const pos = validos.indexOf(ativo);
      ativo = validos[(pos + (e.key === "ArrowDown" ? 1 : -1) + validos.length) % validos.length];
      marcar();
    } else if (e.key === "Enter") { e.preventDefault(); escolher(ativo); }
    else if (e.key === "Escape") { input.value = ""; fechar(); }
  });
  lista.addEventListener("mousedown", (e) => { const li = e.target.closest("[role=option]"); if (li) { e.preventDefault(); escolher(+li.dataset.i); } });
  input.addEventListener("blur", () => setTimeout(fechar, 120));
}
