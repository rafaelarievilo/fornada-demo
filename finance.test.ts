import test from "node:test";
import assert from "node:assert/strict";
import { initial, start, make, sell, round, cash } from "./model";
import { report, portion } from "./finance";
const d = "2026-12-25";
export function sample() {
  let a = start(initial(), d, 50);
  a.items = [
    { name: "Farinha", q: 1, c: 7.42, min: 0, product: false, unit: "kg" },
    { name: "Pão", q: 0, c: 0, min: 0, product: true, unit: "un" },
  ];
  make(a, d, { out: "Pão", y: 24, parts: [{ id: "Farinha", q: 1 }] }, 1);
  for (const q of [10, 14])
    a = sell(
      a,
      d,
      String(q),
      [{ name: "Pão", q, price: 0.51 }],
      q === 10 ? "Dinheiro" : "Cartão",
      5.1,
    );
  a.closes[d] = {
    drawer: 55.1,
    change: 50,
    pix: 0,
    card: 7.14,
    total: 0,
    combined: false,
  };
  return a;
}
test("24 pães, antes de despesas, custo médio histórico", () => {
  const a = sample();
  a.items[1].c = 999;
  const r = report(a, d, d);
  assert.equal(round(r.revenue), 12.24);
  assert.equal(round(r.cost), 7.42);
  assert.equal(round(r.gross), 4.82);
  assert.equal(round((r.gross * 100) / r.revenue), 39.38);
  assert.equal(cash(a, d).expected, 55.1);
  assert.equal(r.list[0].q, 24);
  assert.equal(r.card, 7.14);
  assert.ok(r.warnings.length);
});
test("antigas estimadas sem reescrever registros, ausência bloqueia", () => {
  const a = sample();
  for (const t of a.sales!) delete t.lines[0].unitCost;
  a.items[1].c = 10;
  const before = structuredClone(a),
    r = report(a, d, d);
  assert.equal(round(r.gross), 4.82);
  assert.ok(r.list[0].sources.has("Estimativa pelos lotes do dia"));
  assert.deepEqual(a, before);
  a.events = [];
  assert.equal(report(a, d, d).cost, 240);
  a.items[1].c = 0;
  assert.ok(report(a, d, d).missing);
});
test("despesas, taxas, perdas e exclusões de caixa", () => {
  const a = sample();
  for (const type of ["Compra", "Pagamento", "Saída", "Entrada", "Reuso"])
    a.events.push({ date: d, type, label: "Movimento", value: 100 });
  a.events.push({ date: d, type: "Descarte", label: "Perda", value: 0.2 });
  a.finance = {
    rates: { "2026-12": { card: 2, tax: 3 } },
    expenses: [
      {
        date: d,
        id: "f",
        label: "Aluguel",
        kind: "Fixa",
        monthly: true,
        value: 31,
      },
      {
        date: d,
        id: "v",
        label: "Entrega",
        kind: "Variável",
        monthly: false,
        value: 0.5,
      },
    ],
  };
  const r = report(a, d, d);
  assert.equal(round(r.result), 2.61);
  assert.equal(round(r.contribution), 3.81);
  assert.equal(r.fixed, 1);
  assert.equal(r.list[0].variable, 0.5);
  assert.equal(portion(a.finance.expenses[0], "2026-12-01", "2026-12-31"), 31);
  assert.equal(report(a, "2027-01-01", "2027-01-31").result, 0);
});
test("custo faltante na venda permanece ausente", () => {
  const a = sample();
  a.sales![0].lines[0].unitCost = null;
  assert.ok(report(a, d, d).missing);
});
