export type Item = {
  incomplete?: boolean;
  name: string;
  unit: string;
  q: number;
  c: number;
  min: number;
  product: boolean;
};
export type Recipe = {
  out: string;
  y: number;
  parts: { id: string; q: number }[];
};
export type EventRow = {
  batch?: import("./waste").Batch;
  waste?: import("./waste").Waste;
  incomplete?: boolean;
  date: string;
  type: string;
  label: string;
  value: number;
  origin?: string;
  due?: string;
  paid?: string;
  details?: string;
};
export type Close = {
  drawer: number;
  change: number;
  pix: number;
  card: number;
  debit?: number;
  credit?: number;
  legacy?: number;
  total: number;
  combined: boolean;
  note?: string;
};
export type Line = {
  unitCost?: number | null;
  name: string;
  q: number;
  price: number;
};

export const ways = ["Dinheiro", "Pix", "Débito", "Crédito"] as const;
export type Payment = {
  method: (typeof ways)[number] | "Cartão";
  amount: number;
  installments?: number;
};
export function payments(t: Sale): Payment[] {
  if (t.payments) return t.payments;
  return t.method === "Misto" ? [] : [{ method: t.method, amount: t.total }];
}
export function installmentAmounts(amount: number, n: number) {
  const cents = Math.round(amount * 100);
  check(
    Number.isInteger(n) && n >= 1 && n <= 12 && cents >= n,
    "Confira o número de parcelas e o valor no crédito.",
  );
  return Array.from(
    { length: n },
    (_, i) => (Math.floor(cents / n) + (i < cents % n ? 1 : 0)) / 100,
  );
}
export type Sale = {
  id: string;
  time: string;
  date: string;
  lines: Line[];
  method: Payment["method"] | "Misto";
  payments?: Payment[];
  received: number;
  total: number;
  change: number;
};
export type State = {
  stockHistory?: Record<string, { unit: string; c: number }>;
  finance?: import("./finance").Ledger;
  openings?: Record<string, number>;
  archived?: Record<string, Close>;
  sales?: Sale[];
  revision?: string;
  reviews?: {
    drops?: number;
    date: string;
    at: string;
    actual: number[];
    expected: number[];
    note: string;
  }[];
  items: Item[];
  events: EventRow[];
  recipes: Recipe[];
  closes: Record<string, Close>;
  cakes: Record<string, Record<string, { q: number; price: number }>>;
  change: number;
};
export const day = (d = new Date(), offset = 0) => {
  let t = new Date(d);
  t.setDate(t.getDate() + offset);
  return [
    t.getFullYear(),
    String(t.getMonth() + 1).padStart(2, "0"),
    String(t.getDate()).padStart(2, "0"),
  ].join("-");
};
export function initial(): State {
  return {
    change: 0,
    items: [],
    recipes: [],
    events: [],
    closes: {},
    cakes: {},
    sales: [],
    openings: {},
    reviews: [],
    archived: {},
  };
}
export const round = (v: number) => Math.round(v * 100) / 100;
export function isDrop(s: State, e: EventRow) {
  return (
    e.type === "Sangria" ||
    (e.type === "Saída" &&
      e.label.trim().toLowerCase() === "sangria" &&
      (e.origin === "Gaveta" ||
        (e.origin === "Banco" && s.openings?.[e.date] !== undefined)))
  );
}
export function registerDrop(
  s: State,
  date: string,
  value: number,
  destination: string,
  label: string,
) {
  const c = cash(s, date);
  check(!s.closes[date], "O caixa deste dia já foi fechado.");
  check(
    Number.isFinite(value) &&
      value > 0 &&
      round(value) === value &&
      destination,
    "Confira o valor e o destino.",
  );
  check(
    !c.pdv || value <= c.expected,
    "A sangria supera o saldo esperado da gaveta.",
  );
  s.events.unshift({
    date,
    type: "Sangria",
    label: label || "Retirada de dinheiro",
    origin: "Gaveta",
    value,
    details:
      "→ " + destination + " · " + new Date().toLocaleTimeString("pt-BR"),
  });
}
export function cash(s: State, date: string) {
  const prev = Object.keys(s.closes)
    .filter((k) => k < date)
    .sort()
    .pop();
  const opening =
    s.openings?.[date] ?? (prev ? s.closes[prev].change : s.change);
  const rows = s.events.filter((e) => e.date === date);
  const sum = (f: (e: EventRow) => boolean) =>
    round(rows.filter(f).reduce((a, e) => a + e.value, 0));
  const extra = sum((e) => e.type === "Entrada" && e.origin === "Gaveta");
  const drops = sum((e) => isDrop(s, e));
  const exits = sum(
    (e) =>
      ["Saída", "Compra", "Pagamento"].includes(e.type) &&
      e.origin !== "A prazo" &&
      !isDrop(s, e),
  );
  const drawerOut = sum(
    (e) =>
      ["Saída", "Compra", "Pagamento"].includes(e.type) &&
      e.origin === "Gaveta" &&
      !isDrop(s, e),
  );
  const close = s.closes[date];
  const pdv = s.openings?.[date] !== undefined;
  const tickets = s.sales?.filter((t) => t.date === date) ?? [];
  const parts = tickets.flatMap(payments);
  const by = (m: Payment["method"]) =>
    round(parts.reduce((a, t) => a + (t.method === m ? t.amount : 0), 0));
  const pix = by("Pix"),
    debit = by("Débito"),
    credit = by("Crédito"),
    legacy = by("Cartão"),
    card = round(debit + credit + legacy);
  const money = pdv
    ? by("Dinheiro")
    : close
      ? round(close.drawer - opening + drawerOut + drops - extra)
      : 0;
  const digital = pdv
    ? round(pix + card)
    : close
      ? close.combined
        ? close.total
        : close.pix + close.card
      : 0;
  return {
    opening,
    pdv,
    pix,
    card,
    tickets,
    debit,
    credit,
    legacy,
    drops,
    beforeDrops: round(opening + money + extra - drawerOut),
    expected: round(opening + money + extra - drawerOut - drops),
    extra,
    exits,
    drawerOut,
    money,
    digital,
    sales: round(money + digital),
    loss: sum((e) => e.type === "Descarte"),
    withdraw: close ? round(close.drawer - close.change) : 0,
  };
}
export function check(
  ok: unknown,
  msg = "Confira as quantidades e os valores.",
) {
  if (!ok) throw Error(msg);
}
export function item(s: State, name: string) {
  const x = s.items.find((i) => i.name === name);
  if (!x) throw Error("Selecione um item cadastrado.");
  return x;
}
export function convert(x: Item, q: number, u: string) {
  check(q > 0 && Number.isFinite(q));
  if (u === x.unit || u === "base") return q;
  check(
    (u === "g" && x.unit === "kg") || (u === "mL" && x.unit === "L"),
    "Unidade incompatível com o cadastro.",
  );
  return q / 1000;
}
export function add(x: Item, q: number, cost: number, incomplete = false) {
  check(q > 0 && cost >= 0);
  x.incomplete =
    incomplete || cost === 0 || (x.q > 0 && (!x.c || !!x.incomplete));
  x.c = (x.q * x.c + cost) / (x.q + q);
  x.q += q;
}
export function take(x: Item, q: number) {
  check(q > 0 && q <= x.q + 1e-9, "Estoque insuficiente de " + x.name);
  x.q = Math.max(0, x.q - q);
  return x.c * q;
}
export function make(
  s: State,
  date: string,
  r: Recipe,
  n: number,
  extras = 0,
  reuse = false,
) {
  const dest = item(s, r.out);
  check(dest.product && n > 0 && r.y > 0 && r.parts.length && extras >= 0);
  let incomplete = false;
  const parts: import("./waste").Component[] = [];
  let cost = extras,
    details = [];
  for (const p of r.parts) {
    check(p.id !== r.out, "Origem e destino devem ser diferentes.");
    const x = item(s, p.id);
    incomplete ||= !x.c || !!x.incomplete;
    const used = take(x, p.q * n);
    cost += used;
    parts.push({ name: x.name, unit: x.unit, q: p.q * n, cost: used });
    details.push(
      x.name + " " + p.q * n + " " + x.unit + " × R$ " + x.c.toFixed(4),
    );
  }
  if (extras) parts.push({ name: "Extras", q: 0, unit: "", cost: extras });
  add(dest, r.y * n, cost, incomplete);
  s.events.unshift({
    date,
    batch: { name: r.out, unit: dest.unit, q: r.y * n, parts },
    type: reuse ? "Reuso" : "Produção",
    label: r.out + " · " + r.y * n + " " + dest.unit,
    value: cost,
    incomplete,
    details:
      details.join(" + ") +
      " · extras R$ " +
      extras.toFixed(2) +
      " · R$ " +
      (cost / (r.y * n)).toFixed(4) +
      " por " +
      dest.unit,
  });
}

