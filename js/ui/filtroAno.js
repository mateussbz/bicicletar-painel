// Régua do tempo: cada ano é uma coluna proporcional à média de viagens/dia e serve de botão.
// "Acumulado" mostra do início do sistema até o ano escolhido; "Só o ano" mostra apenas aquele ano.
import { rotuloAno } from "../lib/periodo.js";
import { mediaDiariaPorAno } from "../lib/series.js";
import { num } from "../lib/formato.js";

export function montarFiltroAno(el, estado, meta, diario) {
  const anos = meta.cobertura.anos;
  const ultimo = anos[anos.length - 1];
  const parcial = meta.cobertura.ultimo_ano_parcial;
  const media = mediaDiariaPorAno(diario);
  const maximo = Math.max(...anos.map((a) => media[a] || 0)) || 1;
  const curto = (a) => (a === anos[0] || a === ultimo ? String(a) : `’${String(a).slice(2)}`);

  el.innerHTML = `
    <div class="modo">
      <span class="modo-rotulo" id="modo-rot">Mostrar</span>
      <div class="modo-botoes" role="group" aria-labelledby="modo-rot">
        <button type="button" data-modo="ate" title="Do início do sistema até o ano escolhido">Acumulado</button>
        <button type="button" data-modo="so" title="Apenas o ano escolhido">Só o ano</button>
      </div>
    </div>
    <div class="anos" role="radiogroup" aria-label="Ano">
      ${anos.map((a) => `<button type="button" role="radio" class="ano${a === ultimo && parcial ? " parcial" : ""}" data-ano="${a}"
        style="--h:${((media[a] || 0) / maximo).toFixed(3)}"
        title="${rotuloAno(a, meta)}: ${num(Math.round(media[a] || 0))} viagens por dia, em média"
        aria-label="${rotuloAno(a, meta)}"><span class="barra"></span><span class="rot">${curto(a)}</span></button>`).join("")}
    </div>`;

  const botoesAno = [...el.querySelectorAll(".ano")];
  const botoesModo = [...el.querySelectorAll(".modo-botoes button")];
  botoesAno.forEach((b) => b.addEventListener("click", () => estado.set({ ano: Number(b.dataset.ano) })));
  botoesModo.forEach((b) => b.addEventListener("click", () => estado.set({ modo: b.dataset.modo })));

  // Setas movem o ano, como num grupo de opções; Home/End vão às pontas.
  el.querySelector(".anos").addEventListener("keydown", (e) => {
    const i = anos.indexOf(estado.get().ano);
    const passo = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    let j = null;
    if (passo) j = Math.min(anos.length - 1, Math.max(0, i + passo));
    if (e.key === "Home") j = 0;
    if (e.key === "End") j = anos.length - 1;
    if (j == null) return;
    e.preventDefault();
    estado.set({ ano: anos[j] });
    botoesAno[j].focus();
  });

  const pintar = (s) => {
    for (const b of botoesAno) {
      const a = Number(b.dataset.ano);
      const sel = a === s.ano;
      b.setAttribute("aria-checked", String(sel));
      b.tabIndex = sel ? 0 : -1;
      b.classList.toggle("dentro", s.modo === "ate" && a < s.ano);
    }
    botoesModo.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === s.modo)));
  };
  estado.assinar((s, mudou) => { if (mudou.has("ano") || mudou.has("modo")) pintar(s); });
  pintar(estado.get());
}
