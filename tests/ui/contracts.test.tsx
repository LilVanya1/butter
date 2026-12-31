// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../src/i18n/lang';

vi.mock('../../src/sim/worker?worker&inline', () => ({
  default: class BrokenWorker {
    constructor() {
      throw new Error('local fallback in jsdom');
    }
  },
}));

const { App } = await import('../../src/App');
const { resetEngine } = await import('../../src/ui/game/engine');
const { resetShell } = await import('../../src/ui/game/store');

interface TestBridge {
  state: () => {
    company: { cash: number };
    contracts?: { tenders: { id: number; status: string }[]; active: { id: number; unitsDelivered: number }[]; history: { id: number; status: string }[] };
    projects: { id: number }[];
  } | null;
  step: (days?: number) => Promise<void>;
}

describe('ContractsTab & Negotiation Modal UI integration', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('chipTycoon.settings', JSON.stringify({ lang: 'ru' }));
    localStorage.setItem('chipTycoon.test', '1');
    setLang('ru');
    resetEngine();
    resetShell();
  });

  it('opens Contracts tab, pre-fills Design from tender, submits winning bid, advances contract, and can abandon', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));

    const bridge = (globalThis as unknown as { __ctTest: TestBridge }).__ctTest;
    await bridge.step(150);

    await user.click(screen.getByTestId('tab-contracts'));
    expect(screen.getByTestId('contracts-tab')).toBeInTheDocument();

    const firstTender = bridge.state()?.contracts?.tenders.find((t) => t.status === 'open');
    expect(firstTender).toBeDefined();

    // Pre-fill Design from tender so the draft matches tender specs cleanly
    await user.click(screen.getByTestId(`design-for-${firstTender!.id}`));
    expect(screen.getByTestId('design-start')).toBeInTheDocument();

    // Return to Contracts, open negotiation modal, submit bid against the matching draft
    await user.click(screen.getByTestId('tab-contracts'));
    await user.click(screen.getByTestId(`bid-open-${firstTender!.id}`));
    expect(screen.getByTestId('contract-modal')).toBeInTheDocument();
    expect(screen.getByTestId('bid-target-type')).toBeInTheDocument();
    // 0.0.5b: the price slider shows the buyer's band (≈ reference, ceiling, step)
    expect((screen.queryByTestId('bid-price-band') || screen.getByTestId('bid-cost-plus')).textContent).toMatch(/\d/);
    // Serial OEM tenders have 0% NRE and render competing rival chip info cleanly
    expect(screen.getByTestId('bid-rival-list')).toBeInTheDocument();
    if (firstTender!.maxNreShare === 0) {
      expect(screen.queryByTestId('bid-nre-slider')).not.toBeInTheDocument();
    }
    await user.selectOptions(screen.getByTestId('bid-target-type'), 'new');
    expect(screen.getByTestId('bid-submit')).toBeEnabled();

    await user.click(screen.getByTestId('bid-submit'));
    expect(screen.queryByTestId('contract-modal')).not.toBeInTheDocument();

    const active = bridge.state()?.contracts?.active || [];
    expect(active.length).toBe(1);
    expect(bridge.state()?.projects.length).toBe(1);
    expect(screen.getByTestId(`contract-${active[0].id}`)).toBeInTheDocument();

    // Abandon active contract via confirmation modal -> lands in history
    await user.click(screen.getByTestId(`abandon-contract-${active[0].id}`));
    expect(screen.getByTestId('confirm-yes')).toBeInTheDocument();
    await user.click(screen.getByTestId('confirm-yes'));
    expect(bridge.state()?.contracts?.active.length).toBe(0);
    expect(bridge.state()?.contracts?.history[0]?.status).toBe('abandoned');
  });

  it('shows shipped catalog CPUs immediately on ContractsTab even after mid-month release and across multiple fixed OEM tenders', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));

    const bridge = (globalThis as unknown as { __ctTest: TestBridge & { dispatch: (c: unknown) => { ok: boolean } } }).__ctTest;
    const S = bridge.state()! as unknown as import('../../src/types/state').GameState;
    S.researched.node['3um'] = true;
    S.researched.trans.HMOS = true;
    S.company.cash = 100_000_000;

    // Start viewing ContractsTab BEFORE any CPU has shipped
    await user.click(screen.getByTestId('tab-contracts'));
    expect(screen.getByTestId('contracts-tab')).toBeInTheDocument();

    // Ship a catalog CPU mid-month while staying on ContractsTab
    const { defaultSpec } = await import('../../src/sim');
    const spec = { ...defaultSpec(S), name: 'OEM-READY-1', node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 5, area: 33 };
    bridge.dispatch({ t: 'design', spec });
    while ((bridge.state()?.projects.length || 0) > 0) await bridge.step(5);

    // Ensure two fixed OEM tenders are open. T-28 (audit 058 #9): 20k units, not 1M — a 1972 die yields ~4 good
    // chips per line a day, so 1M units would need ~350 lines and the bid is now refused as beyond capacity.
    const { initContracts } = await import('../../src/sim');
    const cs = initContracts(S);
    cs.tenders.push(
      {
        id: 7701, clientId: 'oem_pc', clientName: 'Global OEM', kind: 'fixed',
        titleRu: 'OEM-1', titleEn: 'OEM-1', descRu: 'd', descEn: 'd',
        yearOpen: 1972, openDay: S.day, expiresDay: S.day + 400, devDays: 300, durationDays: 700, unitsTotal: 20_000,
        req: { minPerf: 0.2, maxPower: 5, maxTemp: 82, maxPrice: 80, pkgClass: 'compact' }, maxNreShare: 0, status: 'open',
      },
      {
        id: 7702, clientId: 'industrial', clientName: 'OmniControl', kind: 'fixed',
        titleRu: 'OEM-2', titleEn: 'OEM-2', descRu: 'd', descEn: 'd',
        yearOpen: 1972, openDay: S.day, expiresDay: S.day + 400, devDays: 300, durationDays: 700, unitsTotal: 20_000,
        req: { minPerf: 0.2, maxPower: 5, maxTemp: 82, maxPrice: 80, pkgClass: 'compact' }, maxNreShare: 0, status: 'open',
      },
    );
    await bridge.step(1);

    // First OEM tender sees OEM-READY-1 directly in shipped CPU selector
    await user.click(screen.getByTestId('bid-open-7701'));
    expect(screen.getByTestId('bid-product-select').textContent).toContain('OEM-READY-1');
    expect(screen.queryByTestId('bid-nre-slider')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('bid-submit'));
    expect(bridge.state()?.contracts?.active.length).toBe(1);

    // Second fixed OEM tender ALSO sees OEM-READY-1 (multi-client COTS supply!)
    await user.click(screen.getByTestId('bid-open-7702'));
    expect(screen.getByTestId('bid-product-select').textContent).toContain('OEM-READY-1');
    await user.click(screen.getByTestId('bid-submit'));
    expect(bridge.state()?.contracts?.active.length).toBe(2);
  });

  it('allocates contract fab lines before and after launch on ContractsTab (including Fabless quota)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('menu-new'));
    await user.click(screen.getByTestId('new-diff-easy'));
    await user.click(screen.getByTestId('new-start'));

    const bridge = (globalThis as unknown as {
      __ctTest: TestBridge & { dispatch: (c: unknown) => { ok: boolean } };
    }).__ctTest;
    const S = bridge.state()! as unknown as import('../../src/types/state').GameState;
    S.company.cash = 100_000_000;
  // T-28 (audit 058 #13): fabless exists only from 1984 (foundry from 1987)
    S.day = Math.round(13.2 * 365);
    for (const n of ['6um', '3um', '2um']) S.researched.node[n] = true;
    for (const n of ['NMOS', 'HMOS']) S.researched.trans[n] = true;
    bridge.dispatch({ t: 'sellAllFabs' });
    bridge.dispatch({ t: 'foundryPartner', id: 'tsmc_like' });
    bridge.dispatch({ t: 'orderFoundry', n: 6 });

    await bridge.step(100);
    await user.click(screen.getByTestId('tab-contracts'));
    // T-30 (B15): the Famicom tender now closes in mid-1983, so in 1984 the first open one can be the IBM PC/AT (x86 desktop),
    // which a fabless start-up with a DIP package cannot meet; take a tender the 1984 tech can serve.
    const td = bridge.state()?.contracts?.tenders.find((t) => t.status === 'open' && !t.req.isa && t.req.pkgClass !== 'desktop');
    expect(td).toBeDefined();

    await user.click(screen.getByTestId(`design-for-${td!.id}`));
    await user.click(screen.getByTestId('tab-contracts'));
    await user.click(screen.getByTestId(`bid-open-${td!.id}`));
    await user.selectOptions(screen.getByTestId('bid-target-type'), 'new');
    await user.click(screen.getByTestId('bid-submit'));

    const active = S.contracts!.active;
    expect(active.length).toBe(1);
    const cid = active[0].id;
    const linesInp = screen.getByTestId(`contract-lines-${cid}`) as HTMLInputElement;
    fireEvent.change(linesInp, { target: { value: '3' } });
    expect(active[0].lines).toBe(3);

    while ((bridge.state()?.projects.length || 0) > 0) await bridge.step(10);
    const prod = S.products.find((p) => p.id === active[0].productId)!;
    expect(prod).toBeDefined();
    // Contract reservation is added on top of the product's own (retail) lines.
    await bridge.step(1);
    expect(prod.prodLines).toBeGreaterThanOrEqual(3);

    fireEvent.change(screen.getByTestId(`contract-lines-${cid}`), { target: { value: '5' } });
    expect(active[0].lines).toBe(5);
    await bridge.step(1);
    expect(prod.prodLines).toBeGreaterThanOrEqual(5);
  });
});
