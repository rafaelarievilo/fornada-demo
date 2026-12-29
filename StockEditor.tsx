import React, { useState } from "react";
import { item, type State } from "./model";
import { editStock } from "./inventory";
export function StockEditor({
  s,
  id,
  date,
  save,
  close,
}: {
  s: State;
  id: string;
  date: string;
  save: (a: State) => Promise<void>;
  close: () => void;
}) {
  const x = item(s, id),
    [unit, U] = useState(x.unit),
    [factor, F] = useState(""),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  const change = unit !== x.unit,
    ratio = change ? Number(factor) : 1;
  const field = (k: string, l: string, d: number) => (
    <label>
      {l}
      <input
        name={k}
        type="number"
        min="0"
        step="any"
        defaultValue={d}
        required
      />
    </label>
  );
  async function commit(data?: FormData) {
    if (busy) return;
    try {
      const a = data
        ? editStock(
            s,
            id,
            date,
            {
              name: String(data.get("label")).trim(),
              product: data.get("kind") === "Produto",
              unit,
              q: Number(data.get("q")),
              min: Number(data.get("min")),
              c: Number(data.get("cost")),
              incomplete:
                x.incomplete && Number(data.get("cost")) === x.c / ratio,
            },
            ratio,
          )
        : editStock(s, id, date);
      if (
        !data &&
        !confirm(
          "Excluir " +
            id +
            " do estoque desta filial? O saldo de " +
            x.q +
            " " +
            x.unit +
            " e a ficha própria serão removidos. As vendas e os lançamentos anteriores serão mantidos. Esta ação não pode ser desfeita.",
        )
      )
        return;
      if (
        data &&
        change &&
        !confirm(
          "Converter também as quantidades nas fichas técnicas usando o fator informado? Confira saldo, custo e mínimo antes de continuar.",
        )
      )
        return;
      B(true);
      await save(a);
      close();
    } catch (e) {
      E((e as Error).message);
      B(false);
    }
  }
  return (
    <div className="overlay">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void commit(new FormData(e.currentTarget));
        }}
      >
        <div className="top">
          <h2>Editar item</h2>
          <button type="button" onClick={close} disabled={busy}>
            Voltar
          </button>
        </div>
        <label>
          Nome
          <input name="label" required defaultValue={x.name} />
        </label>
        <div className="pair">
          <label>
            Tipo
            <select name="kind" defaultValue={x.product ? "Produto" : "Insumo"}>
              <option>Insumo</option>
              <option>Produto</option>
            </select>
          </label>
          <label>
            Unidade base
            <select
              name="unit"
              value={unit}
              onChange={(e) => {
                U(e.target.value);
                F("");
                E("");
              }}
            >
              {["kg", "L", "un", "pct"].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
        </div>
        {change && (
          <>
            <label>
              Quantos {unit} equivalem a 1 {x.unit}?
              <input
                type="number"
                name="factor"
                min="0.000000001"
                step="any"
                required
                value={factor}
                onChange={(e) => F(e.target.value)}
              />
            </label>
            <small>
              Para corrigir só a unidade, informe 1. Para converter uma garrafa
              de 900 mL em litros, informe 0,9. A conversão recalcula os campos
              abaixo e as fichas.
            </small>
          </>
        )}
        {ratio > 0 && (
          <div key={unit + factor}>
            {field("q", "Saldo atual (" + unit + ")", x.q * ratio)}
            {field("cost", "Custo por " + unit + " (R$)", x.c / ratio)}
            {field("min", "Mínimo (" + unit + ")", x.min * ratio)}
          </div>
        )}
        <small>
          Ajuste de cadastro não gera compra, descarte ou movimentação de caixa.
        </small>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || !(ratio > 0)}>
          Salvar
        </button>
        <button
          type="button"
          className="missing"
          disabled={busy}
          onClick={() => commit()}
        >
          Excluir item
        </button>
      </form>
    </div>
  );
}
