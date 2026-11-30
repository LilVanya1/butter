// LEGACY one-time migration: generated src/data/* from the old game/js engine.
// src/data is now the source of truth. Running this again would overwrite your edits with the old values,
// so it refuses to run unless you pass --force.
if (!process.argv.includes('--force')) {
  console.error('emit-data.mjs is a one-time legacy script; src/data is the source of truth. Pass --force to overwrite src/data anyway.');
  process.exit(1);
}
import fs from 'fs';
import vm from 'vm';

const sandbox = { console, Math, Date, JSON, Object, Array, Number, String, Boolean, isFinite, isNaN, parseInt, parseFloat };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of ['util', 'data', 'history', 'design', 'engine', 'rivals', 'save', 'i18n']) {
  vm.runInContext(fs.readFileSync('game/js/' + f + '.js', 'utf8'), sandbox, { filename: f + '.js' });
}
const CT = sandbox.CT;

function write(rel, text) {
  const p = 'src/' + rel;
  fs.mkdirSync(p.replace(/[^/]+$/, ''), { recursive: true });
  fs.writeFileSync(p, text);
  const n = text.split('\n').length;
  if (n > 300) console.error('OVER', n, rel);
  else console.log(String(n).padStart(4), rel);
}

function rows(items) {
  return items.map((x) => '  ' + JSON.stringify(x)).join(',\n');
}

write('data/nodes.ts', `import type { ProcessNode } from './types';\n\nexport const NODES: ProcessNode[] = [\n${rows(CT.NODES)}\n];\n`);
write('data/transistors.ts', `import type { TransistorTech } from './types';\n\nexport const TRANSISTORS: TransistorTech[] = [\n${rows(CT.TRANSISTORS)}\n];\n`);
write('data/packages.ts', `import type { PackageTech } from './types';\n\nexport const PACKAGES: PackageTech[] = [\n${rows(CT.PACKAGES)}\n];\n`);
write('data/arch.ts', `import type { ArchTech } from './types';\n\nexport const ARCH: ArchTech[] = [\n${rows(CT.ARCH)}\n];\n`);
write('data/segments.ts', `import type { SegmentDef } from './types';\n\nexport const SEGMENTS: SegmentDef[] = [\n${rows(CT.SEGMENTS)}\n];\n\nexport const PRICE_REF: [number, number][] = ${JSON.stringify(CT.PRICE_REF)};\n\nexport const FRONTIER: [number, number][] = ${JSON.stringify(CT.FRONTIER)};\n`);
write('data/demand.ts', `export const DEMAND: [number, number][] = ${JSON.stringify(CT.DEMAND)};\n\nexport const CAPEX_WSPM: [number, number][] = ${JSON.stringify(CT.CAPEX_WSPM)};\n\nexport const TYPICAL_AREA: [number, number][] = ${JSON.stringify(CT.TYPICAL_AREA)};\n\nexport const SEG_AREA_K: Record<string, number> = ${JSON.stringify(CT.SEG_AREA_K)};\n`);
write('data/marketing.ts', `import type { MarketingTier } from './types';\n\nexport const MARKETING: MarketingTier[] = [\n${rows(CT.MARKETING)}\n];\n`);
write('data/rivals.ts', `import type { RivalDef } from './types';\n\nexport const RIVALS: RivalDef[] = [\n${rows(CT.RIVALS)}\n];\n`);
write('data/difficulty.ts', `import type { DifficultyId } from '../types/ids';\nimport type { DifficultyDef } from './types';\n\nexport const DIFFICULTY: Record<DifficultyId, DifficultyDef> = ${JSON.stringify(CT.DIFFICULTY, null, 2)};\n`);
write('data/world.ts', `import type { WorldEventDef } from './types';\n\nexport const WORLD_EVENTS: WorldEventDef[] = [\n${rows(CT.WORLD_EVENTS)}\n];\n\nexport const FLAVOUR: { ru: string[]; en: string[] } = ${JSON.stringify(CT.FLAVOUR, null, 2)};\n`);
write('data/cpi.ts', `export const CPI: [number, number][] = ${JSON.stringify(CT.CPI)};\n`);
write('data/meta.ts', `export const VERSION = ${JSON.stringify(CT.VERSION)};\nexport const SAVE_FORMAT = ${CT.SAVE_FORMAT};\nexport const MIN_SAVE_FORMAT = ${CT.MIN_SAVE_FORMAT};\nexport const START_YEAR = ${CT.START_YEAR};\nexport const END_YEAR = ${CT.END_YEAR};\nexport const SAVE_SLOTS = ${CT.SAVE_SLOTS};\nexport const LOGO_SHAPES = ${JSON.stringify(CT.LOGO_SHAPES)} as const;\n`);
write('data/economy.ts', `export const TAX_RATE = ${CT.TAX_RATE};\nexport const HEAT = ${JSON.stringify(CT.HEAT)} as const;\nexport const WAFERS_PER_LINE_MONTH = ${CT.WAFERS_PER_LINE_MONTH};\nexport const D0_TAU = ${CT.D0_TAU};\nexport const WAFER_COST_SHARE = ${CT.WAFER_COST_SHARE};\nexport const SCRIBE_MM = ${CT.SCRIBE_MM};\nexport const TEST_SHARE = ${CT.TEST_SHARE};\nexport const OVERHEAD_BASE = ${CT.OVERHEAD_BASE};\nexport const OVERHEAD_SHARE = ${CT.OVERHEAD_SHARE};\nexport const L1_STEPS = ${JSON.stringify(CT.L1_STEPS)} as const;\nexport const L2_STEPS = ${JSON.stringify(CT.L2_STEPS)} as const;\nexport const L3_STEPS = ${JSON.stringify(CT.L3_STEPS)} as const;\nexport const L2_MIN_NODE = ${CT.L2_MIN_NODE};\nexport const L3_MIN_NODE = ${CT.L3_MIN_NODE};\nexport const HIST_KEEP = ${CT.HIST_KEEP};\nexport const EMB_STICK = ${CT.EMB_STICK};\n`);
write('data/x86/events.ts', `import type { X86Event, X86Route } from './types';\n\nexport const X86_EVENTS: X86Event[] = [\n${rows(CT.X86_EVENTS)}\n];\n\nexport const X86_ROUTES: X86Route[] = [\n${rows(CT.X86_ROUTES)}\n];\n\nexport const X86_CLOSED = ${CT.X86_CLOSED};\n`);
write('data/history/companies.ts', `import type { HistCompany } from './types';\n\nexport const HIST_COMPANIES: HistCompany[] = [\n${rows(CT.HIST_COMPANIES)}\n];\n\nexport function histCompany(id: string): HistCompany | undefined {\n  return HIST_COMPANIES.find((c) => c.id === id);\n}\n`);
write('data/history/mips.ts', `export const HIST_MIPS_REF: Record<string, number> = ${JSON.stringify(CT.HIST_MIPS_REF, null, 2)};\n`);

