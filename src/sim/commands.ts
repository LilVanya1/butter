// 0.0.2b: command log (event sourcing). Every player action goes through dispatch(): the command is applied
// with the existing action functions and appended to S.log. replay() rebuilds a game from S.setup + S.log.
import { NODES } from '../data/nodes';
import { futureDay } from './calendar';
import { MAX_MODEL_NAME } from './series/naming';
import { addGrade } from './production/grades';
import { portfolio, schedule } from './products/lifecycle';
import type { Command } from '../types/commands';
import type { GameState, GameSetup, LogEntry } from '../types/state';
import { cancelResearch, licenseTech, moveResearch, queueResearch, setRdBudget, setStaff, startResearch, unqueueResearch } from './research/actions';
import { startDesign, setInvest, cancelProject } from './projects/actions';
import { setPrice, setLines, discontinue, resume, deleteProduct } from './products/actions';
import { startCampaign } from './marketing/actions';
import { expandFab, sellFab } from './factory/actions';
import { refit } from './factory/refit';
import { takeLoan, repayLoan, refinance } from './finance/actions';
import { licenseX86 } from './x86/player';
import { newGame } from './tick/new-game';
import { step } from './tick/day';
import { resolveIncident, unlock } from './achievements';
import { abandonContract, bidContract, breachContract, rebindContractChip, setContractLines } from './contracts/actions';
import { leaseLines, orderFoundry, sellAllFabs, setBizModel, setFoundryPartner, toggleIpLicensing } from './foundry/actions';
import { buildChipset, createSocket, patchMicrocode, setCoopMdf, setSdkBudget } from './platform/actions';
import { resolveRegulator } from './regulators/actions';
import {
  archiveSeries, createLineup, createSeries, moveProductSeries, renameBrand, renameLineup, renameProduct, renameSeries, updateSeriesTemplate,
} from './series/actions';

export type CmdResult = { ok: boolean; reason?: string; [k: string]: unknown };

