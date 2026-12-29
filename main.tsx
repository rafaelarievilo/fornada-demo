import { describeWaste } from "./waste";
import { StockEditor } from "./StockEditor";
type Remote = {
  admin?: () => void;
  id: string;
  switchBranch: () => void;
  label: string;
  edit: boolean;
  data: State;
  save: (next: State) => Promise<void>;
  exit: () => void;
};

import { Finance, Overview } from "./FinanceView";
import { ChartNoAxesCombined } from "lucide-react";
import { PDV, Compare, Closing } from "./pdv";
import { Monitor } from "lucide-react";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Wallet,
  ShoppingCart,
  Boxes,
  ChefHat,
  CakeSlice,
  Recycle,
  ReceiptText,
  Plus,
  ArrowRight,
  ChevronRight,
  Store,
  CalendarDays,
  TrendingUp,
  ArrowUpRight,
  Trash2,
  CircleDollarSign,
  X,
  BookOpen,
  Check,
  Menu,
} from "lucide-react";
import {
  initial,
  stockStatus,
  day,
  item,
  add,
  make,
  take,
  check,
  cash,
  isDrop,
  registerDrop,
  convert,
  round,
  type State,
  type Recipe,
} from "./model";
import "./style.css";
const pages = [
  "Visão geral",
  "Caixa",
  "Compras",
  "Estoque",
  "Produção",
  "Bolos",
  "Perdas e reuso",
  "Contas",
  "PDV",
  "Financeiro",
];
const icons = [
  LayoutDashboard,
  Wallet,
  ShoppingCart,
  Boxes,
  ChefHat,
  CakeSlice,
  Recycle,
  ReceiptText,
  Monitor,
  ChartNoAxesCombined,
];
const actions = [
  "Movimentação",
  "Fechamento",
  "Compra",
  "Novo item",
  "Produzir",
  "Sobra de bolo",
  "Descarte",
  "Pagamento",
  "Ficha técnica",
  "Reaproveitar",
  "Inventário",
  "Editar item",
];
const br = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
  num = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 5 }),
  fmt = (d: string) => d.split("-").reverse().join("/");
const key = "fornada-demo-v1",
  today = day(),
  origins = ["Gaveta", "Banco", "Outro caixa"];
