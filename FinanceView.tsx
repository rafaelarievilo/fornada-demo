import { WasteView } from "./WasteView";
import React, { useState } from "react";
import { report, monthEnd, type Expense } from "./finance";
import { round, check, type State } from "./model";
const br = (x: number) =>
  x.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v: number, d: number) =>
  d
    ? ((100 * v) / d).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + "%"
    : "—";
const fmt = (d: string) => d.split("-").reverse().join("/");
const formulas = {
  cost: "soma das quantidades vendidas × seus custos unitários",
  gross: "receita − custo vendido",
  margin: "ganho bruto ÷ receita × 100",
  contribution: "ganho bruto − taxas de cartão − impostos − despesas variáveis",
  result: "contribuição − descartes a custo − despesas fixas",
  sales: "vendas do PDV + estimativas dos dias sem PDV",
  fees: "vendas no cartão × taxa de cada mês",
  tax: "receita de vendas × alíquota de cada mês",
};
function Hint({ text }: { text: string }) {
  return <span className="formula"> ({text})</span>;
}
type Props = { s: State; date: string };
export function Overview({ s, date, go }: Props & { go: () => void }) {
  const r = report(s, date, date);
  return (
    <section className="fin">
      <div className="top">
        <h2>Financeiro do dia</h2>
        <button onClick={go}>Ver análise →</button>
      </div>
      <div className="metrics">
        <div>
          Custo vendido
          <Hint text={formulas.cost} />
          <b>{r.missing ? "Incompleto" : br(r.cost)}</b>
        </div>
        <div>
          Ganho bruto
          <Hint text={formulas.gross} />
          <b>{r.missing ? "—" : br(r.gross)}</b>
        </div>
        <div>
          Margem bruta
          <Hint text={formulas.margin} />
          <b>{r.missing ? "—" : pct(r.gross, r.revenue)}</b>
        </div>
      </div>
      <small>
        Antes de taxas, impostos, despesas e perdas. {r.warnings.join(" ")}
      </small>
    </section>
  );
}
export function Finance({
  s,
  date,
  save,
}: Props & { save: (a: State) => Promise<void> }) {
  const [waste, setWaste] = useState(false);
  const [mode, M] = useState("Dia"),
    [start, S] = useState(date),
    [end, D] = useState(date),
    [month, H] = useState(date.slice(0, 7)),
    [edit, E] = useState<Partial<Expense> | null>(null),
    [rates, T] = useState(false),
    [error, A] = useState("");
  const m = date.slice(0, 7),
    from = mode === "Dia" ? date : mode === "Mês" ? m + "-01" : start,
    to = mode === "Dia" ? date : mode === "Mês" ? monthEnd(m) : end;
  const valid = !!from && !!to && from <= to,
    r = report(s, from, to),
    config = s.finance?.rates[month];
  const show = (n: number) => (r.missing ? "—" : br(n));
  function close() {
    E(null);
    T(false);
    A("");
  }
  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    try {
      const f = new FormData(ev.currentTarget),
        str = (k: string) => String(f.get(k) ?? "").trim(),
        a = structuredClone(s),
        ledger = (a.finance ??= { expenses: [], rates: {} });
      if (rates) {
        const get = (k: string) => (str(k) === "" ? null : +str(k));
        ledger.rates[month] = { card: get("card"), tax: get("tax") };
      } else if (edit) {
        const label = str("label"),
          value = round(+str("amount")),
          monthly = str("monthly") === "on";
        check(label && value > 0);
        const entry: Expense = {
          id: edit.id ?? crypto.randomUUID(),
          label,
          value,
          monthly,
          date: str("date"),
          kind: str("kind") as Expense["kind"],
        };
        check(
          !ledger.expenses.some(
            (e) =>
              e.id !== entry.id &&
              e.label.toLowerCase() === label.toLowerCase() &&
              e.value === value &&
              (monthly && e.monthly
                ? e.date.slice(0, 7) === entry.date.slice(0, 7)
                : e.date === entry.date),
          ),
          "Já existe uma despesa igual. Confira ou diferencie a descrição.",
        );
        ledger.expenses = [
          entry,
          ...ledger.expenses.filter((e) => e.id !== entry.id),
        ];
      }
      await save(a);
      close();
    } catch (e) {
      A((e as Error).message);
    }
  }
  return (
    <div className="fin">
      <div className="stockFilter" style={{ marginBottom: 16 }}>
        <button aria-pressed={!waste} onClick={() => setWaste(false)}>
          Resultado
        </button>
        <button aria-pressed={waste} onClick={() => setWaste(true)}>
          Avarias
        </button>
      </div>
      <div className="tabs">
        {["Dia", "Mês", "Período"].map((x) => (
          <button
            key={x}
            className={mode === x ? "primary" : ""}
            onClick={() => M(x)}
          >
            {x}
          </button>
        ))}
      </div>
      {mode === "Período" ? (
        <div className="pair">
          <label>
            De
            <input
              type="date"
              value={start}
              onChange={(e) => S(e.target.value)}
            />
          </label>
          <label>
            Até
            <input
              type="date"
              value={end}
              onChange={(e) => D(e.target.value)}
            />
          </label>
        </div>
      ) : (
        <p>
          {fmt(from)}
          {from !== to ? " a " + fmt(to) : ""} · Use a data no topo para mudar a
          referência.
        </p>
      )}
      {valid && waste ? (
        <WasteView s={s} from={from} to={to} />
      ) : !valid ? (
        <p role="alert">Confira o intervalo de datas.</p>
      ) : (
        <>
          <section className="summary">
            <small>
              RESULTADO GERENCIAL ·{" "}
              {r.missing
                ? "INCOMPLETO"
                : r.warnings.length
                  ? "PARCIAL / ESTIMADO"
                  : "VALORES LANÇADOS"}
            </small>
            <Hint text={formulas.result} />
            <strong>{r.missing ? "Custo pendente" : br(r.result)}</strong>
            <span>
              Margem do resultado ·{" "}
              {r.missing ? "margem indisponível" : pct(r.result, r.revenue)}
              <Hint text="resultado gerencial ÷ receita × 100" />
            </span>
            <div className="metrics">
              <div>
                Receita
                <Hint text={formulas.sales} />
                <b>{br(r.revenue)}</b>
              </div>
              <div>
                Ganho bruto
                <Hint text={formulas.gross} />
                <b>{show(r.gross)}</b>
              </div>
              <div>
                Margem bruta
                <Hint text={formulas.margin} />
                <b>{r.missing ? "—" : pct(r.gross, r.revenue)}</b>
              </div>
            </div>
          </section>
          {r.warnings.length > 0 && (
            <div className="notice">
              {r.warnings.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>
          )}
          <div className="tabs">
            <button className="primary" onClick={() => E({ date: from })}>
              + Despesa
            </button>
            <button
              onClick={() => {
                H(from.slice(0, 7));
                T(true);
              }}
            >
              Taxas e impostos
            </button>
          </div>
          <section>
            <h2>Desempenho por produto</h2>
            {!r.list.length && (
              <p>Sem vendas detalhadas no PDV neste período.</p>
            )}
            {r.list.map((p) => {
              const g = p.revenue - p.cost,
                k = g - p.taxes - p.fees - p.variable;
              return (
                <article key={JSON.stringify([p.name, p.unit])}>
                  <div className="top">
                    <b>{p.name}</b>
                    <b>
                      Receita {br(p.revenue)}
                      <Hint text="soma das vendas deste produto" />
                    </b>
                  </div>
                  <small>
                    {p.q.toLocaleString("pt-BR", { maximumFractionDigits: 5 })}{" "}
                    {p.unit} · Preço médio {br(p.revenue / p.q)}
                    <Hint text="receita do produto ÷ quantidade vendida" /> ·{" "}
                    {[...p.sources].join(" / ")}
                  </small>
                  <div className="metrics">
                    <div>
                      Custo vendido
                      <Hint text={formulas.cost} />
                      <b>{p.missing ? "—" : br(p.cost)}</b>
                    </div>
                    <div>
                      Ganho bruto
                      <Hint text={formulas.gross} />
                      <b>{p.missing ? "—" : br(g)}</b>
                    </div>
                    <div>
                      Margem bruta
                      <Hint text={formulas.margin} />
                      <b>{p.missing ? "—" : pct(g, p.revenue)}</b>
                    </div>
                  </div>
                  <div className="row">
                    <div>
                      Contribuição {p.partial ? "parcial" : ""}
                      <Hint text={formulas.contribution} />
                    </div>
                    <div>
                      {p.missing ? "—" : br(k) + " · " + pct(k, p.revenue)}
                      {!p.missing && (
                        <Hint text="contribuição ÷ receita × 100" />
                      )}
                    </div>
                  </div>
                  <small>
                    Taxas calculadas {br(p.fees)}
                    <Hint text={formulas.fees} /> · Impostos calculados{" "}
                    {br(p.taxes)}
                    <Hint text={formulas.tax} /> · Variáveis rateadas{" "}
                    {br(p.variable)}
                    <Hint text="despesas variáveis × participação do produto nas vendas do PDV" />
                  </small>
                </article>
              );
            })}
          </section>
          <section>
            <h2>Resultado do período</h2>
            <small>
              Taxas por mês ·{" "}
              {Array.from(
                new Set([
                  from.slice(0, 7),
                  ...Object.keys(s.finance?.rates ?? {}).filter(
                    (k) => k >= from.slice(0, 7) && k <= to.slice(0, 7),
                  ),
                ]),
              )
                .sort()
                .map((k) => {
                  const rate = s.finance?.rates[k];
                  return (
                    <div key={k}>
                      {fmt(k)} · Cartão{" "}
                      {rate?.card == null ? "pendente" : rate.card + "%"} ·
                      Imposto {rate?.tax == null ? "pendente" : rate.tax + "%"}
                    </div>
                  );
                })}
            </small>
            {[
              ["Receita de vendas", br(r.revenue), formulas.sales],
              ["Custo vendido conhecido", br(r.cost), formulas.cost],
              ["Ganho bruto", show(r.gross), formulas.gross],
              [
                "Taxas calculadas sobre " + br(r.card) + " no cartão",
                br(r.fees),
                formulas.fees,
              ],
              ["Impostos calculados", br(r.taxes), formulas.tax],
              [
                "Despesas variáveis",
                br(r.variable),
                "soma das despesas variáveis atribuídas ao período, incluindo rateios",
              ],
              ["Contribuição", show(r.contribution), formulas.contribution],
              [
                "Descartes a custo",
                br(r.losses),
                "soma das quantidades descartadas × seus custos unitários",
              ],
              [
                "Despesas fixas",
                br(r.fixed),
                "soma das despesas fixas atribuídas ao período, incluindo rateios",
              ],
              ["Resultado gerencial", show(r.result), formulas.result],
            ].map(([l, v, formula]) => (
              <div className="row" key={l}>
                <div>
                  {l}
                  <Hint text={formula} />
                </div>
                <div>{v}</div>
              </div>
            ))}
            <small>
              As deduções aparecem em valores positivos. Valores não informados
              ficam fora do cálculo. Vendas manuais estimadas {br(r.manual)}. O
              resultado depende da cobertura dos lançamentos e não representa
              lucro líquido apurado.
            </small>
          </section>
          <section>
            <h2>Despesas por competência</h2>
            {!r.expenses.length && <p>Nenhuma despesa lançada no período.</p>}
            {r.expenses.map((e) => (
              <div className="row" key={e.id}>
                <div>
                  {e.label}
                  <small>
                    {e.kind} ·{" "}
                    {e.monthly
                      ? "Mensal " +
                        fmt(e.date.slice(0, 7)) +
                        " · total " +
                        br(e.value)
                      : fmt(e.date)}
                  </small>
                </div>
                <button onClick={() => E(e)}>{br(e.amount)} · Editar</button>
              </div>
            ))}
            <small>
              Registre aqui cada despesa uma vez, mesmo quando o pagamento
              aparecer no caixa. Compras entram no estoque. Pagamentos, saídas,
              retiradas, troco e suprimentos não são despesas automáticas.
            </small>
            {r.outs.length > 0 && (
              <details>
                <summary>Conferir saídas de caixa ({r.outs.length})</summary>
                {r.outs.map((e, i) => (
                  <p key={i}>
                    {fmt(e.date)} · {e.label} · {br(e.value)}
                  </p>
                ))}
              </details>
            )}
          </section>
          <section>
            <h2>Como interpretar</h2>
            <p>
              Vendas novas usam o custo médio do estoque salvo na venda. Nas
              antigas, usamos a média ponderada da produção e do reuso do mesmo
              dia. Sem lote, usamos o custo atual, que pode mudar. Não há
              vínculo comprovado entre lote e venda. Custo zero ou incompleto
              impede apurar o ganho.
            </p>
            <p>
              O caixa acompanha dinheiro recebido e pago. Aqui vale a data da
              venda ou da despesa. Divergências de fechamento não alteram o
              resultado. As despesas mensais são proporcionais aos dias do mês
              incluídos na consulta. O arredondamento é feito na exibição.
            </p>
          </section>
        </>
      )}
      {(edit || rates) && (
        <div className="overlay">
          <form onSubmit={submit}>
            <div className="top">
              <h2>
                {rates
                  ? "Taxas e impostos"
                  : edit?.id
                    ? "Editar despesa"
                    : "Nova despesa"}
              </h2>
              <button type="button" onClick={close}>
                Voltar
              </button>
            </div>
            {rates ? (
              <>
                <label>
                  Mês de competência
                  <input
                    type="month"
                    required
                    value={month}
                    onChange={(e) => H(e.target.value)}
                  />
                </label>
                <div key={month}>
                  <label>
                    Taxa sobre vendas em cartão (%)
                    <input
                      name="card"
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      defaultValue={config?.card ?? ""}
                    />
                  </label>
                  <label>
                    Imposto sobre vendas (%)
                    <input
                      name="tax"
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      defaultValue={config?.tax ?? ""}
                    />
                  </label>
                </div>
                <small>
                  Vazio significa desconhecido. Informe zero se não incidir.
                  Salvar recalcula o mês todo, sem alterar as vendas. Não repita
                  como despesa.
                </small>
              </>
            ) : (
              <>
                <label>
                  Descrição
                  <input name="label" required defaultValue={edit?.label} />
                </label>
                <label>
                  Tipo
                  <select name="kind" defaultValue={edit?.kind}>
                    <option>Fixa</option>
                    <option>Variável</option>
                  </select>
                </label>
                <label>
                  Data de competência
                  <input
                    name="date"
                    type="date"
                    required
                    defaultValue={edit?.date}
                  />
                </label>
                <label>
                  Valor total (R$)
                  <input
                    name="amount"
                    type="number"
                    min=".01"
                    step=".01"
                    required
                    defaultValue={edit?.value}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    name="monthly"
                    defaultChecked={edit?.monthly}
                  />{" "}
                  Distribuir pelo mês inteiro da data escolhida
                </label>
                <p>
                  Sem repetição automática. Desmarcado concentra o valor no dia
                  escolhido. Este lançamento não movimenta o caixa.
                </p>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="primary">Salvar</button>
          </form>
        </div>
      )}
    </div>
  );
}
