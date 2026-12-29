import type { State, EventRow } from "./model";
export type Component = { name: string; unit: string; q: number; cost: number };
export type Batch = {
  name: string;
  unit: string;
  q: number;
  parts: Component[];
};
export type Waste = {
  name: string;
  unit: string;
  q: number;
  reason: string;
  product: boolean | null;
  price?: number;
  source?: string;
  parts: Component[];
  batchDate?: string;
};
function batch(e: EventRow): Batch | undefined {
  if (!["Produção", "Reuso"].includes(e.type)) return;
  if (e.batch) return e.batch;
  const head = e.label.match(/^(.+) · ([0-9.e+-]+) (\S+)$/);
  if (!head || !e.details || !(+head[2] > 0)) return;
  const [inputs, extra] = e.details.split(" · extras R$ ");
  const parts: Component[] = [];
  for (const input of inputs.split(" + ")) {
    const m = input.match(/^(.+) ([0-9.e+-]+) (\S+) × R\$ ([0-9.]+)$/);
    if (!m) return;
    parts.push({ name: m[1], q: +m[2], unit: m[3], cost: +m[2] * +m[4] });
  }
  const amount = parseFloat(extra);
  if (amount > 0) parts.push({ name: "Extras", q: 0, unit: "", cost: amount });
  return { name: head[1], unit: head[3], q: +head[2], parts };
}
export function describeWaste(
  s: State,
  e: EventRow,
  idx: number,
  price?: number,
  kind?: boolean,
): Waste {
  if (e.waste) return e.waste;
  const m = e.label.match(/^(.+?) · ([0-9.e+-]+) (\S+) · ([\s\S]+)$/);
  if (!m)
    return {
      name: e.label,
      unit: "",
      q: 0,
      reason: "Registro antigo",
      product: null,
      parts: [],
    };
  const [, name, qty, unit, reason] = m,
    q = +qty;
  const b = s.events
    .slice(idx + 1)
    .filter((x) => x.date <= e.date)
    .map((x) => ({ date: x.date, data: batch(x) }))
    .filter((x) => x.data?.name === name && x.data.unit === unit)
    .sort((x, y) => y.date.localeCompare(x.date))[0];
  const lines = (s.sales ?? [])
    .filter((t) => t.date <= e.date)
    .sort((x, y) => y.date.localeCompare(x.date))
    .flatMap((t) =>
      t.lines.filter((l) => l.name === name).map((l) => ({ date: t.date, l })),
    );
  const product =
    kind ??
    (b || lines.length
      ? true
      : (s.items.find((x) => x.name === name)?.product ?? null));
  const out: Waste = { name, q, unit, reason, product, parts: [] };
  if (product) {
    if (price !== undefined) {
      out.price = price;
      out.source = "Preço informado";
    } else if (lines.length) {
      const day = lines.filter((l) => l.date === lines[0].date);
      out.price =
        day.reduce((a, x) => a + x.l.price * x.l.q, 0) /
        day.reduce((a, x) => a + x.l.q, 0);
      out.source =
        "Preço médio do PDV em " + lines[0].date.split("-").reverse().join("/");
    }
    if (b?.data) {
      const fraction = q / b.data.q;
      out.parts = b.data.parts.map((x) => ({
        ...x,
        q: x.q * fraction,
        cost: x.cost * fraction,
      }));
      out.batchDate = b.date;
    }
  }
  return out;
}
export function wasteReport(s: State, from: string, to: string) {
  return s.events.flatMap((e, i) =>
    e.type === "Descarte" && e.date >= from && e.date <= to
      ? [
          {
            ...describeWaste(s, e, i),
            date: e.date,
            cost: e.value,
            incomplete: !!e.incomplete || !e.value,
          },
        ]
      : [],
  );
}
