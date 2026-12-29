import { initial } from "./qa/fixture";
import { test } from "node:test";
import assert from "node:assert/strict";
import { cash, sell, start, item } from "./model";
const d = "2026-12-25",
  s = initial(d),
  a = start(s, d, 150),
  line = { name: "Pão francês", q: 2, price: 5 };
const b = sell(a, d, "1", [line], "Dinheiro", 20);
test("preserva fechamento manual e baixa uma vez", () => {
  assert.equal(cash(s, d).sales, 2490);
  assert.deepEqual(a.archived?.[d], s.closes[d]);
  assert.equal(b.sales?.[0].change, 10);
  assert.equal(item(b, line.name).q, 118);
  assert.equal(cash(b, d).expected, 135);
  assert.equal(item(a, line.name).q, 120);
  assert.throws(() => sell(b, d, "1", [line], "Dinheiro", 20));
});
test("rejeita lote parcial, insumo, dinheiro insuficiente e troco indisponível", () => {
  for (const lines of [[line, { ...line, q: 119 }], [{ ...line, name: "Sal" }]])
    assert.throws(() => sell(a, d, "3", lines, "Pix", 0));
  for (const value of [9, 200])
    assert.throws(() => sell(a, d, "4", [line], "Dinheiro", value));
  assert.equal(a.sales, undefined);
  assert.equal(a.items[5].q, 120);
});
test("Pix e cartão sem duplicação no fechamento", () => {
  const x = sell(
    sell(b, d, "2", [{ ...line, price: 50 }], "Pix", 0),
    d,
    "3",
    [line],
    "Cartão",
    0,
  );
  x.closes[d] = {
    drawer: 135,
    change: 100,
    pix: 80,
    card: 30,
    total: 110,
    combined: false,
  };
  const c = cash(x, d);
  assert.equal(c.sales, 120);
  assert.equal(c.pix, 100);
  assert.equal(c.card, 10);
  assert.equal(c.expected, 135);
  assert.equal(cash(x, "2026-12-26").opening, 100);
  assert.throws(() => sell(x, d, "4", [line], "Pix", 0));
});
import { registerDrop, initial as empty } from "./model";

test("sangria anterior registrada como Banco sem duplicação", () => {
  const x = start(empty(), d, 50);
  x.sales = [
    {
      id: "qa",
      date: d,
      time: "12:00",
      total: 610.9,
      received: 610.9,
      change: 0,
      method: "Dinheiro",
      lines: [{ name: "a", price: 610.9, q: 1, unitCost: 1 }],
    },
  ];
  x.events.push({
    date: d,
    type: "Saída",
    label: "Sangria",
    origin: "Banco",
    value: 610.9,
  });
  const copy = structuredClone(x);
  assert.equal(cash(x, d).expected, 50);
  assert.equal(cash(x, d).beforeDrops, 660.9);
  assert.equal(cash(x, d).exits, 0);
  assert.equal(report(x, d, d).outs.length, 0);
  assert.equal(report(x, d, d).revenue, 610.9);
  assert.deepEqual(x, copy);
  assert.throws(() => registerDrop(x, d, 51, "Banco", ""));
});
test("sangrias acumuladas, independente do destino, sem reduzir vendas", () => {
  const x = start(empty(), d, 50);
  registerDrop(x, d, 10, "Banco", "");
  registerDrop(x, d, 15, "Cofre", "");
  assert.equal(cash(x, d).expected, 25);
  assert.equal(cash(x, d).drops, 25);
  assert.equal(cash(x, d).sales, 0);
  x.closes[d] = {
    change: 25,
    drawer: 25,
    pix: 0,
    card: 0,
    total: 0,
    combined: false,
  };
  assert.equal(cash(x, d).withdraw, 0);
  assert.throws(() => registerDrop(x, d, 1, "Banco", ""));
  delete x.openings![d];
  x.change = 50;
  assert.equal(cash(x, d).money, 0);
});
import { pendingDay } from "./model";
test("bloqueia outro dia, respeita a filial e libera após fechar sem abrir automaticamente", () => {
  const a = start(empty(), d, 50);
  const later = "2026-12-28";
  assert.equal(pendingDay(a, later), d);
  assert.throws(() => start(a, later, 50), /25\/12\/2026/);
  assert.throws(() => start(a, "2026-12-24", 0));
  assert.equal(pendingDay(empty(), later), undefined);
  a.closes[d] = {
    drawer: 50,
    change: 40,
    pix: 0,
    card: 0,
    total: 0,
    combined: false,
  };
  assert.equal(cash(a, later).opening, 40);
  assert.equal(pendingDay(a, later), undefined);
  assert.equal(a.openings?.[later], undefined);
  assert.equal(start(a, later, 40).openings?.[later], 40);
  a.openings = { "2026-12-21": 20, "2026-12-20": 30 };
  assert.equal(pendingDay(a, later), "2026-12-20");
});

import { installmentAmounts, type Payment } from "./model";
import { report } from "./finance";
const mixed: Payment[] = [
  { method: "Dinheiro", amount: 2 },
  { method: "Pix", amount: 1 },
  { method: "Débito", amount: 2 },
  { method: "Crédito", amount: 5, installments: 3 },
];
test("Venda mista baixa uma vez e só cobra taxa na parte dos cartões", () => {
  const x = sell(a, d, "m", [line], mixed, 10);
  x.finance = { expenses: [], rates: { "2026-12": { card: 2, tax: 0 } } };
  const c = cash(x, d);
  assert.deepEqual(
    [c.money, c.pix, c.debit, c.credit, c.card, c.sales, c.expected],
    [2, 1, 2, 5, 7, 10, 127],
  );
  assert.equal(x.sales![0].change, 8);
  assert.equal(item(x, line.name).q, 118);
  assert.equal(report(x, d, d).fees, 0.14);
  assert.deepEqual(installmentAmounts(5, 3), [1.67, 1.67, 1.66]);
});
test("Bloqueia divergência, parcela inválida e troco insuficiente", () => {
  for (const p of [
    mixed.slice(1),
    [...mixed, { method: "Pix" as const, amount: 1 }],
    mixed.map((x) => ({ ...x, installments: 2 })),
    mixed.map((x) => (x.method === "Crédito" ? { ...x, installments: 13 } : x)),
  ])
    assert.throws(() => sell(a, d, "x", [line], p, 5));
  assert.throws(() => sell(a, d, "x", [line], mixed, 1));
  assert.throws(() => installmentAmounts(0.02, 3));
});
test("Cartão histórico sem modalidade preservado", () => {
  const x = sell(a, d, "x", [line], "Cartão", 0);
  delete x.sales![0].payments;
  assert.equal(cash(x, d).legacy, 10);
  assert.equal(cash(x, d).credit, 0);
});
