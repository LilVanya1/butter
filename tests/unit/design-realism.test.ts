import { describe, expect, it } from 'vitest';
import { evalDesign } from '../../src/sim/design/eval';
import { nodeMaskCost, yieldAndCost } from '../../src/sim/design/yield';
import { nodeById } from '../../src/data/lookup';

const baseSpec = {
  node: '1um',
  trans: 'CMOS',
  pkg: 'PGA',
  freq: 25,
  area: 163,
  cores: 1,
  l1: 8,
  l2: 0,
  l3: 0,
  smt: false,
  arch: [] as string[],
  mem: 'async',
  proc: [] as string[],
  feat: [] as string[],
};

describe('Phase 0 realism: 68000/486DX calibration, post-28nm plateau, and chiplets', () => {
  it('calibrates 32-bit clean CISC (68000) above 16-bit CISC without shifting 8086/286/386/Pentium anchors', () => {
    const c8086 = evalDesign({ ...baseSpec, node: '3um', trans: 'HMOS', pkg: 'DIP', freq: 5, area: 33, l1: 0 }, 1978.4, 150);
    expect(c8086.perf).toBeGreaterThanOrEqual(0.3);
    expect(c8086.perf).toBeLessThanOrEqual(0.7);

    const c68kDefault = evalDesign({ ...baseSpec, node: '2um', trans: 'HMOS', pkg: 'DIP', freq: 8, area: 44, l1: 0 }, 1979.8, 150);
    const c68k32 = evalDesign({ ...baseSpec, node: '2um', trans: 'HMOS', pkg: 'DIP', freq: 8, area: 44, l1: 0, isa: 'cisc32' }, 1979.8, 150);
    expect(c68kDefault.perf).toBeLessThan(1.2);
    expect(c68k32.perf).toBeGreaterThanOrEqual(1.25);
    expect(c68k32.perf).toBeLessThanOrEqual(1.55);
    expect(c68k32.rdCost).toBeGreaterThan(c68kDefault.rdCost * 1.1);

    const c486 = evalDesign({ ...baseSpec, arch: ['bp'], feat: ['cache', 'fpu'], fpu: true }, 1989.3, 150);
    expect(c486.perf).toBeGreaterThanOrEqual(11);
    expect(c486.perf).toBeLessThanOrEqual(18);

    // Small-core bp should scale conservatively below reqT (486SX / tiny die clamp)
    const tinyBp = evalDesign({ ...baseSpec, freq: 25, area: 50, l1: 0, arch: ['bp'] }, 1989.3, 150);
    expect(tinyBp.ipc).toBeLessThan(c486.ipc * 0.8);
  });

  it('keeps budget/embedded chip cost and amortized gate TCO strictly worse below 22 nm than at 22 nm', () => {
    expect(nodeMaskCost(nodeById('32nm'), 2020)).toBe(0);
    expect(nodeMaskCost(nodeById('22nm'), 2020)).toBe(0);
    const masks = ['14nm', '10nm', '7nm', '5nm', '3nm', '2nm', '1.4nm'].map((id) => nodeMaskCost(nodeById(id), 2029));
    for (let i = 1; i < masks.length; i++) expect(masks[i]).toBeGreaterThan(masks[i - 1]);

    // Fixed ~500M-transistor embedded/budget design in 2024 across nodes
    const budgetNodes = ['22nm', '14nm', '7nm', '5nm', '3nm'] as const;
    const evals = budgetNodes.map((id) => {
      const n = nodeById(id);
      const area = Math.max(4, Math.round(500e6 / n.density));
      return evalDesign(
        {
          node: id,
          trans: n.nm <= 22 ? 'FinFET' : 'CMOS',
          pkg: 'BGA',
          freq: n.fmax * 0.65,
          area,
          cores: 2,
          l1: 32,
          l2: 256,
          l3: 0,
          smt: false,
          arch: ['bp', 'ss', 'ooo', 'simd', 'mc'],
          mem: 'ddr4',
          proc: [],
          feat: ['cache', 'cachectl', 'fpu', 'imc'],
        },
        2024,
        300,
      );
    });

    for (let i = 1; i < evals.length; i++) {
      expect(evals[i].unitCost).toBeGreaterThan(evals[0].unitCost);
      expect(evals[i].rdCost).toBeGreaterThan(evals[0].rdCost);
    }

    // SRAM ceiling prevents tiny leading-edge dies from packing absurd amounts of L3 cache
    const sramLimited = evalDesign(
      {
        node: '3nm',
        trans: 'GAA',
        pkg: 'BGA',
        freq: 3000,
        area: 10,
        cores: 4,
        l1: 64,
        l2: 512,
        l3: 32768,
        smt: false,
        arch: ['bp', 'ss', 'ooo', 'simd', 'mc'],
        mem: 'ddr5',
        proc: [],
        feat: ['cache', 'cachectl', 'fpu', 'imc'],
      },
      2024,
      300,
    );
    expect(sramLimited.errors).toContain('cacheTooBig');

    // Sanity check: yieldAndCost also reflects maskCost below 22nm
    expect(yieldAndCost({ node: '5nm', trans: 'FinFET', pkg: 'BGA', freq: 3500, area: 20 }, 2022, 300).maskCost).toBeGreaterThan(0);
  });

  it('models chiplet interconnect latency (-7% small L3 vs -2% large L3/3D) and IOD static power vs server yield gain', () => {
    const common7nm = {
      node: '7nm',
      trans: 'FinFET',
      freq: 3600,
      cores: 16,
      l1: 64,
      l2: 512,
      smt: false,
      arch: ['bp', 'ss', 'ooo', 'simd', 'mc', 'x64'],
      mem: 'ddr4',
      proc: ['euv'],
      feat: ['cache', 'cachectl', 'fpu', 'imc'],
    };

    const monoLga = evalDesign({ ...common7nm, pkg: 'LGA', area: 350, l3: 8192 }, 2020, 300);
    const chipSmallL3 = evalDesign({ ...common7nm, pkg: 'MCM', area: 350, l3: 8192 }, 2020, 300);
    const chipBigL3 = evalDesign({ ...common7nm, pkg: 'MCM', area: 350, l3: 32768 }, 2020, 300);
    const chip3D = evalDesign({ ...common7nm, pkg: '3D', area: 350, l3: 32768 }, 2023, 300);

    expect(chipSmallL3.chipletPenalty).toBe(0.93);
    expect(chipBigL3.chipletPenalty).toBe(0.98);
    expect(chip3D.chipletPenalty).toBe(0.98);
    expect(chipSmallL3.iodPower).toBe(18);
    // Higher yield reduces die cost noticeably on huge server dies despite bridge overhead
    expect(chipSmallL3.yield).toBeGreaterThan(monoLga.yield * 1.4);
    expect(chipBigL3.ipc).toBeGreaterThan(chipSmallL3.ipc);
    expect(chipBigL3.power).toBeGreaterThan(monoLga.power);

    // Laptop-sized 8-core BGA vs MCM shows why chiplets lose on low-power notebooks
    const laptopMono = evalDesign({ ...common7nm, pkg: 'BGA', area: 90, cores: 8, l3: 8192, freq: 2400 }, 2020, 300);
    const laptopChip = evalDesign({ ...common7nm, pkg: 'MCM', area: 90, cores: 8, l3: 8192, freq: 2400 }, 2020, 300);
    expect(laptopChip.power - laptopMono.power).toBeCloseTo(18, 1);
    expect(laptopChip.perf / laptopChip.power).toBeLessThan(laptopMono.perf / laptopMono.power * 0.85);
  });
});
