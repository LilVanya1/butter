import { tenderCapacity } from '../production/alloc';
import { clampLines } from '../production/alloc';
import { CONTRACT_ARCHIVE_LIMIT } from '../../data/contracts';
import type { ActiveContract, ContractBidInput } from '../../types/contracts';
import type { GameState, Product, Project } from '../../types/state';
import { spend, credit } from '../economy/spend';
import { clamp } from '../math';
import { planDesign, startDesign } from '../projects/actions';
import { news } from '../tick/news';
import { fmtMoney, fmtNum } from '../format';
import { eligibleProductsForTender, eligibleProjectsForTender, evaluateBid, isExclusiveContractKind, resolveBidTargetEval, twinProject } from './eval';
import { ensureClient, initContracts, nextContractId } from './init';
import { attachProduct, swapContractChip } from './bind';
import { costPlusPrice, snapBid } from './pricing';

function archiveContract(S: GameState, c: ActiveContract): void {
  const cs = initContracts(S);
  cs.active = cs.active.filter((x) => x.id !== c.id);
  c.closedDay = S.day;
  cs.history.unshift(c);
  if (cs.history.length > CONTRACT_ARCHIVE_LIMIT) cs.history.length = CONTRACT_ARCHIVE_LIMIT;
}

export function grantSecondSource(S: GameState, c: ActiveContract, prod: Product): void {
  if (c.kind !== 'second_source' || c.secondSourceGranted) return;
  const rid = c.secondSourceRival || 'amb';
  const r = S.rivals.find((x) => x.id === rid && !x.dead);
  c.secondSourceGranted = true;
  if (!r) return;
  r.products.push({
    name: `${r.prefix || 'AM'} ${prod.name}-2S`,
    seg: {},
    mainSeg: 'mid',
    perf: prod.perf * 0.96,
    price: Math.max(prod.unitCost * 1.15, prod.price * 0.92),
    unitCost: prod.unitCost,
    fullCost: prod.unitCost * 1.1,
    power: prod.power,
    temp: prod.temp,
    launch: S.day,
    sold: 0,
    node: prod.spec.node,
  });
  r.cash += 5_000_000;
  news(S, 'contract_second_source', { rival: r.name, chip: prod.name }, 'info');
}

export function contractOnLaunch(S: GameState, p: Project, prod: Product): void {
  // Only contracts awarded to THIS project in the negotiation modal. A derivative must not inherit
  // the parent's contractId / status, and must not steal the parent's binding.
  const cs = initContracts(S);
  const bound = cs.active.filter((x) => x.status === 'active' && x.projectId === p.id);
  if (!bound.length) return;
  prod.contractId = bound[0].id;
  for (const c of bound) {
    c.productId = prod.id;
    if (isExclusiveContractKind(c.kind)) prod.status = 'contract';
    if (c.kind === 'second_source') grantSecondSource(S, c, prod);
  }
}

export function setContractLines(S: GameState, cid: number, v: number): void {
  const cs = initContracts(S);
  const c = cs.active.find((x) => x.id === cid && x.status === 'active');
  if (!c) return;
  // One pool: a pin can never exceed the lines not pinned elsewhere (see production/alloc.ts).
  c.lines = clampLines(S, { kind: 'contract', id: c.id }, v);
}