function apply(S: GameState, c: Command): CmdResult {
  switch (c.t) {
    case 'research': return startResearch(S, c.cat, c.id);
    case 'rdBudget': setRdBudget(S, c.v); return { ok: true };
    case 'rqueue': return { ok: queueResearch(S, c.cat, c.id) };
    case 'runqueue': unqueueResearch(S, c.cat, c.id); return { ok: true };
    case 'rmove': moveResearch(S, c.cat, c.id, c.d); return { ok: true };
    case 'rcancel': return { ok: cancelResearch(S, c.cat, c.id) };
    case 'staff':
      // Old logs store non-finite targets as null. They only changed auto staffing.
      if (c.v != null && !Number.isFinite(c.v)) return { ok: false };
      setStaff(S, c.v ?? undefined, c.auto);
      return { ok: true };
    case 'license': return licenseTech(S, c.cat, c.id);
    case 'design': return startDesign(S, c.spec);
    case 'invest': setInvest(S, c.pid, c.v); return { ok: true };
    case 'cancel':
      if (!S.projects.some(p => p.id === c.pid)) return { ok: false, reason: 'notFound' };
      // a contract waiting for this design is breached now, not silently on the next day
      (S.contracts?.active || []).filter((x) => x.status === 'active' && x.projectId === c.pid && x.productId === undefined)
        .forEach((x) => breachContract(S, x.id, 'breached'));
      cancelProject(S, c.pid);
      return { ok: true };
    case 'tutorial': {
      if (!['reset','next','skip'].includes(c.action)) return {ok:false};
      const step=c.action==='reset'?0:(S.tutorial?.step??0)+Number(c.action==='next');
      S.tutorial={step,done:step>=4,skipped:c.action==='skip'};
      return {ok:true};
    }
    case 'roadmap.remove': {
      const index = S.seriesPlan?.findIndex(x => x.id === c.id) ?? -1;
      if (!S.seriesPlan || index < 0) return { ok: false, reason: 'notFound' };
      S.seriesPlan.splice(index, 1);
      return { ok: true };
    }
    case 'roadmap': {
      const name = typeof c.name === 'string' ? c.name.trim() : '';
      if (!S.series?.some(s => s.id === c.seriesId && !s.archived && !s.system) ||
          !futureDay(c.date, S.day) || !name || name.length > MAX_MODEL_NAME ||
          (c.node !== undefined && !NODES.some(n => n.id === c.node)) ||
          (c.note !== undefined && (typeof c.note !== 'string' || c.note.length > 256)) ||
          (c.targetMhz !== undefined && (!Number.isFinite(c.targetMhz) || c.targetMhz < 0.01 || c.targetMhz > 1e5))) {
        return { ok: false, reason: 'invalidMilestone' };
      }
      if (S.seriesPlan?.some(x => !x.done && x.seriesId === c.seriesId && x.name.toLowerCase() === name.toLowerCase()))
        return { ok: false, reason: 'nameDup' };
      (S.seriesPlan ??= []).push({ id: S.nextId++, seriesId: c.seriesId, date: c.date, name, node: c.node, targetMhz: c.targetMhz, note: c.note });
      return { ok: true };
    }
    case 'grade': return addGrade(S,c.pid,c.freq,c.price);
    case 'schedule': return schedule(S,c);
    case 'portfolio': return portfolio(S, c);
    case 'price': {
      if (!setPrice(S, c.pid, c.v)) return {ok:false};
      delete S.products.find(p => p.id === c.pid)!.marginTarget;
      return {ok:true};
    }
    case 'lines': setLines(S, c.pid, c.v); return { ok: true };
    case 'disc': discontinue(S, c.pid); return { ok: true };
    case 'resume': resume(S, c.pid); return { ok: true };
    case 'delete': return deleteProduct(S, c.pid);
    case 'campaign': return startCampaign(S, c.id);
    case 'expand': return expandFab(S, c.n, c.revision);
    case 'refit': return refit(S, c);
    case 'sell': return sellFab(S, c.n);
    case 'loan': return takeLoan(S, c.v);
    case 'repay': return repayLoan(S, c.v);
    case 'refinance': return refinance(S);
    case 'x86': return licenseX86(S);
    case 'endless': S.endless = true; unlock(S, 'endless'); return { ok: true };
    case 'incident': return resolveIncident(S, c.c);
    case 'bidContract': return bidContract(S, c.bid);
    case 'abandonContract': return abandonContract(S, c.cid);
    case 'contractLines': setContractLines(S, c.cid, c.v); return { ok: true };
    case 'contractChip': return rebindContractChip(S, c.cid, c.productId);
    case 'sdkBudget': setSdkBudget(S, c.v); return { ok: true };
    case 'coopMdf': return setCoopMdf(S, c.on);
    case 'newSocket': return createSocket(S, c.name);
    case 'buildChipset': return buildChipset(S, c.sid);
    case 'patchMicrocode': return patchMicrocode(S, c.pid);
    case 'bizModel': return setBizModel(S, c.mode);
    case 'sellAllFabs': return sellAllFabs(S);
    case 'foundryPartner': return setFoundryPartner(S, c.partner);
    case 'orderFoundry': return orderFoundry(S, c.n);
    case 'leaseLines': return leaseLines(S, c.n);
    case 'publishIp': return toggleIpLicensing(S, c.on);
    case 'regulator': return resolveRegulator(S, c.c);
    case 'series.create': return createSeries(S, c);
    case 'series.rename': return renameSeries(S, c.id, c.name, c.retitleModels);
    case 'series.template': return updateSeriesTemplate(S, c.id, c);
    case 'series.archive': return archiveSeries(S, c.id, c.archived);
    case 'lineup.create': return createLineup(S, c.name);
    case 'lineup.rename': return renameLineup(S, c.id, c.name);
    case 'brand.rename': return renameBrand(S, c.name);
    case 'brand.logo': {
      const { logo } = c;
      if (!logo || !['type', 'geometry', 'image'].includes(logo.mode ?? '') ||
          ![logo.h, logo.s, logo.l].every(Number.isFinite) ||
          typeof logo.shape !== 'string' || logo.shape.length > 16 ||
          ![logo.primary, logo.secondary].every(v => v === undefined || /^#[0-9a-f]{6}$/i.test(v)) ||
          (logo.initials?.length ?? 0) > 6 || (logo.word?.length ?? 0) > 56 ||
          (logo.mode === 'image' ? !logo.png || logo.png.length > 33000 ||
            !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(logo.png) : logo.png !== undefined))
        return { ok: false };
      S.company.logo = { ...logo };
      return { ok: true };
    }
    case 'product.rename': return renameProduct(S, c.id, c.name);
    case 'product.moveSeries': return moveProductSeries(S, c.id, c.seriesId);
  }
}

const SETTERS: Partial<Record<Command['t'], true>> = { rdBudget: true, invest: true, price: true, lines: true, contractLines: true, sdkBudget: true };
function sameTarget(a: Command, b: Command): boolean {
  return (a as { pid?: number }).pid === (b as { pid?: number }).pid && (a as { cid?: number }).cid === (b as { cid?: number }).cid;
}

/** Only accepted commands enter the replay log. */
export function dispatch(S: GameState, c: Command): CmdResult {
  const copy = JSON.parse(JSON.stringify(c)) as Command;
  const r = apply(S, c);
  if (r.ok) {
    S.log ??= [];
    // Slider drags send many commands on the same day; for idempotent setters only the last value matters.
    const last = S.log[S.log.length - 1];
    if (last && last.d === S.day && SETTERS[c.t] && last.c.t === c.t && sameTarget(last.c, copy)) S.log[S.log.length - 1] = { d: S.day, c: copy };
    else S.log.push({ d: S.day, c: copy });
  }
  return r;
}

export function canReplay(S: GameState): boolean {
  return !!S.setup && !!S.log && !S.logFrom;
}

/** Rebuild a game from its setup and command log, stepping day by day up to `untilDay` (default: last command). */
export function replay(setup: GameSetup, log: LogEntry[], untilDay?: number): GameState {
  const S = newGame({
    ...setup, economy: setup.economy ?? 1, rivalCosts: !!setup.rivalCosts, marketRules: setup.marketRules ?? 1,
  });
  for (const e of log) {
    if (e.d > S.day) step(S, e.d - S.day);
    if (S.gameOver && !S.endless && e.c.t !== 'endless') break;
    dispatch(S, JSON.parse(JSON.stringify(e.c)) as Command);
  }
  if (untilDay !== undefined && untilDay > S.day) step(S, untilDay - S.day);
  return S;
}

const NAMES: Record<Command['t'], string> = {
  refinance: 'reliefTitle',
  refit: 'toolRefit',
  research: 'cmd_research', rdBudget: 'cmd_rdBudget', rqueue: 'cmd_rqueue', runqueue: 'cmd_runqueue', rmove: 'cmd_rmove', rcancel: 'cmd_rcancel', staff: 'cmd_staff', license: 'cmd_license', design: 'cmd_design', invest: 'cmd_invest', cancel: 'cmd_cancel',
  tutorial:'guide',
  roadmap:'planSeries', 'roadmap.remove':'removeMilestone',
  grade:'gradeAdd',
  schedule:'lifePlan',
  portfolio:'portfolio',
  price: 'cmd_price', lines: 'cmd_lines', disc: 'cmd_disc', resume: 'cmd_resume', delete: 'cmd_delete', campaign: 'cmd_campaign',
  expand: 'cmd_expand', sell: 'cmd_sell', loan: 'cmd_loan', repay: 'cmd_repay', x86: 'cmd_x86', endless: 'cmd_endless', incident: 'cmd_incident',
  bidContract: 'cmd_bidContract', abandonContract: 'cmd_abandonContract', contractLines: 'cmd_contractLines', contractChip: 'cmd_contractChip',
  sdkBudget: 'cmd_sdkBudget', coopMdf: 'cmd_coopMdf', newSocket: 'cmd_newSocket', buildChipset: 'cmd_buildChipset', patchMicrocode: 'cmd_patchMicrocode',
  bizModel: 'cmd_bizModel', sellAllFabs: 'cmd_sellAllFabs', foundryPartner: 'cmd_foundryPartner',
  orderFoundry: 'cmd_orderFoundry', leaseLines: 'cmd_leaseLines', publishIp: 'cmd_publishIp', regulator: 'cmd_regulator',
  'series.create': 'cmd_seriesCreate', 'series.rename': 'cmd_seriesRename', 'series.template': 'cmd_seriesTemplate', 'series.archive': 'cmd_seriesArchive',
  'lineup.create': 'cmd_lineupCreate', 'lineup.rename': 'cmd_lineupRename', 'brand.rename': 'cmd_brandRename',
  'product.rename': 'cmd_productRename', 'product.moveSeries': 'cmd_productMoveSeries', 'brand.logo': 'logo',
};
export function commandKey(c: Command): string {
  return NAMES[c.t];
}