const groups = [
  ['chips-intol', (c) => c.co === 'intol'],
  ['chips-early', (c) => ['texin', 'rokwell', 'nacsemi', 'motorala', 'moz', 'zilag'].includes(c.co)],
  ['chips-amb', (c) => c.co === 'amb'],
  ['chips-x86', (c) => ['cirix', 'nexgem', 'ibn', 'viya', 'transmeda'].includes(c.co)],
  ['chips-mobile', (c) => ['qualcon', 'nvidea', 'samsong', 'mediateq'].includes(c.co)],
  ['chips-emb', (c) => ['mikrochip', 'hitachy', 'atmal'].includes(c.co)],
  ['chips-apple', (c) => c.co === 'appel'],
];
const exports = [];
for (const [name, pred] of groups) {
  const list = CT.HIST_CHIPS.filter(pred).map(({ idx, yf, ...rest }) => rest);
  const ident = name.toUpperCase().replace(/-/g, '_');
  exports.push([name, ident]);
  write(`data/history/${name}.ts`, `import type { HistChipInput } from './types';\n\nexport const ${ident}: HistChipInput[] = [\n${rows(list)}\n];\n`);
}
const covered = groups.reduce((n, [, p]) => n + CT.HIST_CHIPS.filter(p).length, 0);
if (covered !== CT.HIST_CHIPS.length) throw new Error('chip split ' + covered + ' != ' + CT.HIST_CHIPS.length);

write('data/history/chips.ts', `import type { HistChip } from './types';\n${exports.map(([n]) => `import { ${n.toUpperCase().replace(/-/g, '_')} } from './${n}';`).join('\n')}\n\nconst RAW = [\n${exports.map(([, id]) => '  ...' + id).join(',\n')}\n];\n\nexport const HIST_CHIPS: HistChip[] = RAW.map((c, idx) => ({\n  ...c,\n  idx,\n  yf: c.y + (c.m - 1) / 12,\n}));\n\nexport function histChipsOf(id: string): HistChip[] {\n  return HIST_CHIPS.filter((c) => c.co === id).sort((a, b) => a.yf - b.yf || a.idx - b.idx);\n}\n`);

const buckets = { menu: [], game: [], market: [], news: [] };
const marketRe = /^(x86|why_|status|lineup|seg_|share|yearCol|nodeCol|transCol|dieCol|clockCol|coresCol|cacheCol|priceCol|competitors|upcomingRivals|activeProducts|latestProduct|bankruptTag|cannibal|dailyDemand|refBudget|targetPerf|allSegments|legacySave|histRivals|histRivalsDesc|histRivalsSet|estimated)$/;
for (const [k, v] of Object.entries(CT.STR)) {
  let b = 'game';
  if (k.startsWith('nw_') || k.startsWith('toast_') || k.startsWith('n_')) b = 'news';
  else if (k.startsWith('x86') || k.startsWith('why_') || marketRe.test(k) || k === 'you' || k === 'product' || k === 'vendor' || k === 'share' || k === 'brand') b = 'market';
  else if (/^(title|subtitle|newGame|continueGame|loadGame|settings|about|back|srcTitle|srcText|aboutText|hotkeys|createCompany|companyName|founder|logo|hue|sat|light|difficulty|easy|normal|hard|easyDesc|normalDesc|hardDesc|startGame|shape_|language|autosave|saveSlot|close|saveLoad|slot|empty|saveHere|load|export|import|clearAll|confirm|yes|no|ok|saved|autosaved|storageFail|importOk|importFail|oldSave|gameOver|bankrupt|endText|finalRank|grade|keepPlaying|toMenu|date2|notEnoughCash|overLimit)/.test(k)) b = 'menu';
  buckets[b].push([k, v]);
}
for (const [name, list] of Object.entries(buckets)) {
  const body = list.map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v) + ',').join('\n');
  const ident = name.toUpperCase() + '_STRINGS';
  write(`i18n/strings/${name}.ts`, `export const ${ident} = {\n${body}\n} as const;\n`);
}
console.log('bucket sizes', Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, v.length])));