function Ingredient({
  items,
  j,
  part,
}: {
  items: State["items"];
  j: number;
  part?: Recipe["parts"][number];
}) {
  const [name, setName] = useState(part?.id ?? items[0]?.name ?? "");
  const unit = items.find((x) => x.name === name)?.unit;
  return (
    <fieldset>
      <label>
        Ingrediente
        <select
          name={"part" + j}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        >
          {items.map((x) => (
            <option key={x.name} value={x.name}>
              {x.name} · {x.unit}
            </option>
          ))}
        </select>
      </label>
      <div className="pair">
        <label>
          Quantidade
          <input
            required
            type="number"
            min="0.000001"
            step="any"
            name={"qty" + j}
            defaultValue={part?.q}
          />
        </label>
        <label>
          Medida
          <select key={name} name={"unit" + j} defaultValue="base">
            <option value="base">Base ({unit})</option>
            {unit === "kg" && <option value="g">g</option>}
            {unit === "L" && <option value="mL">mL</option>}
          </select>
        </label>
      </div>
      <small>Unidade no estoque · {unit}</small>
    </fieldset>
  );
}
function StockPanel({
  title,
  count,
  children,
  fold = true,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
  fold?: boolean;
}) {
  const [expanded, toggle] = useState(true);
  const heading = (
    <>
      {title} <em>{count}</em>
    </>
  );
  if (!fold)
    return (
      <section>
        <h2>{heading}</h2>
        {children}
      </section>
    );
  return (
    <section className="stockPanel">
      <h2>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => toggle(!expanded)}
        >
          {heading}
          <ChevronRight />
        </button>
      </h2>
      <div hidden={!expanded}>{children}</div>
    </section>
  );
}
function App({ remote }: { remote?: Remote }) {
  const [stockFilter, filterStock] = useState("Todos");
  const [s, set] = useState<State>(() => {
      if (remote) return remote.data;
      const saved = localStorage.getItem(key);
      if (saved !== null) return JSON.parse(saved);
      const blank = initial();
      localStorage.setItem(key, JSON.stringify(blank));
      return blank;
    }),
    [date, D] = useState(today),
    [page, P] = useState(0),
    [modal, M] = useState(-1),
    [target, T] = useState(""),
    [mode, B] = useState(""),
    [count, N] = useState(1),
    [error, E] = useState(""),
    [menu, U] = useState(false);
  const c = cash(s, date),
    z = s.closes[date],
    visibleStock =
      page !== 3 || stockFilter === "Todos"
        ? s.items
        : s.items.filter((x) => x.product === (stockFilter === "Produtos")),
    low = visibleStock.filter((x) => stockStatus(x) === "Repor"),
    limit = s.items.filter((x) => stockStatus(x) === "No limite"),
    events = s.events.filter((e) => e.date === date),
    bills = s.events
      .filter((e) => e.due && !e.paid)
      .sort((a, b) => a.due!.localeCompare(b.due!)),
    cakes = Object.entries(s.cakes[date] || {}),
    names = s.items.map((x) => x.name),
    products = s.items.filter((x) => x.product).map((x) => x.name),
    selected = s.items.find((x) => x.name === target),
    recipe = s.recipes.find((r) => r.out === target);
  async function save(a: State) {
    if (remote) {
      await remote.save(a);
      set(a);
      return;
    }
    await navigator.locks.request(key, () => {
      const raw = localStorage.getItem(key);
      check(
        raw === JSON.stringify(s) || (!raw && !s.revision),
        "Dados alterados. Recarregue a página.",
      );
      a.revision = crypto.randomUUID();
      localStorage.setItem(key, JSON.stringify(a));
      set(a);
    });
  }
  function go(i: number) {
    P(i);
    U(false);
  }
  function open(i: number, t = "") {
    T(i === 6 ? (names[0] ?? "") : i === 5 && !t ? (products[0] ?? "") : t);
    M(i);
    N(i === 8 ? s.recipes.find((r) => r.out === t)?.parts.length || 1 : 1);
    E("");
    B(
      i === 1 && z?.combined
        ? "Consolidado"
        : i === 2
          ? "À vista"
          : i === 0
            ? t === "Sangria"
              ? "Sangria"
              : "Saída"
            : "Separados",
    );
  }
  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    try {
      check(
        !!remote ||
          !localStorage.getItem(key) ||
          localStorage.getItem(key) === JSON.stringify(s),
        "Dados alterados em outra aba. Recarregue a página.",
      );
      const a = structuredClone(s),
        f = new FormData(ev.currentTarget),
        str = (k: string) => String(f.get(k) ?? "").trim(),
        v = (k: string) => Number(str(k)),
        id = str("id"),
        q = v("q"),
        value = round(v("value")),
        label = str("label"),
        origin = str("origin");
      const log = (
        type: string,
        label: string,
        value: number,
        origin?: string,
        due?: string,
      ) => a.events.unshift({ date, type, label, value, origin, due });
      switch (modal) {
        case 0:
          if (mode === "Sangria") {
            registerDrop(a, date, value, str("destination"), label);
            break;
          }
          check(
            mode !== "Saída" || !/^sangria\b/i.test(label),
            "Para retirar dinheiro da gaveta, selecione Sangria no campo Tipo.",
          );
          check(label && value);
          log(mode, label, value, origin);
          break;
        case 1:
          check(
            v("drawer") >= v("change"),
            "Gaveta menor que o troco reservado. Confira ou registre um reforço.",
          );
          if (!c.pdv && !Object.keys(a.closes).some((k) => k < date))
            a.change = v("opening");
          a.closes[date] = {
            drawer: v("drawer"),
            change: v("change"),
            pix: v("pix"),
            card: v("card"),
            total: v("total"),
            combined: mode === "Consolidado",
          };
          check(
            cash(a, date).money >= 0,
            "Dinheiro estimado negativo. Confira os lançamentos.",
          );
          break;
        case 2: {
          check(label && value);
          let x = item(a, id);
          let units = convert(x, q, str("unit"));
          add(x, units, value);
          log(
            "Compra",
            label + " · " + id + " · " + num(units) + " " + x.unit,
            value,
            mode === "À vista" ? origin : "A prazo",
            str("due") || undefined,
          );
          break;
        }
        case 3:
          check(
            label &&
              !names.some((n) => n.toLowerCase() === label.toLowerCase()),
            "Informe um nome novo.",
          );
          a.items.push({
            name: label,
            unit: str("unit"),
            q,
            c: v("cost"),
            min: v("min"),
            product: str("kind") === "Produto",
          });
          break;
        case 4:
          make(
            a,
            date,
            s.recipes.find((r) => r.out === id)!,
            q,
          );
          break;
        case 5:
          if (!a.cakes[date]) a.cakes[date] = {};
          if (q) a.cakes[date][id] = { q, price: value };
          else delete a.cakes[date][id];
          break;
        case 6: {
          check(label);
          let x = item(a, id);
          log(
            "Descarte",
            id + " · " + q + " " + x.unit + " · " + label,
            take(x, q),
          );
          if (x.incomplete) a.events[0].incomplete = true;
          a.events[0].waste = describeWaste(
            a,
            a.events[0],
            0,
            str("reference") ? v("reference") : undefined,
            x.product,
          );
          break;
        }
        case 7: {
          let bill = a.events[+target];
          check(date >= bill.date, "Pagamento anterior à compra.");
          bill.paid = date;
          log("Pagamento", bill.label, bill.value, origin);
          break;
        }
        case 8: {
          let r: Recipe = {
            out: id,
            y: v("yield"),
            parts: Array.from({ length: count }, (_, j) => {
              let name = str("part" + j);
              check(
                name !== id,
                "O produto não pode ser seu próprio ingrediente.",
              );
              return {
                id: name,
                q: convert(item(a, name), v("qty" + j), str("unit" + j)),
              };
            }),
          };
          a.recipes = a.recipes.filter((x) => x.out !== id).concat(r);
          break;
        }
        case 9: {
          const parts = [{ id, q }];
          if (str("pack")) parts.push({ id: str("pack"), q: v("packs") });
          make(
            a,
            date,
            { out: str("out"), parts, y: v("yield") },
            1,
            v("extras"),
            true,
          );
          break;
        }
        case 10: {
          let x = item(a, id);
          check(label);
          log(
            "Inventário",
            id + " · " + x.q + " → " + q + " " + x.unit + " · " + label,
            0,
          );
          x.q = q;
          break;
        }
      }
      await save(a);
      M(-1);
    } catch (err) {
      E((err as Error).message);
    }
  }
  const field = (
    k: string,
    l: string,
    d?: string | number,
    min = 0,
    step = "any",
    type = "number",
  ) => (
    <label>
      {l}
      <input
        name={k}
        type={type}
        required
        defaultValue={d}
        min={type === "date" ? undefined : min}
        step={step}
      />
    </label>
  );
  const money = (l: string, d?: number, k = "value", min = 0) =>
    field(k, l + " (R$)", d, min, "0.01");
  const txt = (l: string) => field("label", l, undefined, 0, "any", "text");
  const sel = (
    k: string,
    l: string,
    opts: string[],
    d?: string,
    change?: (v: string) => void,
  ) => (
    <label>
      {l}
      <select
        name={k}
        required={k !== "pack"}
        defaultValue={d}
        onChange={(e) => change?.(e.target.value)}
      >
        {opts.map((x) => (
          <option key={x} value={x}>
            {x || "Sem embalagem"}
          </option>
        ))}
      </select>
    </label>
  );
  const unit = (k = "unit") => sel(k, "Medida", ["base", "g", "mL"]);
  const pick = (list = names, d = target) => sel("id", "Item", list, d);
  const qty = (d?: number) => field("q", "Quantidade", d, 0.000001);
  const source = sel("origin", "Origem / destino", origins);
  const btn = (i: number, label = actions[i], t = "") => (
    <button className="primary" onClick={() => open(i, t)}>
      <Plus />
      {label}
    </button>
  );
  const row = (l: React.ReactNode, r: React.ReactNode, k?: React.Key) => (
    <div className="row" key={k}>
      <div>{l}</div>
      <div>{r}</div>
    </div>
  );
  const history = (types?: string[], all = false) => {
    let list = (all ? s.events : events).filter(
      (e) => !types || types.includes(e.type),
    );
    return (
      <section>
        <h2>{all ? "Histórico completo" : "Movimentos do dia"}</h2>
        {list.map((e, i) =>
          row(
            <>
              <b>{isDrop(s, e) ? "Sangria" : e.type}</b>{" "}
              {isDrop(s, e) && e.type === "Saída" ? "" : "· " + e.label}
              <small>
                {fmt(e.date)}{" "}
                {isDrop(s, e) && e.type === "Saída"
                  ? e.origin === "Banco"
                    ? "Gaveta → Banco · lançamento anterior"
                    : "Gaveta · lançamento anterior"
                  : e.origin}{" "}
                {e.details} {e.paid && " · Pago em " + fmt(e.paid)}
              </small>
            </>,
            br(e.value),
            i,
          ),
        )}
        {!list.length && <p>Sem lançamentos neste período.</p>}
      </section>
    );
  };
  const restock = (
    <>
      <StockPanel title="Reposição" count={low.length} fold={page === 3}>
        {low.map((x) =>
          row(
            <>
              <b>{x.name}</b>
              <small>
                <b className="missing">Repor</b> · {num(x.q)} {x.unit} · mínimo{" "}
                {num(x.min)} {x.unit}
              </small>
            </>,
            <button onClick={() => open(x.product ? 10 : 2, x.name)}>
              <ChevronRight />
            </button>,
            x.name,
          ),
        )}
        {!low.length && (
          <p>
            {names.length
              ? "Nenhum item abaixo do mínimo."
              : "Nenhum item cadastrado."}
          </p>
        )}
      </StockPanel>
      {page === 0 && limit.length > 0 && (
        <section>
          <h2>No limite</h2>
          {limit.map((x) => row(x.name, num(x.q) + " " + x.unit, x.name))}
        </section>
      )}
    </>
  );
  const accounts = (
    <section>
      <h2>
        Contas em aberto <em>{bills.length}</em>
      </h2>
      {bills.map((e, i) =>
        row(
          <>
            {e.label}
            <small>Vence em {fmt(e.due!)}</small>
          </>,
          <button onClick={() => open(7, String(s.events.indexOf(e)))}>
            {br(e.value)} <ChevronRight />
          </button>,
          i,
        ),
      )}
      {!bills.length && <p>Nenhuma conta em aberto.</p>}
    </section>
  );
  const payments = (
    <section>
      <h2>Vendas por meio de pagamento</h2>
      {!z && !c.pdv ? (
        <p>
          Abra o PDV para registrar vendas ou use o fechamento manual ao fim do
          dia.
        </p>
      ) : (
        <>
          {[
            [c.pdv ? "Dinheiro" : "Dinheiro estimado", c.money],
            ...(c.pdv
              ? [
                  ["Pix", c.pix],
                  ["Débito", c.debit],
                  ["Crédito", c.credit],
                  ...(c.legacy ? [["Cartão antigo", c.legacy]] : []),
                ]
              : z.combined
                ? [["Pix + cartão", z.total]]
                : [
                    ["Pix", z.pix],
                    ["Cartão", z.card],
                  ]),
          ].map(([l, v], i) => (
            <div className="bar" key={l}>
              {row(l, br(+v))}
              <div>
                <i
                  style={{
                    width: Math.max(0, (100 * +v) / (c.sales || 1)) + "%",
                    background: ["#e7a644", "#168371", "#657bb3"][i],
                  }}
                />
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
  return (
    <>
      <aside className={menu ? "show" : ""}>
        <header>
          <img src="/marca.svg" width="36" alt="" />
          Fornada
        </header>
        <div className="shop">
          <Store />
          {remote?.label ?? "Minha padaria"}
          <small>
            {remote
              ? remote.edit
                ? "Online · Edição"
                : "Online · Consulta"
              : "Gestão local"}
          </small>
          {remote && (
            <button className="branchSwitch" onClick={remote.switchBranch}>
              Trocar filial
            </button>
          )}
        </div>
        <small>OPERAÇÃO</small>
        {[0, 8, 1, 2, 3, 4, 5, 6, 7, 9].map((i) => {
          const x = pages[i];
          const Icon = icons[i];
          return (
            <button
              key={x}
              className={page === i ? "on" : ""}
              onClick={() => go(i)}
            >
              <Icon />
              {x}
            </button>
          );
        })}
        <footer>
          {remote ? (
            <>
              {remote.admin && (
                <button onClick={remote.admin}>Administração</button>
              )}
              <button onClick={remote.exit}>Sair da conta</button>
            </>
          ) : (
            <>
              ● Uso local<small>Salvo neste navegador</small>
            </>
          )}
        </footer>
      </aside>
      {menu && <div className="veil" onClick={() => U(false)} />}
      <main>
        <div className="top">
          <button className="hamb" onClick={() => U(true)}>
            <Menu />
          </button>
          <h1>{pages[page]}</h1>
          <input
            aria-label="Data de trabalho"
            type="date"
            value={date}
            onChange={(e) => e.target.value && D(e.target.value)}
          />
        </div>
        {remote && <small className="branchLabel">{remote.label}</small>}
        {((!names.length && [0, 2, 3, 4, 5, 6].includes(page)) ||
          (!products.length && [4, 5].includes(page))) && (
          <section>
            <h2>
              {names.length ? "Cadastre um produto" : "Comece pelo estoque"}
            </h2>
            <p>
              Use Insumo para ingredientes e Produto para itens vendidos no PDV.
              Se ainda não houver estoque, deixe o saldo em zero.
            </p>
            {page !== 3 && btn(3, "Cadastrar item")}
          </section>
        )}
        {page === 4 && products.length > 0 && !s.recipes.length && (
          <p>
            Cadastre os ingredientes e crie a primeira ficha técnica antes de
            produzir.
          </p>
        )}
        <div className="actions">
          {[[0, 1], [0, 1], [2], [3, 10], [4, 8], [5], [6, 9], [], [], []][page]
            .filter((i) =>
              i === 4
                ? s.recipes.length
                : i === 8 || i === 5 || i === 9
                  ? products.length
                  : [2, 10, 6].includes(i)
                    ? names.length
                    : true,
            )
            .map((i) => (
              <React.Fragment key={i}>
                {btn(
                  i,
                  i === 1
                    ? z
                      ? "Revisar fechamento"
                      : c.pdv
                        ? "Fechar caixa"
                        : "Fechamento manual"
                    : actions[i],
                )}
              </React.Fragment>
            ))}
        </div>
        {page === 9 && (
          <Finance key={"finance-" + date} s={s} date={date} save={save} />
        )}
        <PDV
          key={"pdv-" + date}
          active={page === 8}
          s={s}
          date={date}
          save={save}
          open={open}
        />
        {page < 2 && (
          <>
            <div className="hero">
              <div>
                <span>
                  <TrendingUp />{" "}
                  {c.pdv
                    ? z
                      ? "PDV fechado"
                      : "PDV aberto"
                    : z
                      ? "Vendas estimadas"
                      : "Caixa fechado"}
                </span>
                <strong>{br(c.sales)}</strong>
                <button onClick={() => (!z && !c.pdv ? go(8) : open(1))}>
                  {z
                    ? "Ver fechamento"
                    : c.pdv
                      ? "Fechar caixa"
                      : "Ir para o PDV"}{" "}
                  <ArrowRight />
                </button>
              </div>
              <img src="/pao.svg" alt="" />
            </div>
            {page === 0 && <Overview s={s} date={date} go={() => go(9)} />}
            <div className="grid three">
              {[
                ["Saídas pagas", c.exits, ArrowUpRight],
                ["Troco inicial", c.opening, CircleDollarSign],
                ["Perdas a custo", c.loss, Trash2],
              ].map(([l, v, I]: any) => (
                <section key={l}>
                  <span>
                    <I />
                    {l}
                  </span>
                  <h3>{br(v)}</h3>
                </section>
              ))}
            </div>
            {c.money < 0 && (
              <p>Confira o fechamento. Dinheiro estimado negativo.</p>
            )}
            <div className="grid">
              {payments}
              {page === 0 ? (
                restock
              ) : (
                <section>
                  <h2>Conferência da gaveta</h2>
                  {row("Entradas extras", br(c.extra))}
                  {row("Outras saídas da gaveta", br(c.drawerOut))}
                  {row("Sangria realizada", br(c.drops))}
                  {c.pdv && row("Gaveta esperada", br(c.expected))}
                  {z && (
                    <>
                      {row("Dinheiro contado", br(z.drawer))}
                      {row("Restante a retirar", br(c.withdraw))}
                      {row("Próximo troco", br(z.change))}
                    </>
                  )}
                  <p>Saldo de caixa não representa lucro.</p>
                </section>
              )}
            </div>
            {c.pdv && <Compare s={s} date={date} />}{" "}
            {page === 0
              ? accounts
              : history(["Entrada", "Saída", "Sangria", "Compra", "Pagamento"])}
          </>
        )}
        {page === 2 && (
          <>
            <p>
              Compras entram no estoque ao salvar. Confirme a condição com o
              comprador.
            </p>
            {history(["Compra"], true)}
          </>
        )}
        {page === 3 && (
          <>
            <div
              className="stockFilter"
              role="group"
              aria-label="Filtrar estoque por tipo"
            >
              {["Todos", "Produtos", "Insumos"].map((type) => (
                <button
                  key={type}
                  aria-pressed={stockFilter === type}
                  onClick={() => filterStock(type)}
                >
                  {type}
                </button>
              ))}
            </div>
            {restock}
            <StockPanel title="Estoque atual" count={visibleStock.length}>
              <p>
                O PDV baixa produtos vendidos. Confira manualmente as demais
                saídas.
              </p>
              {!visibleStock.length && <p>Nenhum item neste filtro.</p>}
              {visibleStock.map((x) =>
                row(
                  <>
                    {x.name}
                    <small>
                      {x.product ? "Produto" : "Insumo"} · {br(x.c)} / {x.unit}
                      <br />
                      <b
                        className={
                          stockStatus(x) === "Repor"
                            ? "missing"
                            : stockStatus(x) === "No limite"
                              ? "over"
                              : "ok"
                        }
                      >
                        {stockStatus(x)}
                      </b>{" "}
                      · mínimo {num(x.min)} {x.unit}
                    </small>
                  </>,
                  <button onClick={() => open(11, x.name)}>
                    {num(x.q)} {x.unit} · Editar <ChevronRight />
                  </button>,
                  x.name,
                ),
              )}
            </StockPanel>
          </>
        )}
        {page === 4 && (
          <>
            <section>
              <h2>Fichas técnicas</h2>
              {s.recipes.map((r) => {
                let cost = r.parts.reduce(
                  (a, p) => a + p.q * item(s, p.id).c,
                  0,
                );
                return row(
                  <>
                    <button onClick={() => open(8, r.out)}>
                      <BookOpen />
                      {r.out}
                    </button>
                    <small>
                      {r.parts
                        .map(
                          (p) =>
                            num(p.q) + " " + item(s, p.id).unit + " " + p.id,
                        )
                        .join(" + ")}
                    </small>
                  </>,
                  <button onClick={() => open(4, r.out)}>
                    {r.y} {item(s, r.out).unit} · {br(cost)} / lote
                    <br />
                    {br(cost / r.y)} por unidade
                  </button>,
                  r.out,
                );
              })}
            </section>
            {history(["Produção"], true)}
          </>
        )}
        {page === 5 && (
          <section>
            <h2>Sobras por sabor</h2>
            <p>
              Some os inteiros e as frações das fatias restantes. Esta
              estimativa de venda não altera estoque nem caixa.
            </p>
            {cakes.map(([k, x]) =>
              row(
                <button onClick={() => open(5, k)}>
                  {k} · {num(x.q)} bolo(s)
                </button>,
                br(x.q * x.price),
                k,
              ),
            )}
            {row(
              "Venda potencial",
              br(cakes.reduce((a, [, x]) => a + x.price * x.q, 0)),
            )}
          </section>
        )}
        {page === 6 && (
          <>
            <p>
              Descarte baixa o estoque a custo. Reaproveitamento transfere o
              custo ao novo produto.
            </p>
            {history(["Descarte", "Reuso"], true)}
          </>
        )}
        {page === 7 && (
          <>
            {accounts}
            {history(["Pagamento"], true)}
          </>
        )}
        <small>Fornada · Piloto local · {fmt(date)}</small>
      </main>
      {modal === 11 ? (
        <StockEditor
          s={s}
          id={target}
          date={date}
          save={save}
          close={() => M(-1)}
        />
      ) : modal === 1 && (c.pdv || target) ? (
        <Closing
          key={target || date}
          s={s}
          date={target || date}
          save={save}
          close={() => M(-1)}
        />
      ) : (
        modal >= 0 && (
          <div className="overlay">
            <form key={modal + target} onSubmit={submit}>
              <div className="top">
                <h2>{actions[modal]}</h2>
                <button type="button" aria-label="Fechar" onClick={() => M(-1)}>
                  <X />
                </button>
              </div>
              <small>{fmt(date)}</small>
              {modal === 0 && (
                <>
                  {sel(
                    "type",
                    "Tipo",
                    ["Saída", "Entrada", "Sangria"],
                    mode,
                    B,
                  )}
                  {mode === "Sangria" ? (
                    <div key="sangria">
                      <p>
                        Retirada da gaveta. Não reduz vendas nem gera despesa.
                      </p>
                      {row("Sangria já registrada", br(c.drops))}
                      {c.pdv && row("Disponível na gaveta", br(c.expected))}
                      {sel("destination", "Destino do dinheiro", [
                        "Cofre",
                        "Banco",
                        "Outro caixa",
                        "Outro",
                      ])}
                      <label>
                        Observação (opcional)
                        <input name="label" />
                      </label>
                    </div>
                  ) : (
                    <>
                      {txt("Motivo")}
                      {source}
                    </>
                  )}
                  {money("Valor", undefined, "value", 0.01)}
                </>
              )}
              {modal === 1 && (
                <>
                  {c.pdv ? (
                    <p>
                      Informe apenas os valores conferidos. As vendas vêm do
                      PDV. Ao salvar, novas vendas do dia ficam bloqueadas.
                      Gaveta esperada {br(c.expected)} · Pix {br(c.pix)} ·
                      Débito {br(c.debit)} · Crédito {br(c.credit)}{" "}
                      {c.legacy > 0 && " · Cartão antigo " + br(c.legacy)}
                    </p>
                  ) : (
                    <p>
                      Dinheiro = gaveta − troco inicial + sangrias + demais
                      saídas da gaveta − entradas extras.
                    </p>
                  )}
                  {!c.pdv && !Object.keys(s.closes).some((k) => k < date)
                    ? money("Troco inicial", s.change, "opening")
                    : row("Troco inicial", br(c.opening))}
                  {row("Sangria realizada", br(c.drops))}
                  {money(
                    "Dinheiro na gaveta após sangrias",
                    z?.drawer,
                    "drawer",
                  )}
                  {money("Troco a deixar", z?.change ?? c.opening, "change")}
                  {sel(
                    "mode",
                    "Recebimentos digitais",
                    ["Separados", "Consolidado"],
                    mode,
                    B,
                  )}
                  {mode === "Separados" ? (
                    <div className="pair">
                      {money("Pix", z?.pix ?? 0, "pix")}
                      {money("Cartão", z?.card ?? 0, "card")}
                    </div>
                  ) : (
                    money("Pix + cartão", z?.total, "total")
                  )}
                </>
              )}
              {modal === 2 && (
                <>
                  {txt("Fornecedor / comprador")}
                  {pick()}
                  <div className="pair">
                    {qty()}
                    {unit()}
                  </div>
                  <small>
                    Base usa a unidade do estoque (kg, L, un ou pct).
                  </small>
                  {money("Total da compra", undefined, "value", 0.01)}
                  {sel("terms", "Condição", ["À vista", "A prazo"], mode, B)}
                  {mode === "À vista"
                    ? source
                    : field("due", "Vencimento", date, 0, "1", "date")}
                </>
              )}
              {modal === 3 && (
                <>
                  {txt("Nome")}
                  {sel(
                    "kind",
                    "Tipo",
                    ["Insumo", "Produto"],
                    page === 8 ? "Produto" : "Insumo",
                  )}
                  {sel(
                    "unit",
                    "Unidade base",
                    ["kg", "L", "un", "pct"],
                    page === 8 ? "un" : "kg",
                  )}
                  {field("q", "Saldo inicial", 0)}
                </>
              )}
              {modal === 3 && (
                <>
                  {selected?.name}
                  {field("cost", "Custo unitário (R$)", selected?.c ?? 0)}
                  {field("min", "Mínimo", selected?.min ?? 0)}
                </>
              )}
              {modal === 4 && (
                <>
                  {pick(s.recipes.map((r) => r.out))}
                  {field("q", "Lotes completos", undefined, 1, "1")}
                  <p>Os ingredientes serão baixados pelo custo atual.</p>
                </>
              )}
              {modal === 5 && (
                <>
                  {sel("id", "Sabor cadastrado", products, target, T)}
                  {field(
                    "q",
                    "Bolos restantes (ex. 1,25)",
                    s.cakes[date]?.[target]?.q,
                  )}
                  {money(
                    "Venda por bolo equivalente",
                    s.cakes[date]?.[target]?.price,
                  )}
                  <small>Substitui a estimativa do sabor. Zero remove.</small>
                </>
              )}
              {modal === 6 && (
                <>
                  {sel("id", "Item", names, target, T)}
                  {selected?.product && (
                    <label>
                      Preço de venda por {selected.unit} (R$, opcional)
                      <input
                        name="reference"
                        type="number"
                        step=".01"
                        min=".01"
                      />
                      <small>
                        Em branco, usa o preço médio da última data com venda no
                        PDV até o descarte.
                      </small>
                    </label>
                  )}
                  {qty()}
                  {txt("Motivo")}
                </>
              )}
              {modal === 7 && (
                <>
                  {s.events[+target].label} · {br(s.events[+target].value)}
                  {source}
                </>
              )}
              {modal === 8 && (
                <>
                  {pick(products)}
                  {field(
                    "yield",
                    "Rendimento por lote (unidade base)",
                    recipe?.y,
                    0.000001,
                  )}
                  {Array.from({ length: count }, (_, j) => (
                    <Ingredient
                      key={j}
                      items={s.items}
                      j={j}
                      part={recipe?.parts[j]}
                    />
                  ))}
                  <small>
                    Base usa a unidade cadastrada. Salvar substitui a ficha
                    deste produto.
                  </small>
                  <button type="button" onClick={() => N(count + 1)}>
                    + Ingrediente
                  </button>
                  {count > 1 && (
                    <button type="button" onClick={() => N(count - 1)}>
                      Remover último
                    </button>
                  )}
                </>
              )}
              {modal === 9 && (
                <>
                  {pick()}
                  {qty()}
                  {sel("out", "Produto gerado", products)}
                  {field("yield", "Quantidade gerada", undefined, 1, "1")}
                  {sel("pack", "Embalagem", ["", ...names], "")}
                  {field("packs", "Embalagens usadas", 0, 0)}
                  {money("Outros custos do lote", 0, "extras")}
                  <small>
                    Use unidades de estoque. Extras não movimentam o caixa.
                  </small>
                </>
              )}
              {modal === 10 && (
                <>
                  {pick()}
                  {field("q", "Contagem atual em unidade base")}
                  {txt("Motivo do ajuste")}
                </>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="primary">
                <Check />
                Salvar
              </button>
            </form>
          </div>
        )
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  ["localhost", "127.0.0.1"].includes(location.hostname) ? (
    <App />
  ) : (
    <p>Versão local indisponível neste endereço.</p>
  ),
);
