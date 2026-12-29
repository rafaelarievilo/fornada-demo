import React, { useState, useRef } from "react";
import {
  cash,
  payments,
  ways,
  type Payment,
  pendingDay,
  round,
  check,
  sell,
  start,
  total,
  type State,
  type Sale,
  type Line,
  type Close,
} from "./model";
import { ShoppingBasket, Plus, Trash2 } from "lucide-react";
const br = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const methods = [...ways, "Cartão"];
function plan(amount: number, n: number) {
  if (!Number.isInteger(n) || n < 1 || n > 12 || Math.round(amount * 100) < n)
    return "Confira o valor das parcelas";
  return n + "x de " + br(Math.round(Math.round(amount * 100) / n) / 100);
}
function counts(c: ReturnType<typeof cash>, z?: Close) {
  const old = z && z.debit === undefined;
  const legacy = !!c.legacy || z?.legacy !== undefined;
  const names = old
    ? ["Gaveta", "Pix", "Cartão"]
    : [
        "Gaveta",
        "Pix",
        "Débito",
        "Crédito",
        ...(legacy ? ["Cartão antigo"] : []),
      ];
  const expected = old
    ? [c.expected, c.pix, c.card]
    : [c.expected, c.pix, c.debit, c.credit, ...(legacy ? [c.legacy] : [])];
  const values = z
    ? (old
        ? [z.drawer, z.pix, z.card]
        : [z.drawer, z.pix, z.debit, z.credit, ...(legacy ? [z.legacy] : [])]
      ).map(String)
    : names.map(() => "");
  return { names, expected, values };
}