export function pendingDay(s: State, date: string) {
  return Object.keys(s.openings ?? {})
    .filter((d) => d !== date && !s.closes[d])
    .sort()[0];
}
export function start(s: State, date: string, opening: number) {
  const pending = pendingDay(s, date);
  check(
    !pending,
    "Caixa aberto em " +
      pending?.split("-").reverse().join("/") +
      ". Conclua o fechamento antes de abrir outra data.",
  );
  check(
    s.openings?.[date] === undefined &&
      Number.isFinite(opening) &&
      opening >= 0,
  );
  let a = structuredClone(s);
  if (a.closes[date]) {
    (a.archived ??= {})[date] = a.closes[date];
    delete a.closes[date];
  }
  (a.openings ??= {})[date] = round(opening);
  return a;
}
export function total(lines: Line[]) {
  return round(lines.reduce((a, x) => a + round(x.q * x.price), 0));
}
export function sell(
  s: State,
  date: string,
  id: string,
  lines: Line[],
  input: Payment["method"] | Payment[],
  received: number,
) {
  check(
    s.openings?.[date] !== undefined && !s.closes[date],
    "Abra o caixa antes de vender.",
  );
  check(!s.sales?.some((x) => x.id === id), "Venda já registrada.");
  const a = structuredClone(s);
  for (const l of lines) {
    const x = item(a, l.name);
    check(
      x.product &&
        Number.isFinite(l.q) &&
        l.q > 0 &&
        Number.isFinite(l.price) &&
        l.price > 0 &&
        round(l.price) === l.price &&
        round(l.q * l.price) > 0,
      "Confira produto, quantidade e preço.",
    );
    take(x, l.q);
  }
  const value = total(lines);

  const parts: Payment[] =
    typeof input === "string" ? [{ method: input, amount: value }] : input;
  check(
    value > 0 &&
      Number.isSafeInteger(Math.round(value * 100)) &&
      parts.length > 0 &&
      new Set(parts.map((p) => p.method)).size === parts.length,
    "Confira os pagamentos.",
  );
  for (const p of parts) {
    check(
      ([...ways, "Cartão"] as string[]).includes(p.method) &&
        p.amount > 0 &&
        Number.isFinite(p.amount) &&
        round(p.amount) === p.amount,
      "Informe valores positivos com até duas casas decimais.",
    );
    if (p.method === "Crédito")
      installmentAmounts(p.amount, p.installments ?? 1);
    else
      check(
        p.installments === undefined,
        "Parcelamento disponível somente no crédito.",
      );
  }
  check(
    parts.reduce((a, p) => a + Math.round(p.amount * 100), 0) ===
      Math.round(value * 100),
    "A soma dos pagamentos precisa fechar o total.",
  );
  const method = parts.length === 1 ? parts[0].method : "Misto";
  const money = parts.find((p) => p.method === "Dinheiro")?.amount ?? 0;
  const paid = money ? received : 0;
  check(
    Number.isFinite(paid) && round(paid) === paid && paid >= money,
    "Confira o dinheiro recebido.",
  );
  const change = round(paid - money);
  check(
    !change || change <= cash(s, date).expected,
    "Troco insuficiente na gaveta. Registre um suprimento.",
  );
  (a.sales ??= []).unshift({
    id,
    time: new Date().toLocaleTimeString("pt-BR"),
    date,
    lines: lines.map((l) => {
      const x = item(s, l.name);
      return { ...l, unitCost: x.c > 0 && !x.incomplete ? x.c : null };
    }),
    method,
    payments: structuredClone(parts),
    received: paid,
    total: value,
    change,
  });
  return a;
}
export function stockStatus({ q, min }: Pick<Item, "q" | "min">) {
  const equal =
    Math.abs(q - min) <=
    Number.EPSILON * Math.max(Math.abs(q), Math.abs(min)) * 8;
  return equal ? "No limite" : q < min ? "Repor" : "Normal";
}
