import type { State, Item } from "../model";
export function initial(date: string): State {
  const i = (
    name: string,
    unit: string,
    q: number,
    c: number,
    min: number,
    product = false,
  ) => ({ name, unit, q, c, min, product });
  return {
    change: 150,
    items: [
      i("Farinha de trigo", "kg", 8, 4.8, 12),
      i("Fermento", "kg", 0.3, 32, 0.5),
      i("Sal", "kg", 2, 3, 1),
      i("Leite", "L", 12, 5, 5),
      i("Embalagem", "un", 80, 0.35, 25),
      i("Pão francês", "un", 120, 0.42, 40, true),
      i("Torrada", "pct", 6, 3, 3, true),
      i("Bolo de cenoura", "un", 3, 14, 1, true),
      i("Bolo de chocolate", "un", 2, 18, 1, true),
    ],
    recipes: [
      {
        out: "Pão francês",
        y: 30,
        parts: [
          { id: "Farinha de trigo", q: 1 },
          { id: "Fermento", q: 0.02 },
          { id: "Sal", q: 0.02 },
        ],
      },
    ],
    events: [
      {
        date,
        type: "Compra",
        label: "Moinho Sul · Farinha de trigo",
        value: 96,
        due: date,
        origin: "A prazo",
      },
      {
        date,
        type: "Saída",
        label: "Frete de insumos",
        value: 45,
        origin: "Gaveta",
      },
      {
        date,
        type: "Entrada",
        label: "Reforço de troco",
        value: 20,
        origin: "Gaveta",
      },
      {
        date,
        type: "Descarte",
        label: "Pão francês · 8 un · queimado",
        value: 3.36,
      },
    ],
    closes: {
      [date]: {
        drawer: 965,
        change: 150,
        pix: 720,
        card: 930,
        total: 0,
        combined: false,
      },
    },
    cakes: { [date]: { "Bolo de cenoura": { q: 0.5, price: 48 } } },
  };
}
