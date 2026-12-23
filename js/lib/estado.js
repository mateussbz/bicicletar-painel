// Estado mínimo da página, com assinantes notificados só quando algo muda.
export function criarEstado(inicial) {
  let s = { ...inicial };
  const fs = new Set();
  return {
    get: () => s,
    set(parcial) {
      const mudou = Object.keys(parcial).filter((k) => s[k] !== parcial[k]);
      if (!mudou.length) return;
      s = { ...s, ...parcial };
      fs.forEach((f) => f(s, new Set(mudou)));
    },
    assinar(f) { fs.add(f); return () => fs.delete(f); },
  };
}