type Props = { s: State; date: string };
type Save = Props & { save: (s: State) => Promise<void> };
function History({ s, date }: Props) {
  const [filter, F] = useState("Todas");
  const rows = cash(s, date).tickets.filter(
    (t) => filter === "Todas" || payments(t).some((p) => p.method === filter),
  );
  return (
    <section>
      <h2>Vendas do dia · {date.split("-").reverse().join("/")}</h2>
      <label>
        Filtrar por pagamento
        <select value={filter} onChange={(e) => F(e.target.value)}>
          {["Todas", ...methods].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <b>
        {rows.length} venda(s) ·{" "}
        {br(
          rows.reduce(
            (a, t) =>
              a +
              (filter === "Todas"
                ? t.total
                : payments(t).find((p) => p.method === filter)!.amount),
            0,
          ),
        )}
      </b>
      {rows.map((t) => (
        <div key={t.id} className="row">
          <div>
            {t.time} · {t.method}
            {payments(t).map((p) => (
              <small key={p.method}>
                {p.method === "Cartão" ? "Cartão antigo" : p.method} ·{" "}
                {br(p.amount)}{" "}
                {p.method === "Crédito" &&
                  " · " + plan(p.amount, p.installments ?? 1)}
              </small>
            ))}
            {t.lines.map((l, i) => (
              <small key={i}>
                {l.name} · {l.q} × {br(l.price)} = {br(round(l.price * l.q))}
              </small>
            ))}
            {payments(t).some((p) => p.method === "Dinheiro") && (
              <small>
                Recebido {br(t.received)} · Troco {br(t.change)}
              </small>
            )}
          </div>
          <b>{br(t.total)}</b>
        </div>
      ))}
    </section>
  );
}
export function Compare({ s, date, inputs }: Props & { inputs?: string[] }) {
  const c = cash(s, date),
    z = s.closes[date];
  const values = inputs ?? counts(c, z).values;
  return (
    <section className="compare">
      <h2>Conferência por forma</h2>
      <small>
        Gaveta = {br(c.opening)} de abertura + {br(c.money)} em vendas +{" "}
        {br(c.extra)} em suprimentos − {br(c.drawerOut)} em outras saídas −{" "}
        {br(c.drops)} em sangrias.
      </small>
      {counts(c, z).expected.map((x, i) => {
        const raw = values[i],
          d = round(Number(raw) - x);
        return (
          <div className="row" key={i}>
            <div>
              <b>{counts(c, z).names[i]}</b>
              <small>
                Esperado {br(x)}
                <br />
                Informado {raw === "" ? "—" : br(+raw)}
              </small>
            </div>
            <div
              className={
                raw === "" ? "" : d < 0 ? "missing" : d > 0 ? "over" : "ok"
              }
            >
              {raw === ""
                ? "Pendente"
                : d < 0
                  ? "Falta −" + br(-d)
                  : d > 0
                    ? "Sobra +" + br(d)
                    : "Confere · " + br(0)}
            </div>
          </div>
        );
      })}
      {!inputs && z && (
        <>
          <p>Observação · {z.note || "Sem observações"}</p>
          <small>
            Troco reservado {br(z.change)} · Restante a retirar {br(c.withdraw)}
          </small>
        </>
      )}
      {!inputs &&
        s.reviews
          ?.filter((r) => r.date === date)
          .map((r, i) => (
            <details key={i}>
              <summary>Conferência salva · {r.at}</summary>
              {r.drops !== undefined && (
                <p>
                  Sangria realizada {br(r.drops)} · Contagem + sangria{" "}
                  {br(round(r.actual[0] + r.drops))}
                </p>
              )}
              {(r.actual.length === 3
                ? ["Gaveta", "Pix", "Cartão"]
                : ["Gaveta", "Pix", "Débito", "Crédito", "Cartão antigo"].slice(
                    0,
                    r.actual.length,
                  )
              ).map((m, j) => (
                <p key={m}>
                  {j ? m : "Gaveta"} · Esperado {br(r.expected[j])} · Informado{" "}
                  {br(r.actual[j])} · Diferença{" "}
                  {br(round(r.actual[j] - r.expected[j]))}
                </p>
              ))}
              {r.note}
            </details>
          ))}
    </section>
  );
}
export function Closing({
  s,
  date,
  save,
  close,
}: Save & { close: () => void }) {
  const c = cash(s, date),
    z = s.closes[date];
  const [v, V] = useState(counts(c, z).values),
    [reserve, setReserve] = useState(String(z?.change ?? c.opening)),
    [error, E] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget),
        change = Number(f.get("change")),
        note = String(f.get("note")).trim();
      check(
        v.every((x) => x !== "" && Number.isFinite(+x) && +x >= 0),
        "Informe todos os valores, inclusive zeros.",
      );
      const [drawer, pix, debit, credit, legacy] = v.map(Number);
      const card = round(debit + (credit ?? 0) + (legacy ?? 0));
      check(drawer >= change, "A reserva não pode superar o dinheiro contado.");
      const a = structuredClone(s);
      a.closes[date] = {
        drawer,
        pix,
        card,
        ...(v.length > 3 ? { debit, credit, legacy } : {}),
        change,
        total: 0,
        combined: false,
        note,
      };
      (a.reviews ??= []).unshift({
        date,
        at: new Date().toLocaleString("pt-BR"),
        drops: c.drops,
        expected: counts(c, z).expected,
        actual: v.map(Number),
        note,
      });
      await save(a);
      close();
    } catch (e) {
      E((e as Error).message);
    }
  }
  return (
    <div className="overlay">
      <form onSubmit={submit}>
        <div className="top">
          <h2>Fechar caixa · PDV</h2>
          <button type="button" onClick={close}>
            Voltar
          </button>
        </div>
        <small>
          {date.split("-").reverse().join("/")} · Informe zero quando não houver
          recebimento.
        </small>
        <div className="drawerBox">
          <div className="row">
            <div>Total antes das sangrias</div>
            <div>{br(c.beforeDrops)}</div>
          </div>
          <div className="row">
            <div>Sangria realizada</div>
            <div>− {br(c.drops)}</div>
          </div>
          <div className="row">
            <div>Gaveta esperada</div>
            <div>{br(c.expected)}</div>
          </div>
        </div>
        <small>
          Conte somente o dinheiro que ficou na gaveta. As sangrias já foram
          descontadas.
        </small>
        {[
          "Dinheiro contado na gaveta",
          "Pix do extrato",
          ...counts(c, z)
            .names.slice(2)
            .map((m) => m + " da maquininha"),
        ].map((l, i) => (
          <label key={l}>
            {l} (R$)
            <input
              name={
                [
                  "drawer",
                  "pix",
                  v.length === 3 ? "card" : "debit",
                  "credit",
                  "legacy",
                ][i]
              }
              type="number"
              required
              min="0"
              step=".01"
              value={v[i]}
              onChange={(e) =>
                V(v.map((x, j) => (j === i ? e.target.value : x)))
              }
            />
          </label>
        ))}
        {v[0] !== "" && (
          <p>
            Contagem + sangrias = {br(+v[0])} + {br(c.drops)} ={" "}
            <b>{br(round(+v[0] + c.drops))}</b>
          </p>
        )}
        <Compare s={s} date={date} inputs={v} />
        <label>
          Troco a deixar (R$)
          <input
            name="change"
            type="number"
            required
            min="0"
            step=".01"
            value={reserve}
            onChange={(e) => setReserve(e.target.value)}
          />
        </label>
        {v[0] !== "" && reserve !== "" && (
          <p>
            {+v[0] >= +reserve
              ? "Restante a retirar após a contagem · " +
                br(round(+v[0] - +reserve))
              : "O troco reservado supera a contagem."}
          </p>
        )}
        <label>
          Observação ou motivo da divergência
          <input name="note" defaultValue={z?.note} />
        </label>
        <details>
          <summary>Consultar vendas por forma</summary>
          <History s={s} date={date} />
        </details>
        <p>
          Fechar bloqueia novas vendas nesta data. Diferenças não geram estorno
          nem alteram estoque.
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="primary">Salvar conferência</button>
      </form>
    </div>
  );
}
export function PDV({
  active,
  s,
  date,
  save,
  open,
}: Save & { active: boolean; open: (i: number, t?: string) => void }) {
  const c = cash(s, date),
    z = s.closes[date],
    products = s.items.filter((x) => x.product);
  const [cart, C] = useState<(Line & { stockUnit: string })[]>([]),
    [chosen, N] = useState(""),
    [q, Q] = useState(""),
    [price, P] = useState(""),
    [method, M] = useState<Sale["method"]>("Dinheiro"),
    [split, S] = useState(["", "", "", ""]),
    [n, I] = useState(1),
    [cashInput, setCashInput] = useState(""),
    [needsChange, setNeedsChange] = useState(false),
    [msg, A] = useState(""),
    [error, E] = useState(""),
    busy = useRef(false),
    [openingDraft, O] = useState<string | null>(null);
  function R(value: string) {
    setCashInput(value);
    if (value === "") setNeedsChange(false);
  }
  if (!active) return null;
  const opening = openingDraft ?? String(c.opening);
  const name = chosen || products[0]?.name || "";
  const sum = total(cart),
    parts: Payment[] = ways
      .map((m, i) => ({
        method: m,
        amount: method === "Misto" ? +split[i] : method === m ? sum : 0,
        ...(m === "Crédito" ? { installments: n } : {}),
      }))
      .filter((p) => p.amount > 0),
    money = parts.find((p) => p.method === "Dinheiro")?.amount ?? 0,
    credit = parts.find((p) => p.method === "Crédito")?.amount ?? 0,
    rest = round(sum - parts.reduce((a, p) => a + p.amount, 0)),
    received = method === "Misto" && !needsChange ? String(money) : cashInput,
    diff = round(+received - money);
  async function run(fn: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    E("");
    A("");
    try {
      await fn();
    } catch (e) {
      E((e as Error).message);
    } finally {
      busy.current = false;
    }
  }
  function add() {
    E("");
    A("");
    try {
      const x = products.find((x) => x.name === name);
      check(
        x &&
          +q > 0 &&
          +price > 0 &&
          round(+price) === +price &&
          round(+price * +q) > 0,
        "Informe quantidade e preço válidos.",
      );
      check(
        cart.filter((l) => l.name === name).reduce((a, l) => a + l.q, +q) <=
          x!.q + 1e-9,
        "Estoque insuficiente de " + name,
      );
      C([...cart, { name, q: +q, price: +price, stockUnit: x!.unit }]);
      Q("");
      P("");
      R("");
    } catch (e) {
      E((e as Error).message);
    }
  }
  const pending = pendingDay(s, date);
  if (!c.pdv && pending) {
    const display = pending.split("-").reverse().join("/");
    return (
      <section className="pos">
        <h2>Caixa de {display} ainda aberto</h2>
        <p>
          Para abrir o caixa de {date.split("-").reverse().join("/")}, conclua
          primeiro o fechamento de {display} nesta filial.
        </p>
        <div className="drawerBox">
          <div className="row">
            <div>Sangria realizada</div>
            <div>{br(cash(s, pending).drops)}</div>
          </div>
          <div className="row">
            <div>Gaveta esperada em {display}</div>
            <div>{br(cash(s, pending).expected)}</div>
          </div>
        </div>
        <button className="primary" onClick={() => open(1, pending)}>
          Fechar caixa de {display}
        </button>
        <small>
          Ao salvar, você volta à data escolhida. A abertura do novo caixa exige
          sua confirmação.
        </small>
      </section>
    );
  }
  if (!c.pdv)
    return (
      <section className="pos">
        <h2>Caixa fechado</h2>
        <p>
          Confira a data e conte o troco antes da primeira venda. Registre todos
          os recebimentos do dia pelo PDV.
        </p>
        {z && (
          <p className="missing">
            Já existe um fechamento manual nesta data. Abrir o PDV arquiva a
            estimativa e inicia as vendas em zero. As entradas e saídas
            permanecem. Escolha outra data se quiser manter o dia manual.
          </p>
        )}
        <label>
          Troco inicial (R$)
          <input
            name="opening"
            type="number"
            step=".01"
            min="0"
            value={opening}
            onChange={(e) => O(e.target.value)}
          />
        </label>
        <button
          className="primary"
          onClick={() =>
            run(async () => {
              check(opening !== "" && round(+opening) === +opening);
              if (
                z &&
                !confirm(
                  "Arquivar o fechamento manual e usar apenas vendas do PDV nesta data?",
                )
              )
                return;
              await save(start(s, date, +opening));
            })
          }
        >
          Abrir caixa
        </button>
        {error && <p role="alert">{error}</p>}
      </section>
    );
  return (
    <>
      <div className="top">
        <b>
          {z ? "Caixa fechado" : "Caixa aberto"} · {br(c.sales)}
        </b>
        <button onClick={() => open(1)}>
          {z ? "Revisar fechamento" : "Fechar caixa"}
        </button>
      </div>
      <div className="grid three">
        {[
          c.money,
          c.pix,
          c.debit,
          c.credit,
          ...(c.legacy ? [c.legacy] : []),
        ].map((v, i) => (
          <section key={i}>
            <span>{i === 4 ? "Cartão antigo" : methods[i]}</span>
            <h3>{br(v)}</h3>
          </section>
        ))}
      </div>
      <section className="drawerBox">
        <div className="row">
          <div>Gaveta esperada</div>
          <div>{br(c.expected)}</div>
        </div>
        <div className="row">
          <div>Sangria realizada</div>
          <div>{br(c.drops)}</div>
        </div>
        {!z && (
          <button onClick={() => open(0, "Sangria")}>Registrar sangria</button>
        )}
      </section>
      {!z && !products.length && (
        <section>
          <h2>Nenhum produto cadastrado</h2>
          <p>
            Em Estoque, escolha Novo item e selecione Produto. Informe o saldo
            disponível antes de vender.
          </p>
          <button className="primary" onClick={() => open(3)}>
            Novo item
          </button>
        </section>
      )}
      {!z && products.length > 0 && (
        <div className="grid pos">
          <section>
            <h2>Adicionar produto</h2>
            <label>
              Produto acabado
              <select
                name="product"
                value={name || products[0]?.name}
                onChange={(e) => {
                  N(e.target.value);
                  P("");
                }}
              >
                {!products.some((x) => x.name === name) && (
                  <option value={name} disabled>
                    {name} · indisponível
                  </option>
                )}
                {products.map((x) => (
                  <option value={x.name} key={x.name}>
                    {x.name} · {Number(x.q.toFixed(5))} {x.unit}
                  </option>
                ))}
              </select>
            </label>
            <div className="pair">
              <label>
                Quantidade
                <input
                  name="qty"
                  type="number"
                  min="0"
                  step="any"
                  value={q}
                  onChange={(e) => {
                    N(name);
                    Q(e.target.value);
                  }}
                />
              </label>
              <label>
                Preço unit. (R$)
                <input
                  name="price"
                  type="number"
                  step=".01"
                  min="0"
                  value={price}
                  onChange={(e) => {
                    N(name);
                    P(e.target.value);
                  }}
                />
              </label>
            </div>
            <button className="primary" onClick={add}>
              <Plus />
              Adicionar ao carrinho
            </button>
            <button onClick={() => open(0)}>Saída ou suprimento</button>
          </section>
          <section>
            <h2>
              <ShoppingBasket /> Carrinho
            </h2>
            {!cart.length && <p>Adicione um produto para começar.</p>}
            {cart.map((l, i) => (
              <div className="row" key={i}>
                <div>
                  {l.name}
                  <small>
                    {l.q} × {br(l.price)}
                  </small>
                </div>
                <button
                  aria-label={"Remover " + l.name}
                  onClick={() => {
                    C(cart.filter((_, j) => j !== i));
                    R("");
                  }}
                >
                  {br(round(l.price * l.q))}
                  <Trash2 />
                </button>
              </div>
            ))}
            <h3>Total {br(sum)}</h3>
            <label>
              Pagamento manual
              <select
                name="method"
                value={method}
                onChange={(e) => {
                  M(e.target.value as Sale["method"]);
                  S(["", "", "", ""]);
                  I(1);
                  R("");
                }}
              >
                {[...ways, "Misto"].map((m) => (
                  <option value={m} key={m}>
                    {m === "Misto" ? "Dividir pagamento" : m}
                  </option>
                ))}
              </select>
            </label>
            {method === "Misto" && (
              <div className="drawerBox">
                <b>Dividir pagamento</b>
                <small>
                  Preencha duas ou mais formas. Em dinheiro, informe a parte da
                  compra antes do troco.
                </small>
                {ways.map((m, i) => (
                  <label key={m}>
                    {m} (R$)
                    <input
                      type="number"
                      min="0"
                      step=".01"
                      placeholder="0,00"
                      name={"part" + i}
                      value={split[i]}
                      onChange={(e) => {
                        S(split.map((x, j) => (j === i ? e.target.value : x)));
                        if (!i) R("");
                      }}
                    />
                  </label>
                ))}
                <b className={rest ? "missing" : "ok"}>
                  {rest > 0
                    ? "Faltam " + br(rest)
                    : rest < 0
                      ? "Excede " + br(-rest)
                      : parts.length < 2
                        ? "Use pelo menos duas formas"
                        : "Total distribuído"}
                </b>
              </div>
            )}
            {credit > 0 && (
              <label>
                Parcelas no crédito
                <select
                  name="installments"
                  value={n}
                  onChange={(e) => I(+e.target.value)}
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option
                      key={i}
                      value={i + 1}
                      disabled={i + 1 > Math.round(credit * 100)}
                    >
                      {plan(credit, i + 1)}
                    </option>
                  ))}
                </select>
                <small>
                  Sem juros · valores aproximados. O ajuste de centavos mantém o
                  total de {br(credit)}.
                </small>
              </label>
            )}
            {method === "Misto" && money > 0 && (
              <button
                type="button"
                aria-pressed={needsChange}
                onClick={() => {
                  setCashInput("");
                  setNeedsChange(!needsChange);
                }}
              >
                {needsChange ? "Usar valor exato" : "Calcular troco"} ·{" "}
                {br(money)} em dinheiro
              </button>
            )}
            {((money > 0 && needsChange) || method === "Dinheiro") && (
              <>
                <label>
                  Dinheiro recebido (R$)
                  <input
                    name="received"
                    type="number"
                    min="0"
                    step=".01"
                    value={received}
                    onChange={(e) => setCashInput(e.target.value)}
                  />
                </label>
                <b>
                  {received === ""
                    ? "Troco —"
                    : diff < 0
                      ? "Faltam " + br(-diff)
                      : "Troco " + br(diff)}
                </b>
              </>
            )}
            <small>
              Confirme somente após receber. Nenhuma cobrança será enviada.
            </small>
            <button
              className="primary"
              disabled={
                !cart.length ||
                rest !== 0 ||
                (method === "Misto" &&
                  (parts.length < 2 ||
                    split.some((x) => +x < 0 || round(+x) !== +x))) ||
                (money > 0 && (!received || diff < 0)) ||
                (credit > 0 && Math.round(credit * 100) < n)
              }
              onClick={() =>
                run(async () => {
                  check(!money || round(+received) === +received);
                  check(
                    cart.every((l) =>
                      products.some(
                        (x) => x.name === l.name && x.unit === l.stockUnit,
                      ),
                    ),
                    "Produto ou unidade alterada. Remova o item e confira o cadastro antes de vender.",
                  );
                  const a = sell(
                    s,
                    date,
                    crypto.randomUUID(),
                    cart.map(({ stockUnit, ...line }) => line),
                    parts,
                    +received,
                  );
                  await save(a);
                  C([]);
                  Q("");
                  P("");
                  R("");
                  M("Dinheiro");
                  I(1);
                  S(["", "", "", ""]);
                  A(
                    "Venda registrada · " +
                      br(sum) +
                      (money > 0 ? " · Troco " + br(diff) : " · " + method),
                  );
                })
              }
            >
              Confirmar venda
            </button>
            {msg && <p role="status">{msg}</p>}
            {error && <p role="alert">{error}</p>}
          </section>
        </div>
      )}
      {z && <Compare s={s} date={date} />}
      <History s={s} date={date} />
      {s.archived?.[date] && (
        <details>
          <summary>Fechamento manual arquivado</summary>
          {[s.archived[date]].map((x) => (
            <p key={date}>
              Gaveta {br(x.drawer)} · Reserva {br(x.change)} ·{" "}
              {x.combined
                ? "Digital " + br(x.total)
                : "Pix " + br(x.pix) + " · Cartão " + br(x.card)}
            </p>
          ))}
        </details>
      )}
    </>
  );
}
