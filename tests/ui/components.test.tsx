// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../src/i18n/lang';

vi.mock('../../src/sim/worker?worker&inline', () => ({
  default: class BrokenWorker {
    constructor() {
      throw new Error('use local fallback in jsdom component tests');
    }
  },
}));

const { App } = await import('../../src/App');
const CT = await import('../../src/sim');
const { resetEngine } = await import('../../src/ui/game/engine');
const { resetShell, TABS } = await import('../../src/ui/game/store');

interface CtBridge {
  state: () => import('../../src/types/state').GameState | null;
  step: (days?: number) => Promise<void>;
  dispatch: (c: import('../../src/types/commands').Command) => { ok: boolean; reason?: string };
}

describe('UI integration (App, tabs, research, design, saves, regulators, i18n)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('chipTycoon.settings', JSON.stringify({ lang: 'ru' }));
    localStorage.setItem('chipTycoon.test', '1');
    setLang('ru');
    resetEngine();
    resetShell();
  });

  it('opens every tab in Russian without unresolved placeholders', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    render(<App />);

    // Menu -> New Game -> Start
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));

    expect(screen.getByTestId('tab-overview')).toBeInTheDocument();
    // Visit all 10 tabs in Russian without crashes or raw placeholders
    for (const tab of TABS) {
      await user.click(screen.getByTestId(`tab-${tab}`));
      expect(document.body.textContent).not.toMatch(/\{[a-zA-Z_]+\}/);
    }

  });

  it('creates a new game, verifies cooling prices/chipset, researches and designs a CPU', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    render(<App />);

    // Menu -> New Game -> Start
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));

    expect(screen.getByTestId('tab-overview')).toBeInTheDocument();
    const bridge = (globalThis as unknown as { __ctTest: CtBridge }).__ctTest;

    // Research tab: select 6um, start research, switch to chronology and back
    await user.click(screen.getByTestId('tab-research'));
    await user.click(screen.getByTestId('tech-node-6um'));
    expect(screen.getByTestId('tech-panel')).toBeInTheDocument();
    await user.click(screen.getByTestId('tech-start'));
    expect(screen.getByTestId('tech-cancel')).toBeInTheDocument();

    await user.click(screen.getByTestId('view-chrono'));
    expect(screen.getByTestId('chronology')).toBeInTheDocument();
    await user.click(screen.getByTestId('view-tree'));
    expect(screen.getByTestId('tech-tree')).toBeInTheDocument();

    // Design tab: verify cooling updates temp, cooler CostBreakdown row, and recommended price across coolers
    await user.click(screen.getByTestId('tab-design'));
    expect(screen.getByTestId('design-radar')).toBeInTheDocument();
    expect(screen.getByTestId('design-cooling')).toBeInTheDocument();
    expect(screen.getByTestId('design-socket')).toBeInTheDocument();

    const S = bridge.state()!;
    // 1971 drafts default to no heatsink (passive); switch to the boxed cooler as the reference point.
    expect((screen.getByTestId('design-cooling') as HTMLSelectElement).value).toBe('passive');
    await user.selectOptions(screen.getByTestId('design-cooling'), 'box');
    const priceBox = screen.getByTestId('design-sug-price').textContent;
    const heatBox = screen.getByTestId('design-heat').textContent;
    await user.selectOptions(screen.getByTestId('design-cooling'), 'passive');
    const heatPassive = screen.getByTestId('design-heat').textContent;
    expect(heatPassive).not.toBe(heatBox);
    expect(document.body.textContent).not.toContain('+ $10 кулер');
    await user.selectOptions(screen.getByTestId('design-cooling'), 'tower');
    const priceTower = screen.getByTestId('design-sug-price').textContent;
    const heatTower = screen.getByTestId('design-heat').textContent;
    expect(heatTower).not.toBe(heatBox);
    expect(priceTower).not.toBe(priceBox);
    expect(document.body.textContent).toContain('+ кулер $42.00');

    // On sub-$100 / hot 2004 desktop era, passive / box / tower produce 3 distinct formatted recommended prices
    const savedDay = S.day;
    S.day = Math.round((2004 - 1971) * 365);
    await bridge.step(0);
    await user.selectOptions(screen.getByTestId('design-cooling'), 'passive');
    const p04Pass = screen.getByTestId('design-sug-price').textContent;
    await user.selectOptions(screen.getByTestId('design-cooling'), 'box');
    const p04Box = screen.getByTestId('design-sug-price').textContent;
    await user.selectOptions(screen.getByTestId('design-cooling'), 'tower');
    const p04Tower = screen.getByTestId('design-sug-price').textContent;
    expect(new Set([p04Pass, p04Box, p04Tower]).size).toBe(3);
    S.day = savedDay;
    await user.selectOptions(screen.getByTestId('design-cooling'), 'box');
    await bridge.step(0);

    // Creating a new socket + testing insufficient-cash chipset toast vs funded success
    await user.click(screen.getByTestId('design-new-socket'));
    const savedCash = S.company.cash;
    S.company.cash = 10;
    await user.click(screen.getByTestId('design-build-chipset'));
    expect(document.body.textContent).toContain('Не хватает денег');
    S.company.cash = savedCash;
    await user.click(screen.getByTestId('design-build-chipset'));
    expect(document.body.textContent).toContain('Свой чипсет ✓');
    expect(screen.getByTestId('sdk-budget-slider')).toBeInTheDocument();
    expect(screen.getByTestId('coop-mdf-check')).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('sdk-budget-slider'), { target: { value: '1000000' } });
    expect(S.platform?.sdkBudget).toBe(1_000_000);

    await user.selectOptions(screen.getByTestId('design-node'), '6um');
    expect((screen.getByTestId('design-node') as HTMLSelectElement).value).toBe('6um');
    await user.click(screen.getByTestId('design-start'));
    await user.click(screen.getByTestId('tab-progress'));
    expect(screen.getByTestId('tab-progress').textContent).toContain('1');

    // Save to slot 1 via TopBar and verify Saves dialog shows it
    await user.click(screen.getByTestId('btn-save'));
    expect(localStorage.getItem('chipTycoon.slot.1')).toBeTruthy();
    await user.click(screen.getByTestId('btn-saves'));
    expect(screen.getByTestId('saves-dialog')).toBeInTheDocument();
    expect(screen.getByTestId('load-slot-1')).toBeInTheDocument();
    await user.click(screen.getByTestId('saves-close'));

  });

  it('switches to English, sells the last line and checks every Fabless tab', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));
    const bridge = (globalThis as unknown as { __ctTest: CtBridge }).__ctTest;
    const S = bridge.state()!;
    // Switch language to English via Settings
    await user.click(screen.getByTestId('btn-settings'));
    expect(screen.getByTestId('settings-dialog')).toBeInTheDocument();
    await user.click(screen.getByTestId('lang-en'));
    await user.click(screen.getByTestId('settings-close'));

    expect(screen.getByTestId('tab-overview').textContent).toContain('Overview');
    expect(screen.getByTestId('tab-design').textContent).toContain('CPU Design');

    // Factory tab: test Fabless confirm dialog cancel + selling last line 1 -> 0 transitions cleanly to Fabless
    // T-28 (audit 058 #13): before 1984 there is no fabless option — the button reads «from 1984»
    await user.click(screen.getByTestId('tab-factory'));
    expect(screen.getByTestId('biz-fabless').textContent).toMatch(/1984/);
    expect(screen.queryByTestId('btn-spinoff-fabs')).toBeNull();
    (bridge.state() as { day: number }).day = Math.round(13.2 * 365);
    await user.click(screen.getByTestId('tab-overview'));
    await user.click(screen.getByTestId('tab-factory'));
    expect(screen.getByTestId('biz-idm')).toBeInTheDocument();
    expect(screen.getByTestId('btn-spinoff-fabs')).toBeInTheDocument();
    expect(screen.getByTestId('toggle-ip-licensing')).toBeInTheDocument();
    await user.click(screen.getByTestId('biz-fabless'));
    expect(screen.getByTestId('confirm-yes')).toBeInTheDocument();
    await user.click(screen.getByTestId('confirm-no'));
    for (let i = 0; i < 4; i++) await user.click(screen.getByTestId('btn-sell-lines'));
    expect(S.fab.lines).toBe(0);
    expect(S.foundry?.bizModel).toBe('fabless');
    expect(screen.getByTestId('foundry-partner')).toBeInTheDocument();
    await user.click(screen.getByTestId('btn-order-foundry'));
    for (const tab of TABS) {
      await user.click(screen.getByTestId(`tab-${tab}`));
      expect(document.body.textContent).not.toMatch(/\{[a-zA-Z_]+\}/);
    }
  });

  it('never displays 0 days ETA on delayed 97% research and finishes cleanly across UI tabs', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));

    const bridge = (globalThis as unknown as { __ctTest: CtBridge }).__ctTest;
    bridge.dispatch({ t: 'staff', v: 30, auto: false });
    await user.click(screen.getByTestId('tab-research'));
    await user.click(screen.getByTestId('tech-node-6um'));
    await user.click(screen.getByTestId('tech-start'));

    const S = bridge.state()!;
    S.rnd!.staff = 30;
    const job = S.researching[0];
    job.days = 100;
    job.risk = 1.2;
    job.progress = 116.4; // 97% of true target 120d
    job.delayed = true;

    await bridge.step(0);
    const barEta = screen.getByTestId('job-eta-node-6um').textContent || '';
    const panelProg = screen.getByTestId('tech-job-progress').textContent || '';
    expect(barEta).not.toMatch(/\b0 дн\./);
    expect(panelProg).toContain('97 %');
    expect(panelProg).not.toContain('≈0 дн.');

    await user.click(screen.getByTestId('tab-overview'));
    expect(document.body.textContent).toContain('97%');

    const etaLeft = CT.jobEta(S, job, S.rnd!.staff);
    expect(etaLeft).toBeGreaterThanOrEqual(1);
    await bridge.step(Math.max(15, Math.ceil(etaLeft) + 5));
    expect(S.researched.node['6um']).toBe(true);
    expect(S.researching.length).toBe(0);
  });

  it('shows microcode patch error toast when cash is short and patches successfully in Spectre wave', async () => {
    const user = userEvent.setup();
    const S = CT.newGame({ difficulty: 'normal', seed: 711, histRivals: false });
    S.day = 365 * 48; // 2019
    S.researched.arch.ooo = true;
    CT.initPlatform(S).secWaveFired = true;
    S.products.push({
      id: 55, name: 'SpecChip', brand: '', spec: { ...CT.defaultSpec(S), arch: ['ooo'], feat: [] }, perf: 900,
      power: 80, temp: 62, ipc: 2, transistors: 1e9, yield: 0.85, unitCost: 70, dpw: 100, waferCost: 4000, atp: 15,
      price: 450, lines: 0, status: 'sale', stock: 1000, launch: S.day, sold: 0, revenue: 0, profit: 0,
      pop: 1, rep: 1, avgSales: 20, noSaleDays: 0, seg: {}, peakShare: 0, heatLevel: 0, incidents: 0, rdCost: 1e6, monthSold: 0, invWarn: false,
    });
    S.company.cash = 100_000;
    localStorage.setItem('chipTycoon.slot.1', CT.serialize(S));

    render(<App />);
    await user.click(screen.getByTestId('menu-load'));
    await user.click(screen.getByTestId('load-slot-1'));

    await user.click(screen.getByTestId('tab-products'));
    await user.click(screen.getByTestId('prod-patch-55'));
    expect(document.body.textContent).toContain('Не хватает денег');

    const live = (globalThis as unknown as { __ctTest: CtBridge }).__ctTest.state()!;
    live.company.cash = 10_000_000;
    await user.click(screen.getByTestId('prod-patch-55'));
    expect(document.body.textContent).toContain('микрокод ✓');
  });

  it('renders About dialog list items safely from menu', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-about'));
    expect(document.querySelectorAll('ul li').length).toBeGreaterThanOrEqual(5);
  });

  it('loads a 0.0.3b save, drops the pending joke scandal, and shows the game', async () => {
    const user = userEvent.setup();
    const save = readFileSync(resolve(process.cwd(), 'tests/fixtures/save-0.0.3b-incident-1990.json'), 'utf8');
    localStorage.setItem('chipTycoon.slot.1', save);

    render(<App />);
    await user.click(screen.getByTestId('menu-load'));
    expect(screen.getByTestId('saves-dialog')).toBeInTheDocument();
    await user.click(screen.getByTestId('load-slot-1'));

    expect(screen.queryByTestId('incident')).not.toBeInTheDocument();
    expect(screen.getByTestId('tab-overview')).toBeInTheDocument();
    expect(screen.getByTestId('achievements')).toBeInTheDocument();
  });

  it('renders RegulatorDialog for antitrust / patent suits and resolves choices cleanly', async () => {
    const user = userEvent.setup();
    const S = CT.newGame({ difficulty: 'normal', seed: 944, histRivals: false });
    S.company.cash = 200_000_000;
    CT.initRegulators(S).active = {
      id: 'patent', subId: 'pat_ui', rivalName: 'Intol', untilDay: S.day + 60, fine: 15_000_000, royaltyPct: 0.015,
    };
    localStorage.setItem('chipTycoon.slot.1', CT.serialize(S));

    render(<App />);
    await user.click(screen.getByTestId('menu-load'));
    await user.click(screen.getByTestId('load-slot-1'));

    const dlg = screen.getByTestId('regulator');
    expect(dlg).toBeInTheDocument();
    expect(dlg.textContent).toContain('Intol');

    await user.click(screen.getByTestId('reg-choice-license'));
    expect(screen.queryByTestId('regulator')).not.toBeInTheDocument();
  });

  it('quotes remaining spend, revises the funding gap and charges only standby while waiting for a node', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-start'));
    await user.click(screen.getByTestId('tab-design'));
    await user.click(screen.getByTestId('design-start'));
    const S = (globalThis as unknown as { __ctTest: CtBridge }).__ctTest.state()!;
    const p = S.projects[0];
    S.company.cash = 1;
    await user.click(screen.getByTestId('tab-progress'));
    const amount = () => screen.getByTestId('proj-remaining-' + p.id).textContent;
    expect(screen.getByTestId('project-gap')).toBeVisible();
    const initial = amount();
    fireEvent.change(screen.getByTestId('proj-invest-' + p.id), { target: { value: '3' } });
    const days = Math.ceil((p.days - p.progress) / CT.designSpeed(S, 3, p.started));
    expect(amount()).toContain(CT.fmtMoney(days * p.baseDaily * 3));
    expect(amount()).not.toBe(initial);
    await user.click(screen.getByTestId('tab-finance'));
    p.progress = p.days;
    p.waiting = true;
    p.spec.node = '6um';
    await user.click(screen.getByTestId('tab-progress'));
    expect(amount()).toContain(CT.fmtMoney(p.baseDaily * .2));
    expect(screen.queryByTestId('proj-invest-' + p.id)).toBeNull();
    expect(screen.queryByTestId('proj-eta-' + p.id)).toBeNull();
    expect(screen.queryByTestId('project-gap')).toBeNull();
  });

  it('scales ProgressTab top-10% crunch speed monotonically, shows contract SKUs in Sale filter, and revises shipped CPUs', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));

    const bridge = (globalThis as unknown as { __ctTest: CtBridge }).__ctTest;
    const S = bridge.state()!;
    S.company.cash = 200_000_000;
    S.rnd!.staff = 10;
    S.company.rdBudget = 1_000_000;

    await user.click(screen.getByTestId('tab-design'));
    await user.click(screen.getByTestId('design-start'));
    await user.click(screen.getByTestId('tab-progress'));

    const pid = S.projects[0].id;
    const slider = screen.getByTestId(`proj-invest-${pid}`) as HTMLInputElement;
    const readSpeed = () => {
      const m = (screen.getByTestId(`proj-speed-${pid}`).textContent || '').match(/×([\d.]+)/g);
      return m ? +m[m.length - 1].slice(1) : 0;
    };
    fireEvent.change(slider, { target: { value: '2.7' } });
    const s27 = readSpeed();
    fireEvent.change(slider, { target: { value: '2.85' } });
    const s285 = readSpeed();
    fireEvent.change(slider, { target: { value: '3' } });
    const s30 = readSpeed();
    expect(s285).toBeGreaterThan(s27);
    expect(s30).toBeGreaterThan(s285);

    for (let k = 0; k < 40 && S.projects.length > 0 && !S.gameOver; k++) await bridge.step(15);
    expect(S.projects.length).toBe(0);
    const prod = S.products[0];
    prod.status = 'contract'; // verify 'contract' exclusive SKUs stay visible in Active/Sale filter

    await user.click(screen.getByTestId('tab-products'));
    await user.click(screen.getByTestId('prod-filter-sale'));
    expect(screen.getByTestId(`prod-revise-${prod.id}`)).toBeInTheDocument();

    const oldFreq = prod.spec.freq;
    await user.click(screen.getByTestId(`prod-revise-${prod.id}`));
    expect(screen.getByTestId('design-start')).toBeInTheDocument();
    expect(document.body.textContent).toContain(`${prod.name}`);
    const fmax = CT.maxFreq(
      (await import('../../src/data/lookup')).nodeById(prod.spec.node),
      (await import('../../src/data/lookup')).transById(prod.spec.trans),
    );
    expect(document.body.textContent).toContain('Rev.B');
    expect((screen.getByTestId('design-rev') as HTMLInputElement).value).toBe('B');
    expect((screen.getByTestId('design-name') as HTMLInputElement).value).toBe(prod.name);
    expect(S.products[0].spec.freq).toBe(oldFreq);
    expect(fmax).toBeGreaterThanOrEqual(oldFreq);
  });
});
