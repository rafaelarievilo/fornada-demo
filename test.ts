import { initial } from "./qa/fixture";
import test from "node:test";
import assert from "node:assert/strict";
import { cash, item, make, convert, add, round } from "./model";
const d = "2026-01-01";
test("gaveta e consolidado exclusivo", () => {
  let s = initial(d);
  assert.equal(cash(s, d).money, 840);
  assert.equal(cash(s, d).sales, 2490);
  s.closes[d].combined = true;
  s.closes[d].total = 350;
  assert.equal(cash(s, d).sales, 1190);
  assert.equal(cash(s, d).withdraw, 815);
  s.closes[d].change = 200;
  assert.equal(cash(s, "2026-01-02").opening, 200);
});
test("prazo, banco e gaveta", () => {
  let s = initial(d);
  assert.equal(cash(s, d).exits, 45);
  s.events.push({
    type: "Pagamento",
    date: d,
    origin: "Banco",
    label: "x",
    value: 96,
  });
  assert.equal(cash(s, d).exits, 141);
  assert.equal(cash(s, d).money, 840);
});
test("conversão e custo histórico", () => {
  let s = initial(d),
    x = s.items[0];
  assert.equal(convert(x, 500, "g"), 0.5);
  assert.equal(convert(s.items[3], 250, "mL"), 0.25);
  assert.throws(() => convert(x, 2, "mL"));
  make(s, d, s.recipes[0], 2);
  assert.equal(x.q, 6);
  add(x, 6, 60);
  assert.ok(Math.abs(x.c - 7.4) < 1e-10);
  assert.equal(round(s.events[0].value), 11);
  assert.equal(item(s, "Pão francês").q, 180);
});
test("reuso sem perda em dobro", () => {
  let s = initial(d);
  make(
    s,
    d,
    {
      out: "Torrada",
      y: 5,
      parts: [
        { id: "Pão francês", q: 20 },
        { id: "Embalagem", q: 5 },
      ],
    },
    1,
    2,
    true,
  );
  assert.equal(round(s.events[0].value / 5), 2.43);
  assert.equal(cash(s, d).loss, 3.36);
  assert.equal(s.items[4].q, 75);
  assert.throws(() => make(s, d, s.recipes[0], 100));
});
import { stockStatus } from "./model";
test("reposição apenas abaixo do mínimo", () => {
  for (const [q, min, status] of [
    [0.99, 1, "Repor"],
    [1, 1, "No limite"],
    [1.01, 1, "Normal"],
    [0, 0, "No limite"],
    [0.3 - 0.2, 0.1, "No limite"],
  ] as const)
    assert.equal(stockStatus({ q, min }), status);
});
import { editStock } from "./inventory";
test("editar unidade, converter ficha, preservar histórico e proteger exclusão", () => {
  const a = initial(d),
    x = a.items[0];
  const b = editStock(
    a,
    x.name,
    d,
    {
      ...x,
      name: "Farinha pacote",
      unit: "pct",
      q: x.q * 2,
      min: x.min * 2,
      c: x.c / 2,
    },
    2,
  );
  assert.equal(b.recipes[0].parts[0].q, 2);
  assert.equal(b.recipes[0].parts[0].id, "Farinha pacote");
  assert.throws(() => editStock(b, "Farinha pacote", d));
  const c = editStock(b, "Pão francês", d);
  assert.equal(c.recipes.length, 0);
  assert.equal(c.items.length, b.items.length - 1);
  assert.deepEqual(c.closes, a.closes);
  assert.equal(a.recipes[0].parts[0].q, 1);
});