export function breachContract(S: GameState, cid: number, reason: 'breached' | 'abandoned'): { ok: boolean; penalty: number } {
  const cs = initContracts(S);
  const c = cs.active.find((x) => x.id === cid && x.status === 'active');
  if (!c) return { ok: false, penalty: 0 };
  const undeliveredRatio = Math.max(0.2, 1 - c.unitsDelivered / Math.max(1, c.unitsTotal));
  const breachFee = c.unitsTotal * c.unitPrice * 0.08 * undeliveredRatio * (c.strictSla ? 1.5 : 1);
  const penalty = Math.round(c.nrePaid + breachFee);
  spend(S, 'contract_penalty', penalty);
  const cl = ensureClient(S, c.clientId, c.clientName);
  cl.rep = clamp(cl.rep - (c.strictSla ? 35 : 25), 0, 100);
  cl.failed++;
  c.status = reason;
  if (c.productId !== undefined) {
    const prod = S.products.find((x) => x.id === c.productId);
    if (prod) {
      const stillBound = cs.active.find((x) => x.status === 'active' && x.id !== c.id && x.productId === prod.id);
      if (!stillBound) {
        prod.contractId = undefined;
        if (prod.status === 'contract') {
          const custom = c.kind === 'exclusive' || c.kind === 'semi_custom';
          prod.status = custom ? 'disc' : 'sale';
          prod.noSaleDays = 0;
          if (custom && prod.stock > 0) prod.retailHold = true;
        }
      } else prod.contractId = stillBound.id;
    }
  }
  if (c.projectId !== undefined) {
    const proj = S.projects.find((x) => x.id === c.projectId);
    if (proj) {
      const stillBound = cs.active.find((x) => x.status === 'active' && x.id !== c.id && x.projectId === proj.id);
      proj.contractId = stillBound ? stillBound.id : undefined;
    }
  }
  archiveContract(S, c);
  news(S, 'contract_breach', { client: c.clientName, title: c.titleEn, titleRu: c.titleRu, cost: fmtMoney(penalty) }, 'bad');
  return { ok: true, penalty };
}

export function abandonContract(S: GameState, cid: number): { ok: boolean; reason?: string; penalty?: number } {
  const res = breachContract(S, cid, 'abandoned');
  return res.ok ? { ok: true, penalty: res.penalty } : { ok: false, reason: 'notFound' };
}

