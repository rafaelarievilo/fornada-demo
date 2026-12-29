import { payments, cash, round, isDrop, type State } from "./model";
export type Expense = {
  id: string;
  date: string;
  label: string;
  kind: "Fixa" | "Variável";
  value: number;
  monthly: boolean;
};
export type Rates = { card: number | null; tax: number | null };
export type Ledger = { rates: Record<string, Rates>; expenses: Expense[] };
export const monthEnd = (m: string) =>
  m + "-" + new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
export function portion(e: Expense, from: string, to: string) {
  if (!e.monthly) return e.date >= from && e.date <= to ? e.value : 0;
  const m = e.date.slice(0, 7),
    end = monthEnd(m);
  if (to < m + "-01" || from > end) return 0;
  const days = +end.slice(-2),
    first = from > m + "-01" ? +from.slice(-2) : 1,
    last = to < end ? +to.slice(-2) : days;
  return (e.value * (last - first + 1)) / days;
}
type Product = {
  name: string;
  unit: string;
  q: number;
  revenue: number;
  cost: number;
  fees: number;
  taxes: number;
  variable: number;
  sources: Set<string>;
  missing: boolean;
  partial: boolean;
};
export function report(s: State, from: string, to: string) {
  const inside = (d: string) => d >= from && d <= to;
  const warnings = new Set<string>(),
    products = new Map<string, Product>();
  const entries = s.finance?.expenses ?? [];
  const expenses = entries
    .map((e) => ({ ...e, amount: portion(e, from, to) }))
    .filter((e) => e.amount > 0);
  const amount = (kind: Expense["kind"]) =>
    expenses.filter((e) => e.kind === kind).reduce((a, e) => a + e.amount, 0);
  const fixed = amount("Fixa"),
    variable = amount("Variável");
  const rows = s.events.filter((e) => inside(e.date)),
    outs = rows.filter((e) => e.type === "Saída" && !isDrop(s, e));
  const losses = rows
    .filter((e) => e.type === "Descarte")
    .reduce((a, e) => {
      if (!e.value || e.incomplete)
        warnings.add("Há descarte sem custo completo.");
      return a + e.value;
    }, 0);
  const batches = new Map<
    string,
    { cost: number; q: number; incomplete: boolean }
  >();
  for (const e of rows) {
    if (!["Produção", "Reuso"].includes(e.type)) continue;
    const m = e.label.match(/^(.+) · ([\d.e+-]+) (\S+)$/);
    if (!m || !(+m[2] > 0)) continue;
    const k = e.date + m[1],
      x = batches.get(k) ?? { q: 0, cost: 0, incomplete: false };
    x.q += +m[2];
    x.cost += e.value;
    x.incomplete ||=
      !!e.incomplete || !e.value || !!e.details?.includes("× R$ 0.0000");
    batches.set(k, x);
  }
  let revenue = 0,
    fees = 0,
    taxes = 0,
    manual = 0,
    card = 0,
    missing = false;

  const sales = (s.sales ?? []).filter((t) => inside(t.date));

  function register(date: string, value: number, credit: number) {
    const month = date.slice(0, 7),
      r = s.finance?.rates[month];
    const partial = !!(
      (credit && r?.card == null) ||
      (value && r?.tax == null)
    );
    if (credit && r?.card == null)
      warnings.add(month + " · taxa de cartão não informada.");
    if (value && r?.tax == null)
      warnings.add(month + " · imposto sobre vendas não informado.");
    const fee = (credit * (r?.card ?? 0)) / 100,
      tax = (value * (r?.tax ?? 0)) / 100;
    fees += fee;
    taxes += tax;
    revenue += value;
    card += credit;
    return { fee, tax, partial };
  }
  for (const t of sales) {
    const cardShare =
      payments(t)
        .filter((p) => ["Cartão", "Débito", "Crédito"].includes(p.method))
        .reduce((a, p) => a + p.amount, 0) / t.total;
    for (const [index, l] of t.lines.entries()) {
      const prior = s.stockHistory?.[t.id + ":" + index];
      const x = s.items.find((i) => i.name === l.name);
      const unit = prior?.unit ?? x?.unit ?? "";
      const key = JSON.stringify([l.name, unit]);
      const p: Product = products.get(key) ?? {
        name: l.name,
        unit,
        q: 0,
        revenue: 0,
        cost: 0,
        fees: 0,
        taxes: 0,
        variable: 0,
        sources: new Set<string>(),
        missing: false,
        partial: false,
      };
      const value = round(l.q * l.price),
        r = register(t.date, value, value * cardShare);
      p.q += l.q;
      p.revenue += value;
      p.fees += r.fee;
      p.taxes += r.tax;
      p.partial ||= r.partial;
      let cost = l.unitCost,
        source = "Custo salvo na venda";
      if (cost === undefined) {
        const b = batches.get(t.date + l.name);
        if (b) {
          cost = b.incomplete ? null : b.cost / b.q;
          source = "Estimativa pelos lotes do dia";
        } else {
          cost = prior ? prior.c : x?.incomplete ? null : x?.c;
          source = prior
            ? "Estimativa antes da edição"
            : "Estimativa pelo custo atual";
        }
      }
      if (cost && cost > 0) {
        p.cost += l.q * cost;
        p.sources.add(source);
        if (l.unitCost === undefined)
          warnings.add("Vendas antigas com custo estimado.");
      } else {
        p.missing = missing = true;
        p.sources.add("Custo ausente");
        warnings.add("Há produtos sem custo completo.");
      }
      products.set(key, p);
    }
  }
  for (const d of Object.keys(s.closes).filter(inside)) {
    const c = cash(s, d);
    if (c.pdv) continue;
    manual += c.sales;
    register(d, c.sales, s.closes[d].combined ? 0 : s.closes[d].card);
    if (c.sales) {
      missing = true;
      warnings.add("Fechamento manual estimado sem custo por produto.");
    }
    if (s.closes[d].combined && c.digital)
      warnings.add("Digital consolidado sem taxa de cartão calculável.");
  }
  const list = [...products.values()];
  const pdv = revenue - manual;
  for (const p of list) p.variable = pdv ? (variable * p.revenue) / pdv : 0;
  const cost = list.reduce((a, p) => a + p.cost, 0);
  const gross = revenue - cost,
    contribution = gross - fees - taxes - variable,
    result = contribution - fixed - losses;
  if (outs.length)
    warnings.add(
      "Saídas de caixa não deduzidas automaticamente. Confira as despesas lançadas.",
    );
  return {
    revenue,
    manual,
    card,
    cost,
    fees,
    taxes,
    variable,
    fixed,
    losses,
    gross,
    contribution,
    result,
    missing,
    expenses,
    outs,
    warnings: [...warnings],
    list: list.sort((a, b) => b.revenue - a.revenue),
  };
}
