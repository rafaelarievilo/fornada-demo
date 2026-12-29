import React, { useState } from "react";
import { wasteReport } from "./waste";
import type { State } from "./model";
const br = (x: number) =>
  x.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmt = (d: string) => d.split("-").reverse().join("/");
function qty(q: number, u: string) {
  const small = q < 1 && ["L", "kg"].includes(u);
  return (
    (small ? q * 1000 : q).toLocaleString("pt-BR", {
      maximumFractionDigits: 5,
    }) +
    " " +
    (small ? (u === "kg" ? "g" : "mL") : u)
  );
}
export function WasteView({
  s,
  from,
  to,
}: {
  s: State;
  from: string;
  to: string;
}) {
  const [kind, K] = useState("Todos");
  const rows = wasteReport(s, from, to).filter(
    (x) => kind === "Todos" || x.product === (kind === "Produtos"),
  );
  const products = rows.filter((x) => x.product),
    priced = products.filter((x) => x.price !== undefined);
  const groups = new Map<
    string,
    { name: string; unit: string; q: number; cost: number }
  >();
  for (const x of rows) {
    const k = JSON.stringify([x.name, x.unit, x.product]),
      g = groups.get(k) ?? { name: x.name, unit: x.unit, q: 0, cost: 0 };
    g.q += x.q;
    g.cost += x.cost;
    groups.set(k, g);
  }
  return (
    <div className="waste">
      <div className="stockFilter">
        {["Todos", "Produtos", "Insumos"].map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => K(k)}>
            {k}
          </button>
        ))}
      </div>
      <section className="summary">
        <small>AVARIAS · {rows.length} DESCARTE(S)</small>
        <h3>Perda a custo · {br(rows.reduce((a, x) => a + x.cost, 0))}</h3>
        {kind !== "Insumos" && (
          <p>
            Venda potencial perdida ·{" "}
            {priced.length
              ? br(priced.reduce((a, x) => a + x.q * x.price!, 0))
              : "—"}
          </p>
        )}
        <small>
          O resultado já desconta a perda a custo. A venda potencial é uma
          estimativa e não entra no caixa.
        </small>
      </section>
      {rows.some((x) => x.incomplete) && (
        <p className="notice">Há custos ausentes ou incompletos.</p>
      )}
      {priced.length < products.length && (
        <p>
          Produtos sem preço de referência ficam fora da estimativa de venda.
        </p>
      )}
      <section>
        <h2>Total descartado por item</h2>
        {!rows.length && <p>Nenhum descarte neste filtro.</p>}
        {[...groups].map(([k, x]) => (
          <div className="row" key={k}>
            <div>
              {x.name}
              <small>{qty(x.q, x.unit)}</small>
            </div>
            <div>{br(x.cost)}</div>
          </div>
        ))}
        <small>
          O filtro Insumos mostra descartes diretos. Os ingredientes de um
          produto descartado aparecem no detalhe dele, sem nova baixa.
        </small>
      </section>
      {rows.map((x, i) => (
        <section key={i}>
          <small>
            {fmt(x.date)} ·{" "}
            {x.product === null
              ? "Tipo indisponível"
              : x.product
                ? "Produto"
                : "Insumo"}
          </small>
          <h2>
            {x.name} · {qty(x.q, x.unit)}
          </h2>
          <p>Motivo · {x.reason}</p>
          <div className="row">
            <div>Perda a custo</div>
            <div>{br(x.cost)}</div>
          </div>
          {x.product && (
            <>
              <div className="row">
                <div>Venda potencial perdida</div>
                <div>
                  {x.price === undefined ? "Sem preço" : br(x.q * x.price)}
                </div>
              </div>
              {x.price !== undefined && (
                <small>
                  {x.source} · {br(x.price)} / {x.unit}
                </small>
              )}
              {x.parts.length ? (
                <details open>
                  <summary>Composição estimada do descarte</summary>
                  <small>
                    Proporção do último lote registrado até {fmt(x.batchDate!)}.
                    A composição pode diferir do custo médio do estoque.
                  </small>
                  {x.parts.map((p, j) => (
                    <div className="row" key={j}>
                      <div>
                        {p.name}
                        <small>{p.unit && qty(p.q, p.unit)}</small>
                      </div>
                      <div>{br(p.cost)}</div>
                    </div>
                  ))}
                  <div className="row">
                    <div>Total proporcional do lote</div>
                    <div>{br(x.parts.reduce((a, p) => a + p.cost, 0))}</div>
                  </div>
                </details>
              ) : (
                <small>Sem composição de lote disponível.</small>
              )}
            </>
          )}
        </section>
      ))}
    </div>
  );
}