export function bidContract(S: GameState, bid: ContractBidInput): { ok: boolean; reason?: string; won?: boolean; contractId?: number } {
  const cs = initContracts(S);
  const tender = cs.tenders.find((t) => t.id === bid.tenderId);
  if (!tender || tender.status !== 'open') return { ok: false, reason: 'tenderClosed' };

  if (bid.targetType === 'product') {
    const p = eligibleProductsForTender(S, tender).find((x) => x.id === bid.targetId);
    if (!p) return { ok: false, reason: 'badTarget' };
  } else if (bid.targetType === 'project') {
    const pr = eligibleProjectsForTender(S, tender).find((x) => x.id === bid.targetId);
    if (!pr) return { ok: false, reason: 'badTarget' };
  } else if (!bid.spec) {
    return { ok: false, reason: 'badTarget' };
  }

  // T-28 (audit 058 #8): a «draft» bid whose design is already a running project binds that project, no clone.
  if (bid.targetType === 'new' && bid.spec) {
    const twin = twinProject(S, tender, bid.spec);
    if (twin) bid = { ...bid, targetType: 'project', targetId: twin.id, spec: undefined };
  }
  let spec = resolveBidTargetEval(S, bid).spec;
  let evalRes = resolveBidTargetEval(S, bid).evalRes;
  if (bid.targetType === 'new' && bid.spec) {
    spec = JSON.parse(JSON.stringify(bid.spec)) as typeof bid.spec;
    evalRes = planDesign(S, spec);
  }
  if (!spec || !evalRes) return { ok: false, reason: 'badTarget' };

  const scored = evaluateBid(S, tender, spec, evalRes, bid);
  if (scored.repBlocked) return { ok: false, reason: 'clientRep' };
  if (!scored.fits.ok) return { ok: false, reason: scored.fits.reasons[0] };
  // T-28 (audit 058 #9): a contract the company could not make even on twice its lines is refused before the award.
  if (tenderCapacity(S, tender.unitsTotal, tender.durationDays, evalRes).level === 'block') return { ok: false, reason: 'capacity' };

  if (!scored.wins) {
    tender.status = 'awarded_rival';
    tender.winnerName = scored.bestRival || 'Competitor';
    tender.winnerChip = scored.bestChipName;
    const cl = ensureClient(S, tender.clientId, tender.clientName);
    cl.rep = clamp(cl.rep - 2, 0, 100);
    news(S, 'contract_lost', {
      client: tender.clientName, title: tender.titleEn, titleRu: tender.titleRu,
      rival: scored.bestChipName ? `${tender.winnerName} (${scored.bestChipName})` : tender.winnerName,
    }, 'warn');
    return { ok: true, won: false };
  }

  const cl = ensureClient(S, tender.clientId, tender.clientName);
  const unitPrice = tender.kind === 'cost_plus'
    ? Math.round(costPlusPrice(tender, evalRes.unitCost) * 100) / 100
    : snapBid(S, tender, bid.unitPrice);
  const nreShare = bid.targetType === 'product' ? 0 : clamp(Number.isFinite(bid.nreShare) ? bid.nreShare : 0, 0, tender.maxNreShare);
  // NRE pays for design work still to do: a project that is already 80 % done only gets 20 % of its cost funded.
  const bp = bid.targetType === 'project' ? S.projects.find((x) => x.id === bid.targetId) : undefined;
  const projLeft = bp ? clamp(1 - bp.progress / Math.max(1, bp.days), 0, 1) : 1;
  const nreTotal = Math.round(evalRes.rdCost * nreShare * projLeft);

  let projectId: number | undefined;
  let productId: number | undefined;

  if (bid.targetType === 'new') {
    credit(S, 'nre', nreTotal);
    const dRes = startDesign(S, spec);
    if (!dRes.ok || !dRes.project) {
      credit(S, 'nre', -nreTotal);
      return { ok: false, reason: dRes.reason || 'design' };
    }
    projectId = dRes.project.id;
  } else if (bid.targetType === 'project' && bid.targetId !== undefined) {
    projectId = bid.targetId;
    credit(S, 'nre', nreTotal);
  } else if (bid.targetType === 'product' && bid.targetId !== undefined) {
    productId = bid.targetId;
  }

  if (nreTotal > 0) S.month.income.sales += 0; // Cash funded upfront as NRE advance (clamped on breach)

  const cid = nextContractId(S);
  const devDeadlineDay = productId !== undefined ? S.day : S.day + tender.devDays;
  const active: ActiveContract = {
    id: cid,
    tenderId: tender.id,
    templateId: tender.templateId,
    clientId: tender.clientId,
    clientName: tender.clientName,
    kind: tender.kind,
    titleRu: tender.titleRu,
    titleEn: tender.titleEn,
    req: { ...tender.req },
    signedDay: S.day,
    devDeadlineDay,
    endDay: devDeadlineDay + tender.durationDays,
    durationDays: tender.durationDays,
    unitsTotal: tender.unitsTotal,
    unitsDelivered: 0,
    unitPrice,
    costPlusMargin: tender.costPlusMargin,
    refPrice: tender.refPrice,
    priceDown: tender.priceDown,
    qualCost: tender.qualCost,
    nreTotal,
    nrePaid: nreTotal,
    strictSla: !!bid.strictSla,
    productId,
    projectId,
    secondSourceRival: tender.secondSourceRival,
    lateDays: 0,
    lines: 0,
    status: 'active',
  };

  if (projectId !== undefined) {
    const pr = S.projects.find((x) => x.id === projectId);
    if (pr) pr.contractId = cid;
  }
  tender.status = 'awarded_player';
  tender.winnerName = S.company.name;
  cl.won++;
  cl.rep = clamp(cl.rep + 4, 0, 100);
  cs.active.push(active);
  // Attach after the contract is on the active list so warehouse shipping sees it.
  if (productId !== undefined) {
    const pd = S.products.find((x) => x.id === productId);
    if (pd) {
      attachProduct(S, active, pd);
      if (active.kind === 'second_source') grantSecondSource(S, active, pd);
    }
  }
  news(S, 'contract_won', { client: tender.clientName, title: tender.titleEn, titleRu: tender.titleRu, units: fmtNum(tender.unitsTotal) }, 'good');
  return { ok: true, won: true, contractId: cid };
}

export function rebindContractChip(S: GameState, cid: number, productId: number): { ok: boolean; reason?: string } {
  const r = swapContractChip(S, cid, productId);
  if (!r.ok) return r;
  const c = (S.contracts?.active || []).find((x) => x.id === cid && x.status === 'active');
  const pd = c?.productId !== undefined ? S.products.find((x) => x.id === c.productId) : undefined;
  if (c && pd && c.kind === 'second_source') grantSecondSource(S, c, pd);
  return r;
}
