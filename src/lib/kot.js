/** Kitchen order helpers: where an order came from, and the KOT summary. Pure functions. */

export const kotStream = (k) => (k.room || k.stayId ? 'Room service' : 'Restaurant (dine-in / counter)');
export const kotWho = (k) => (k.room ? `Room ${k.room}` : k.table || 'Walk-in');

/** Sections of a KOT, in the order they print. Categories not listed here print after them. */
export const KOT_SECTIONS = [
  'Starters', 'Soup', 'Snacks', 'Main Course', 'Rice & Biryani', 'Breads', 'Salad', 'Papad', 'Raita & Curd', 'Desserts', 'Beverages'
];

/** Different spellings of a menu category that mean the same section. */
const ALIASES = {
  starter: 'Starters', starters: 'Starters', soup: 'Soup', soups: 'Soup', snack: 'Snacks', snacks: 'Snacks',
  main: 'Main Course', mains: 'Main Course', 'main course': 'Main Course', rice: 'Rice & Biryani', biryani: 'Rice & Biryani',
  'rice & biryani': 'Rice & Biryani', bread: 'Breads', breads: 'Breads', roti: 'Breads', 'indian bread': 'Breads', 'indian breads': 'Breads',
  salad: 'Salad', salads: 'Salad', papad: 'Papad', raita: 'Raita & Curd', 'raita & curd': 'Raita & Curd',
  dessert: 'Desserts', desserts: 'Desserts', sweets: 'Desserts', beverage: 'Beverages', beverages: 'Beverages', drinks: 'Beverages'
};

/** Categories too broad to say what a dish is, so the item name is checked as well. */
const BROAD = ['', 'main', 'mains', 'main course', 'snack', 'snacks', 'food', 'other', 'others'];
const BY_NAME = [
  [/\bpapad(um)?\b/i, 'Papad'],
  [/\bsalad\b/i, 'Salad'],
  [/\b(raita|curd|dahi)$/i, 'Raita & Curd'],
  [/\b(roti|naan|nan|paratha|parantha|kulcha|chapati|chapatti|phulka|poori|puri|bhatura)s?$/i, 'Breads']
];

export function sectionOf(name, category) {
  const key = String(category || '').trim().toLowerCase();
  if (BROAD.includes(key)) {
    const hit = BY_NAME.find(([re]) => re.test(String(name).trim()));
    if (hit) return hit[1];
  }
  return ALIASES[key] || String(category || '').trim() || 'Main Course';
}

/** Splits order lines into sections, using each item's category on the menu. */
export function groupItems(items, menu = []) {
  const byId = new Map(menu.filter((m) => m.id != null).map((m) => [String(m.id), m]));
  const byName = new Map(menu.map((m) => [String(m.n).trim().toLowerCase(), m]));
  const groups = new Map();
  items.forEach((i) => {
    const found = byId.get(String(i.id)) || byName.get(String(i.n).trim().toLowerCase());
    const name = sectionOf(i.n, found?.c ?? i.c);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(i);
  });
  const rank = (n) => (KOT_SECTIONS.includes(n) ? KOT_SECTIONS.indexOf(n) : KOT_SECTIONS.length);
  return [...groups]
    .map(([name, list]) => ({ name, items: list, qty: list.reduce((t, i) => t + i.q, 0) }))
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
}

const KOT_STATUSES = ['Preparing', 'Ready', 'Served', 'Cancelled'];

/** KOTs for the business date; ones the server sent without a business date are kept. */
export const kotsOfDay = (kots, date) => kots.filter((k) => !k.date || k.date === date);

/** Cancelled orders are listed but never counted in quantities or value. */
export function summarizeKots(kots, menu = []) {
  const live = kots.filter((k) => k.status !== 'Cancelled');
  const streams = new Map();
  const items = new Map();

  live.forEach((k) => {
    const name = kotStream(k);
    const s = streams.get(name) || { name, count: 0, value: 0 };
    streams.set(name, { name, count: s.count + 1, value: s.value + k.amount });
    k.items.forEach((i) => {
      const it = items.get(i.n) || { n: i.n, q: 0, amount: 0 };
      items.set(i.n, { n: i.n, c: i.c, q: it.q + i.q, amount: it.amount + i.q * i.p });
    });
  });

  const statuses = [...new Set([...KOT_STATUSES, ...kots.map((k) => k.status)])]
    .map((name) => ({ name, count: kots.filter((k) => k.status === name).length }));

  return {
    count: live.length,
    cancelled: kots.length - live.length,
    value: live.reduce((t, k) => t + k.amount, 0),
    qty: [...items.values()].reduce((t, i) => t + i.q, 0),
    streams: [...streams.values()],
    statuses,
    itemGroups: groupItems([...items.values()].sort((a, b) => b.q - a.q || a.n.localeCompare(b.n)), menu),
    orders: kots.map((k) => ({
      id: k.id, who: kotWho(k), ref: k.no ? `KOT ${k.no}` : '', stream: kotStream(k), status: k.status,
      time: k.time, waiter: k.waiter, groups: groupItems(k.items, menu), amount: k.amount
    }))
  };
}
