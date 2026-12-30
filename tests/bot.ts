// Scripted test players for automated balance testing, simulation regression checks, and CLI probe.
// Modes: 'bot' (strong IDM), 'fabless_pro' (spins off fabs ~2002 & uses foundry + IP), 'oracle', 'rusher', 'follower', 'naive', 'default', 'passive'.
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as CT from '../src/sim/index.ts';
import { NODES } from '../src/data/nodes.ts';
import { MARKETING } from '../src/data/marketing.ts';
import { PACKAGES } from '../src/data/packages.ts';
import { L2_MIN_NODE, L3_MIN_NODE, PROJECT_SLOTS } from '../src/data/economy.ts';
import { TECH_CATS, TECH_LISTS } from '../src/sim/research/actions.ts';
import type { GameState } from '../src/types/state.ts';
import type { Command } from '../src/types/commands.ts';
import type { Tender, TenderReq } from '../src/types/contracts.ts';
import type { CoolingId } from '../src/types/platform.ts';
import { dealContribution, type Niche, retailScore, volumeFactor } from './budget.ts';

declare const process: { env: { BOT_GAP?: string; BOT_INV?: string } };

export type BotMode = 'bot' | 'fabless_pro' | 'oracle' | 'rusher' | 'follower' | 'naive' | 'novice' | 'default' | 'passive';
export type ProductKind = 'flag' | 'budget' | 'laptop' | 'server' | 'mobile';
const C = CT as any;

