// Diagnostic probes, not golden expectations. Only synthetic states and an in-memory fixture.
import { readFileSync } from 'node:fs';
import { NODES } from '../src/data/nodes';
import { capacity, deserialize, dispatch, effectiveFoundryLines, newGame } from '../src/sim';
import { lineCostNode, lineOpexNode } from '../src/sim/economy/fab';
import { foundryMonthly } from '../src/sim/foundry/actions';
import { planAuto } from '../src/sim/production/auto';

console.table(NODES.map(n => ({
  node: n.id, year: n.year, wafer: n.wafer,
  capex: Math.round(lineCostNode(n)), upkeep30: Math.round(30 * lineOpexNode(n, n.year)),
})));

const s = newGame({ seed: 1000, dynamicMarket: true });
s.day = 6940; // 1990, after both fabless and foundry unlock.
for (const n of NODES) if (n.year <= 1990) s.researched.node[n.id] = true;
const other = structuredClone(s);
const cash = s.company.cash;
dispatch(other, { t: 'sell', n: other.fab.lines });
dispatch(s, { t: 'sellAllFabs' });
console.log('sell / spin-off', other.company.cash - cash, s.company.cash - cash);
s.company.cash = 1;
foundryMonthly(s, 1990);
console.log('cash / quota after unpaid month', s.company.cash, s.foundry?.quotaLines);
dispatch(s, { t: 'orderFoundry', n: 0 });
console.log('zero quota: available wafers / effective lines', capacity(s), effectiveFoundryLines(s));

const base = deserialize(readFileSync(new URL('./fixtures/save-0.0.5b-lines-1985.json', import.meta.url), 'utf8'));
base.setup = s.setup; // exercise current allocation with the fixture's product data
const product = base.products.find(p => p.status === 'sale');
if (!product) throw new Error('Expected a product on sale');
base.products = [product];
if (base.contracts) base.contracts.active = [];
base.x86 = undefined;
Object.assign(product, { avgSales: 10_000_000, price: 200, unitCost: 10, stock: 0, lines: 0, dpw: 100, yield: 0.5 });
for (const free of [999, 1000, 1001, 1250]) {
  base.fab.lines = free;
  console.log('free / assigned', free, planAuto(base, free, () => 0)[0].auto);
}

base.fab.lines = 1;
base.products = [
  { ...product, id: 1, dpw: 10, price: 110 },
  { ...product, id: 2, dpw: 100, price: 40 },
];
for (const p of planAuto(base, 1, () => 0)) {
  console.log('product / daily gross margin per line / assigned', p.p.id, p.perLine * p.slices[0].margin, p.auto);
}
