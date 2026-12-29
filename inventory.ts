import { item, check, type State, type Item } from "./model";
export function editStock(
  s: State,
  id: string,
  date: string,
  next?: Item,
  factor = 1,
) {
  const a = structuredClone(s),
    old = item(a, id);
  const uses = a.recipes
    .filter((r) => r.parts.some((p) => p.id === id))
    .map((r) => r.out);
  const own = a.recipes.find((r) => r.out === id);
  if (!next)
    check(
      !uses.length,
      "Antes de excluir, substitua este ingrediente nas fichas de " +
        uses.join(", ") +
        ".",
    );
  if (next) {
    check(
      next.name.trim() &&
        !a.items.some(
          (x) => x !== old && x.name.toLowerCase() === next.name.toLowerCase(),
        ),
      "Informe um nome único.",
    );
    check(
      factor > 0 &&
        Number.isFinite(factor) &&
        [next.q, next.c, next.min].every((v) => Number.isFinite(v) && v >= 0),
    );
    check(
      !own || next.product,
      "Este produto tem ficha própria. Mantenha o tipo Produto.",
    );
  }
  if (!next || next.name !== id || next.unit !== old.unit) {
    for (const t of a.sales ?? [])
      t.lines.forEach((l, j) => {
        if (l.name === id) {
          const k = t.id + ":" + j;
          (a.stockHistory ??= {})[k] ??= {
            unit: old.unit,
            c: old.incomplete ? 0 : old.c,
          };
        }
      });
  }
  if (!next) {
    a.items = a.items.filter((x) => x !== old);
    a.recipes = a.recipes.filter((r) => r.out !== id);
    a.events.unshift({
      date,
      type: "Exclusão de cadastro",
      label: id + " · saldo removido " + old.q + " " + old.unit,
      value: 0,
      details: "Sem baixa financeira ou descarte.",
    });
    return a;
  }
  for (const r of a.recipes) {
    if (r.out === id) {
      r.out = next.name;
      r.y *= factor;
    }
    for (const p of r.parts)
      if (p.id === id) {
        p.id = next.name;
        p.q *= factor;
      }
  }
  if (
    old.q !== next.q ||
    old.unit !== next.unit ||
    old.name !== next.name ||
    old.product !== next.product
  ) {
    a.events.unshift({
      date,
      type: "Ajuste de cadastro",
      label:
        id +
        " · " +
        old.q +
        " " +
        old.unit +
        " → " +
        next.name +
        " · " +
        next.q +
        " " +
        next.unit,
      value: 0,
    });
  }
  Object.assign(old, next);
  return a;
}