export type Specialization = 'volume' | 'industrial' | 'premium' | 'foundry' | Niche;
export type DecisionLog = (command: Command, reason: string, accepted: boolean) => void;
export function makeBot(S: GameState, mode: BotMode, policy: 'current' | 'historical' = 'current', focus?: Specialization, trace?: DecisionLog): () => void {
  const s = S as any;
  const niche = focus === 'volume_value' || focus === 'volume_stock' || focus === 'industrial_stock' ? focus : undefined;
  const volume = focus === 'volume' || focus === 'volume_value' || focus === 'volume_stock';
  const industrial = focus === 'industrial' || focus === 'industrial_stock';
  const nodeDelay = focus === 'industrial_stock' ? 1.5 : industrial ? 3 : 0;
  let lastDesign = -9999, lastExpand = -9999, lastShed = -9999, nvFlip = 0, lastCore = -9999, flip = 0;
  const D = (cmd: Command, reason?: string) => {
    const result = C.dispatch(S, cmd);
    if (reason) trace?.(cmd, reason, result.ok);
    return result;
  };

  function bestDesign(kind: ProductKind, derivOnly = false) {
    const yf = CT.gameYf(S), b = { ...C.bestTech(S) }, w = C.waferSize(S);
    const rn = NODES.filter((n) => s.researching.some((r: any) => r.cat === 'node' && r.id === n.id)).slice(-1)[0];
    if (rn && rn.idx > b.node.idx) b.node = rn;
    let best: any = null, bestScore = -1;
    const areas = [6, 10, 15, 20, 30, 40, 60, 80, 100, 130, 160, 200, 260, 320, 420, 500, 650, 900, 1200];
    const f = s.researched.feat || {};
    const l1s = f.cache ? [0, 1, 8, 32, 64] : [0];
    const l2s = f.cachectl && s.researched.node[NODES[L2_MIN_NODE].id] ? [0, 256, 1024] : [0];
    const l3s = s.researched.node[NODES[L3_MIN_NODE].id] ? [0, 8192, 32768] : [0];
    const fr = C.frontier(yf);
    const later = niche ? C.frontier(yf + 2) : fr;
    const fmax0 = C.maxFreq(b.node, b.trans);
    const unlockedPkgs = PACKAGES.filter((p) => s.researched.pkg[p.id]);
    // A 60 mm² budget die still fits a monolithic package after MCM and 3D unlock.
    const pkgs = kind === 'laptop' || kind === 'mobile'
      ? [...unlockedPkgs.filter((p) => p.id === 'BGA' || p.id === 'PLCC'), ...unlockedPkgs.slice(-2)].filter((v, i, a) => a.indexOf(v) === i)
      : kind === 'budget' && niche ? unlockedPkgs.filter(p => !p.chiplet).slice(-2) : unlockedPkgs.slice(-2);
    const fpu = !!f.fpu && (kind !== 'budget' || yf >= 1991);
    const igpu = !!f.igpu && (kind === 'budget' || kind === 'laptop' || kind === 'mobile');
    const hbm = !!f.hbm && (kind === 'server' || kind === 'flag') && yf >= 2016;
    const npu = !!f.npu && (kind === 'mobile' || kind === 'laptop' || kind === 'server');
    const cooling: CoolingId = kind === 'mobile' ? 'passive' : (kind === 'flag' || kind === 'server') && yf >= 1998 ? 'tower' : 'box';
    const socketId = s.platform?.defaultSocketId || 1;
    const parent = derivOnly ? s.products.filter((p: any) => p.status !== 'recalled').sort((x: any, y: any) => y.perf - x.perf)[0] : null;
    if (derivOnly && !parent) return null;
    const isa = kind === 'mobile' && f.risc && yf >= 2007 ? 'risc' : undefined;
    const base = C.stampSpec(S, {
      node: b.node.id, trans: b.trans.id, pkg: pkgs[0].id, freq: 1, area: 10, cores: 1, l1: 0, l2: 0, l3: 0,
      smt: !!s.researched.arch.smt, isa, fpu, igpu, hbm, npu, cooling, socketId,
      strictVal: kind === 'server' || undefined,
      base: parent ? parent.id : undefined,
    });
    const freqs = kind === 'mobile' ? [0.45, 0.6, 0.75] : kind === 'laptop' ? [0.55, 0.7, 0.85] : [0.6, 0.75, 0.9, 1.0];
    for (const pk of pkgs) {
      const cs = [1, 2, 4, 8, 16, 32, 64].filter((c) => c <= (s.researched.arch.mc ? pk.maxCores : 1));
      for (const a of areas) {
        if (a > pk.maxArea) continue;
        if (kind === 'budget' && a > 60) continue;
        if (kind === 'mobile' && a > 110) continue;
        if (kind === 'laptop' && a > 150) continue;
        for (const fq of freqs) for (const c of cs) for (const l1 of l1s) for (const l2 of l2s) for (const l3 of l3s) {
          if (kind === 'mobile' && c > 8) continue;
          const spec = { ...base, pkg: pk.id, freq: fmax0 * fq, area: a, cores: c, l1, l2, l3 };
          const e = C.evalDesign(spec, yf, w);
          if (e.errors.length || e.temp > 85 || e.yield < 0.35) continue;
          if (kind === 'mobile' && e.power > (yf >= 2010 ? 15 : 8)) continue;
          if (kind === 'laptop' && e.power > 45) continue;
          let sc = 0;
          if (kind === 'budget') {
            sc = niche ? retailScore(niche, e.perf, e.unitCost, fr, later)
              : Math.min(e.perf / (fr * 0.25), 1.5) / e.unitCost;
            // Prefer a lower cooling load for industrial installations.
            if (niche === 'industrial_stock' && yf >= 1995) sc /= Math.pow(1 + e.power / 15, 0.3);
          } else if (kind === 'mobile' || kind === 'laptop') {
            const ref = fr * (kind === 'mobile' ? 0.25 : 0.45);
            sc = (Math.min(e.perf / ref, 1.8) * Math.pow(1 / Math.max(0.8, e.power), 0.35)) / Math.pow(e.unitCost, 0.35);
          } else if (kind === 'server') {
            sc = (e.perf * (1 + 0.04 * c)) / Math.pow(e.unitCost, 0.25);
          } else {
            sc = e.perf / Math.pow(e.unitCost, 0.3);
          }
          if (sc <= bestScore) continue;
          if (derivOnly && !C.isDerivative(S, spec, e.transistors)) continue;
          bestScore = sc; best = spec;
        }
      }
    }
    return best;
  }

  function tenderSpec(req: TenderReq, devDays: number) {
    const yf = CT.gameYf(S), b = { ...C.bestTech(S) };
    const f = s.researched.feat || {};
    const pkgs = PACKAGES.filter((p) => s.researched.pkg[p.id] && CT.pkgMatchesClass(p.id, req.pkgClass));
    if (!pkgs.length) return null;
    const fmax0 = C.maxFreq(b.node, b.trans);
    const l1 = f.cache ? 8 : 0;
    const l2 = f.cachectl && s.researched.node[NODES[L2_MIN_NODE].id] ? 256 : 0;
    const l3 = s.researched.node[NODES[L3_MIN_NODE].id] ? 8192 : 0;
    let best: any = null, bestCost = Infinity;
    for (const pk of pkgs) {
      const c = Math.max(req.minCores || 1, 1);
      if (c > (s.researched.arch.mc ? pk.maxCores : 1)) continue;
      for (const a of [8, 12, 18, 28, 45, 80, 120, 180]) {
        if (a > pk.maxArea) continue;
        for (const fq of [0.5, 0.7, 0.85, 0.95]) {
          const spec = C.stampSpec(S, {
            node: b.node.id, trans: b.trans.id, pkg: pk.id, freq: fmax0 * fq, area: a, cores: c,
            l1, l2, l3, smt: !!s.researched.arch.smt, fpu: !!(req.needFpu || (f.fpu && yf >= 1992)),
            igpu: !!(req.needIgpu || (f.igpu && yf >= 2012)),
            cooling: req.maxPower <= 8 ? 'passive' : 'box', socketId: s.platform?.defaultSocketId || 1,
          });
          const e = C.planDesign(S, { ...spec });
          const fits = CT.specFitsReq(spec, e, req);
          if (!fits.ok || e.yield < 0.35 || e.unitCost > req.maxPrice * 0.85) continue;
          if (e.rdDays > devDays * 0.95) continue;
          if (e.unitCost < bestCost) { bestCost = e.unitCost; best = { spec, eval: e }; }
        }
      }
    }
    return best;
  }

  function tryBidContracts() {
    if (mode === 'rusher') return; // rusher chases bleeding-edge speed instead of disciplined OEM contracts
    const cs = s.contracts;
    if (!cs || !cs.tenders?.length) return;
    const yfNow = CT.yearFrac(S.day);
    const open = (cs.tenders as Tender[])
      .filter((t) => t.status === 'open')
      .sort((a, b) => (b.templateId === 'ibn_pc_1980' ? 1 : 0) - (a.templateId === 'ibn_pc_1980' ? 1 : 0) || (b.templateId ? 1 : 0) - (a.templateId ? 1 : 0));
    if (!open.length) return;
    const availLines = Math.max(2, CT.effectiveFoundryLines(S));
    const maxActive = mode === 'follower' || mode === 'novice' ? 1 : 2;
    for (const tender of open) {
      const isHist = !!tender.templateId;
      if (cs.active.length >= (tender.templateId === 'ibn_pc_1980' ? 3 : isHist ? maxActive : (yfNow < 1982 ? 0 : 1))) continue;
      const isLandmark = tender.templateId === 'ibn_pc_1980' || tender.templateId === 'atarri_1977' || tender.templateId === 'nintendu_1983';
      const cl = cs.clients?.[tender.clientId];
      if (cl && cl.rep < 25) continue;
      const dailyReq = tender.unitsTotal / Math.max(1, tender.durationDays);
      // 1) Try reusing a shipping retail chip on non-exclusive contracts
      const canUseProd = tender.kind !== 'exclusive' && tender.kind !== 'semi_custom';
      const matchingProd = canUseProd
        ? s.products.find((p: any) => p.status === 'sale' && p.contractId === undefined && CT.specFitsReq(p.spec, C.evalDesign(p.spec, CT.gameYf(S), C.waferSize(S)), tender.req).ok)
        : undefined;
      if (matchingProd) {
        if (niche && CT.tenderCapacity(S, tender.unitsTotal, tender.durationDays, matchingProd).level !== 'ok') continue;
        const capDay = availLines * (100 / 30) * matchingProd.dpw * matchingProd.yield * 0.75;
        if (capDay >= dailyReq * 0.95) {
          const prodEval = C.evalDesign(matchingProd.spec, CT.gameYf(S), C.waferSize(S));
          for (const sla of [false, true]) for (const mult of [1, 0.92, 0.85]) {
            const unitPrice = CT.snapBid(S, tender, Math.max(matchingProd.unitCost * 1.12, CT.tenderRef(tender) * mult));
            if (unitPrice < matchingProd.unitCost * 1.1) continue;
            if (niche && dealContribution(tender, matchingProd.unitCost, unitPrice) <= 0) continue;
            const bid = { tenderId: tender.id, targetType: 'product' as const, targetId: matchingProd.id, unitPrice, nreShare: 0, strictSla: sla };
            const eb = CT.evaluateBid(S, tender, matchingProd.spec, prodEval, bid);
            if (eb.wins) { D({ t: 'bidContract', bid }, 'reuse shipping model'); return; }
          }
        }
      }
      // 2) Design bespoke/new chip ONLY when free project capacity & wafer throughput handle it safely
      if (mode === 'follower' || mode === 'novice' || niche === 'industrial_stock') continue;
      const contractProjs = s.projects.filter((p: any) => p.contractId !== undefined).length;
      if (contractProjs >= 1 && tender.templateId !== 'ibn_pc_1980') continue;
      const maxSlots = tender.templateId === 'ibn_pc_1980' ? PROJECT_SLOTS : PROJECT_SLOTS - 1;
      if (s.projects.length >= maxSlots) continue;
      const cand = tenderSpec(tender.req, tender.devDays);
      if (!cand) continue;
      if (niche && CT.tenderCapacity(S, tender.unitsTotal, tender.durationDays, cand.eval).level !== 'ok') continue;
      const estCapDay = Math.max(availLines, 6) * (100 / 30) * cand.eval.dpw * cand.eval.yield * 0.8;
      if (tender.templateId !== 'ibn_pc_1980' && estCapDay < dailyReq * 0.9) continue;
      const needCash = cand.eval.rdCost * 0.14;
      if (s.company.cash < needCash && (!isLandmark || C.loanLimit(S) - s.company.debt < needCash)) continue;
      if (isLandmark && s.company.cash < needCash) D({ t: 'loan', v: needCash - s.company.cash + 5e5 });
      for (const sla of [false, true]) for (const nre of [Math.min(0.25, tender.maxNreShare * 0.5), 0]) for (const mult of [0.97, 0.9, 0.82]) {
        const unitPrice = CT.snapBid(S, tender, Math.max(cand.eval.unitCost * 1.14, CT.tenderRef(tender) * mult));
        if (tender.kind !== 'cost_plus' && unitPrice < cand.eval.unitCost * 1.12) continue;
        if (niche && dealContribution(tender, cand.eval.unitCost, unitPrice, cand.eval.rdCost, nre) <= 0) continue;
        cand.spec.name = (tender.templateId ? tender.clientId.toUpperCase() : 'CTR') + '-' + (s.stats.cpusDeveloped + s.projects.length + 1);
        const bid = { tenderId: tender.id, targetType: 'new' as const, spec: cand.spec, unitPrice, nreShare: nre, strictSla: sla };
        const eb = CT.evaluateBid(S, tender, cand.spec, cand.eval, bid);
        if (eb.wins) { D({ t: 'bidContract', bid }, 'custom design, R&D ' + Math.round(cand.eval.rdCost)); return; }
      }
    }
  }

  const lead = mode === 'rusher' ? 1 : mode === 'oracle' ? 0.3 : mode === 'follower' ? -0.25 : mode === 'naive' ? 99 : 0;
  function researchCands(minCash: (cost: number) => number) {
    const out: [(typeof TECH_CATS)[number], string, number][] = [];
    const yf = CT.yearFrac(S.day);
    for (const cat of TECH_CATS) for (const it of TECH_LISTS[cat]) {
      if (it.id === 'SOI' || it.id === 'deeppipe') continue;
      if (it.id === 'risc' && (mode !== 'fabless_pro' || yf < 2005)) continue;
      const l = mode === 'rusher' && cat !== 'node' && cat !== 'arch' ? 0 : lead;
      if (yf < it.year - l + (cat === 'node' ? nodeDelay : 0)) continue;
      const inf = C.researchInfo(S, cat, it.id);
      if (inf.can && s.company.cash > minCash(inf.cost)) out.push([cat, it.id, inf.cost]);
    }
    return out.sort((a, b) => a[2] - b[2]);
  }

  function managePlatform(yfNow: number) {
    const c = s.company;
    if (s.platform) {
      const wantSdk = c.cash > 25e6 ? Math.round(C.labRef() * 0.6) : 0;
      if (Math.abs((s.platform.sdkBudget || 0) - wantSdk) > 50_000) D({ t: 'sdkBudget', v: wantSdk });
      const defSock = s.platform.sockets?.find((sk: any) => sk.id === s.platform.defaultSocketId);
      if (policy === 'current' && defSock && !defSock.hasChipset && yfNow >= 1988 && c.cash > CT.chipsetCost(yfNow) * 4) D({ t: 'buildChipset', sid: defSock.id });
      const banUntil = s.reg?.rebatesRestrictedUntil || 0;
      if (!s.platform.coopMdf && yfNow >= 1992 && S.day >= banUntil && c.cash > 80e6) D({ t: 'coopMdf', on: true });
      if (s.platform.secWaveFired && c.cash > 20e6) {
        const unpatched = s.products.find((p: any) => p.status === 'sale' && !s.platform.patchedIds.includes(p.id));
        if (unpatched) D({ t: 'patchMicrocode', pid: unpatched.id });
      }
    }
    if (mode === 'fabless_pro') {
      if (yfNow >= 2002 && s.fab.lines > 0 && c.cash > 20e6) {
        const used = S.fab.used ?? 0;
        if (!D({ t: 'sellAllFabs' }).ok) return;
        if (policy === 'historical') D({ t: 'foundryPartner', partner: 'tsmc_like' });
        D({ t: 'orderFoundry', n: policy === 'historical' ? 24 : Math.max(24, Math.round(used * 1.6)) });
      }
      if (s.foundry?.bizModel === 'fabless') {
        const eff = CT.effectiveFoundryLines(S, yfNow);
        if ((s.fab.used || 0) > eff * 0.72 && s.foundry.quotaLines < 350 && c.cash > C.lineCost(S) * 0.2) {
          const addQ = Math.max(8, Math.round(s.foundry.quotaLines * 0.35));
          D({ t: 'orderFoundry', n: Math.min(350, s.foundry.quotaLines + addQ) });
        }
        if (!s.foundry.ipPublished && (s.researched.feat?.risc || s.products.length >= 4)) {
          D({ t: 'publishIp', on: true });
        }
      }
    }
  }

  return function act() {
    const c = s.company;
    if (mode === 'passive') return;
    if (mode === 'naive') {
      if (s.rnd?.auto !== false) D({ t: 'staff', v: s.rnd.staff, auto: false });
      const cn = researchCands((cost) => cost * 2);
      if (cn.length) D({ t: 'research', cat: cn[0][0], id: cn[0][1] });
      if (s.day - lastDesign > 730) { const r0 = D({ t: 'design', spec: { ...C.smartDraft(S).spec, name: 'N-' + s.day } }); if (r0.ok) lastDesign = s.day; }
      return;
    }
    // T-28 (audit 058): a sensible newcomer who only uses what the UI offers — the smart draft, the «optimal price» button,
    // on-time research one topic at a time with a cushion, a shelf chip on a matching tender, a loan when the cash alert
    // offers one, more lines when the fab is full. No look-ahead, no bespoke tender chips. Should survive Normal.
    if (mode === 'novice') {
      const yfN = CT.yearFrac(S.day);
      const rg = s.reg?.active;
      if (rg) D({ t: 'regulator', c: rg.id === 'antitrust' ? 'settle' : (c.cash > rg.fine * 1.5 ? 'settle' : 'license') });
      // The Finance tab shows the monthly result: when six months of losses would eat the cash within five years, stop new projects and research and shed idle lines.
      const last6 = s.months.slice(-6);
      const burnM = last6.length ? Math.max(0, -last6.reduce((a: number, m: any) => a + (m.net || 0), 0) / last6.length) : 0;
      const tight = burnM > 0 && c.cash < burnM * 60;
      if (tight && s.fab.lines > 6 && (s.fab.used || 0) / s.fab.lines < 0.45 && !(s.contracts?.active?.length) && s.day - lastShed > 180) { D({ t: 'sell', n: Math.floor(s.fab.lines * 0.15) }); lastShed = s.day; }
      if (s.projects.length < (tight ? 1 : yfN >= 1990 ? 2 : 1) && s.day - lastDesign > (s.products.length ? 600 : 0) && c.cash > 8e6 && !(tight && s.projects.length)) {
        // alternate the one-click smart draft with a chip for the segment the player is weakest in (budget / laptop / server tabs)
        const pool: ProductKind[] = yfN >= 2008 ? ['flag', 'budget', 'laptop', 'mobile'] : yfN >= 1995 ? ['flag', 'budget', 'laptop', 'server'] : yfN >= 1990 ? ['flag', 'budget', 'laptop'] : ['flag', 'budget'];
        const kind = pool[nvFlip++ % pool.length];
        const sp = kind === 'flag' ? null : bestDesign(kind, !!s.products.length && nvFlip % 2 === 0);
        const spec = sp ? { ...sp, name: 'NV-' + (s.stats.cpusDeveloped + s.projects.length + 1) } : { ...C.smartDraft(S).spec, name: 'NV-' + (s.stats.cpusDeveloped + s.projects.length + 1) };
        const r0 = D({ t: 'design', spec });
        if (r0.ok) lastDesign = s.day;
      }
      if (s.researching.length < 2 && !tight) {
        const burn6 = Math.max(0, -(s.months[s.months.length - 1]?.net || 0)) * 6;
        const cn = researchCands((cost) => cost * 1.5 + burn6 + 3e6).filter((x) => x[0] !== 'arch' || yfN >= 1978);
        if (cn.length) D({ t: 'research', cat: cn[0][0], id: cn[0][1] });
      }
      if (s.day % 180 < 30) s.products.forEach((p: any) => { if (p.status === 'sale') D({ t: 'price', pid: p.id, v: C.bestPrice(S, p, p.price) }); });
      const onSale = s.products.filter((p: any) => p.status === 'sale');
      if (onSale.length > 4) D({ t: 'disc', pid: onSale[0].id });
      if (!s.campaign && c.cash > 20e6) { // the Marketing tab: the best campaign that costs under 5 % of the cash
        const ms = MARKETING.filter((m: any) => CT.gameYear(S) >= m.year && C.campaignCost(S, m) < c.cash * 0.05);
        if (ms.length) D({ t: 'campaign', id: ms[ms.length - 1].id });
      }
      tryBidContracts();
      // T-30: the Market tab offers an x86 licence while a window is open (news tip «x86 window»). A newcomer skips the
      // royalty-bearing second-source deal and takes a royalty-free route (clean-room clone 1988-95, start-up 1996-99)
      // once the fee is a small part of the cash.
      const xr = C.x86OpenRoute(S, yfN);
      if (xr && !xr.royalty && !tight && c.cash > xr.fee * 4) D({ t: 'x86' });
      if (s.fab.lines > 0 && (s.fab.used || 0) / s.fab.lines > 0.9 && s.day - lastExpand > 365 && c.cash > C.lineCost(S) * 6 + 5e6) { const r1 = D({ t: 'expand', n: Math.max(1, Math.round(s.fab.lines * 0.15)) }); if (r1.ok) lastExpand = s.day; } // once a year, like a person who watches the utilisation figure
      const net = s.months[s.months.length - 1]?.net || 0;
      if (c.cash < Math.max(2e6, -net * 2)) { const room = C.loanLimit(S) - c.debt; if (room > 1e6) D({ t: 'loan', v: Math.min(room, Math.max(5e6, -net * 4)) }); }
      if (c.debt > 0 && c.cash > c.debt * 3 + 10e6) D({ t: 'repay', v: c.debt });
      return;
    }
    const reg = s.reg?.active;
    if (reg) D({ t: 'regulator', c: reg.id === 'antitrust' ? 'settle' : (c.cash > reg.fine * 1.5 ? 'settle' : 'license') });
    if (mode === 'default') { if (s.day === 1) D({ t: 'design', spec: { ...C.smartDraft(S).spec, name: 'NOVA-1' } }); return; }

    const yfNow = CT.yearFrac(S.day);
    managePlatform(yfNow);

    const eq = Math.round((s.rnd?.staff || 0) * 3000 / 1e5) * 1e5;
    if (Math.abs(c.rdBudget - eq) > Math.max(1e5, eq * 0.15)) D({ t: 'rdBudget', v: eq });
    if (mode === 'follower') {
      const bestNodeIdx = C.bestTech(S).node.idx;
      for (const cat of TECH_CATS) for (const it of TECH_LISTS[cat]) {
        const inf = C.researchInfo(S, cat, it.id);
        if (cat === 'node' && (it as any).idx <= bestNodeIdx) continue;
        if (inf.licensable && C.royaltyRate(S) < 0.03 && s.company.cash > inf.licFee * 3 + 8e6 && it.id !== 'SOI' && it.id !== 'risc' && it.id !== 'deeppipe') D({ t: 'license', cat, id: it.id });
      }
    }
    const cands = researchCands((cost) => cost * 1.2 + 2.5e6);
    if (cands.length && !(mode === 'follower' && s.researching.length >= 2 && c.cash < 400e6)) D({ t: 'research', cat: cands[0][0], id: cands[0][1] });
    const nextNode = NODES.find((n) => !s.researched.node[n.id] && !s.researching.some((r: any) => r.id === n.id) && yfNow >= n.year - lead + nodeDelay);
    const saving = !!nextNode && !s.researching.length && c.cash < nextNode.cost * 1.2 + 2.5e6;
    // Mature-node production can wait for cash. Keep credit for working capital.
    if (focus !== 'industrial_stock' && saving && C.loanLimit(S) - c.debt > nextNode!.cost) {
      D({ t: 'loan', v: nextNode!.cost * 1.2 + 2.5e6 - c.cash });
      const r2 = researchCands((cost) => cost * 1.05);
      const nn = r2.find((x) => x[0] === 'node' && x[1] === nextNode!.id);
      if (nn) D({ t: 'research', cat: 'node', id: nn[1] });
    }

    tryBidContracts();

    const cores = s.projects.filter((p: any) => !p.est.derivative && p.contractId === undefined).length;
    const G = (process.env.BOT_GAP || (mode === 'rusher' ? '540,540,540' : '1200,900,800')).split(',').map(Number);
    const coreGap = yfNow < 1990 ? G[0] : yfNow < 2000 ? G[1] : G[2];
    const derivPool: ProductKind[] = mode === 'follower'
      ? ['budget', 'flag']
      : (yfNow >= 2008 ? ['budget', 'laptop', 'mobile', 'server', 'flag'] : yfNow >= 1995 ? ['budget', 'laptop', 'server', 'flag'] : yfNow >= 1990 ? ['budget', 'laptop', 'flag'] : ['budget', 'flag']);
    let plan: [ProductKind, boolean] | null = null;
    if (cores < 2 && s.projects.length < PROJECT_SLOTS && s.day - lastCore > coreGap) {
      const flagKind: ProductKind = yfNow >= 2008 && flip % 3 === 1 ? 'laptop' : 'flag';
      plan = [flagKind, false];
    } else if (s.projects.length < Math.min(3, PROJECT_SLOTS) && s.day - lastDesign > 365 && s.products.length) {
      plan = [derivPool[flip++ % derivPool.length], true];
    }
    const committed0 = s.projects.reduce((a: number, p: any) => a + Math.max(0, p.est.rdCost - p.spent), 0);
    if (plan && c.cash > committed0 * 0.3 && s.day % 90 < 30) {
      const target = volume || industrial ? 'budget' : focus === 'premium' ? 'flag' : plan[0];
      const sp = bestDesign(target, plan[1]);
      const rd = sp ? C.planDesign(S, { ...sp }).rdCost : 0;
      const committed = s.projects.reduce((a: number, p: any) => a + Math.max(0, p.est.rdCost - p.spent), 0);
      if (sp && c.cash < (rd + committed) * 0.3 + (saving ? nextNode!.cost * 0.5 : 0)) { /* save up */ }
      else if (sp) { sp.name = 'NOVA-' + (s.stats.cpusDeveloped + s.projects.length + 1); const r = D({ t: 'design', spec: sp }, target + ' R&D ' + Math.round(rd)); if (r.ok) { lastDesign = s.day; if (!plan[1]) lastCore = s.day; } }
    }

    const discretionary = focus !== 'industrial_stock' || c.cash > c.debt + committed0;
    if (s.foundry?.bizModel !== 'fabless' && s.fab.lines > 0) {
      const util = (s.fab.used || 0) / (focus === 'foundry' ? Math.max(1, CT.effectiveFoundryLines(S)) : s.fab.lines);
      const minSellUtil = mode === 'follower' ? 0.2 : 0.45;
      const profitable = focus !== 'industrial_stock' || S.months.slice(-12).reduce((sum,m)=>sum+m.net,0) > 0;
      if (profitable && discretionary && util > 0.9 && s.fab.lines < 450 && c.cash > C.lineCost(S) * 4 + 10e6 + (saving ? nextNode!.cost * 1.2 : 0)) {
        const addN = Math.max(1, Math.min(40, Math.round(s.fab.lines * 0.2), Math.floor((c.cash * 0.3) / C.lineCost(S))));
        D({ t: 'expand', n: addN }, 'utilisation above 90%');
      } else if (util < minSellUtil && s.fab.lines > 6 && s.day > 2000 && !(s.contracts?.active?.length)) {
        D({ t: 'sell', n: Math.floor(s.fab.lines * 0.15) }, 'low utilisation without active contracts');
      }
    }

    // 0.0.5b: unhappy buyers (satisfaction < 40) get a 7 % cheaper chip to win word of mouth back, never below cost × 1.15
    if (s.day % 90 < 30) s.products.forEach((p: any) => {
      if (p.status !== 'sale') return;
      const factor = focus === 'volume_stock' ? volumeFactor(p.stock, p.avgSales)
        : focus === 'industrial_stock' ? volumeFactor(p.stock, p.avgSales, .15)
        : volume ? .72 : focus === 'premium' ? 1.18 : industrial ? .85 : 1;
      const quote = C.bestPrice(S, p, p.price) * factor;
      const best = focus ? Math.max(p.unitCost*1.15,quote) : quote;
      const unhappy = p.sat !== undefined && p.sat < 40;
      D({ t: 'price', pid: p.id, v: unhappy ? Math.max(p.unitCost * 1.15, best * 0.93) : best },
        'factor ' + factor + (unhappy ? ', low satisfaction' : '') + ', cost ' + p.unitCost);
    });
    const sale = s.products.filter((p: any) => p.status === 'sale');
    if (sale.length > (mode === 'follower' ? 4 : 5)) D({ t: 'disc', pid: sale[0].id });
    if (discretionary && !s.campaign && c.cash > 40e6) {
      const ms = MARKETING.filter((m: any) => CT.gameYear(S) >= m.year && C.campaignCost(S, m) < c.cash * 0.05);
      if (ms.length) D({ t: 'campaign', id: ms[ms.length - 1].id });
    }
    const burn = s.projects.reduce((a: number, p: any) => a + p.baseDaily * p.invest * 30, 0);
    const hi = mode === 'rusher' ? 2 : +(process.env.BOT_INV || 1);
    s.projects.forEach((p: any) => { const v = c.cash < burn * 2 ? 0.5 : c.cash > burn * 36 ? hi : 1; if (p.invest !== v) D({ t: 'invest', pid: p.id, v }); });
    if (c.cash < Math.max(1.6e6, burn)) D({ t: 'loan', v: Math.min(C.loanLimit(S) - c.debt, Math.max(8e6, burn * 2)) });
    if (c.debt > 0 && c.cash > c.debt * 3) D({ t: 'repay', v: c.debt });
    if (focus === 'foundry' && yfNow >= 1987 && S.fab.lines >= 2) {
      if (S.foundry?.bizModel !== 'foundry') D({t:'bizModel',mode:'foundry'});
      const reserve = Math.floor(S.fab.lines * .4);
      if (S.foundry?.leasedOutLines !== reserve) D({t:'leaseLines',n:reserve});
    }
  };
}
