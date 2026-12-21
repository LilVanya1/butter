export { newGame } from './tick/new-game';
export { step } from './tick/day';
export { serialize, deserialize, SaveError } from './save/codec';
export {
  saveSlot, loadSlot, slotInfo, deleteSlot, exportSlot, importToSlot, clearAllSlots, loadSettings, saveSettings, autosave, isAutoSlot,
} from './save/storage';
export type { Settings, SlotInfo } from './save/storage';
export { defaultSpec, bestTech, nodeAllowsCache } from './design/defaults';
export { smartDraft, relAtRelease, designBudget, draftName, SMART_TARGET } from './design/smart';
export { evalDesign } from './design/eval';
export { maxFreq } from './design/yield';
export { bestSegment, frontier, frontierChip, segAnchor } from './design/price';
export { startResearch, researchInfo, setRdBudget, archList, stampSpec, bestMem, researchedList, TECH_CATS, TECH_LISTS, techPrereq, techCross, techKey, findTech, royaltyRate, autoStaff, autoStaffCap, queueAffordable } from './research/actions';
export type { ResearchReason, TechItem } from './research/actions';
export { techQuote, etaRange, equipMult, equipShare, allocate, jobSpeed, jobEta, jobFrac, jobTarget, staffNeed, maturity, rnd } from './research/model';
export type { TechQuote } from './research/model';
export { freshTechs } from './projects/actions';
export { startDesign, setInvest, cancelProject, planDesign, isDerivative, nodeAvailable, derivLimit } from './projects/actions';
export { dispatch, replay, canReplay, commandKey } from './commands';
export { appealVec, memLag, featErrors } from './design/features';
export { designSpeed } from './tick/progress';
export { setPrice, setLines, discontinue, resume, deleteProduct, badges, prodById, boundToContract, exclusiveBound, canSellRetail, contractRemaining, repairProductFlags } from './products/actions';
export { startCampaign, campaignCost } from './marketing/actions';
export { expandFab, sellFab, quoteSale } from './factory/actions';
export { quoteFoundry, quoteSpinoff } from './foundry/actions';
export { takeLoan, repayLoan } from './finance/actions';
export { licenseX86, canLicenseX86 } from './x86/player';
export { x86OpenRoute, x86Mult, x86Share, x86Route } from './x86/bonus';
export { valuation, score, loanLimit, monthlyNet, interestRate, labMult, labRef, diff } from './economy/books';
export { lineCost, lineOpex, capacity, waferSize, bestNode } from './economy/fab';
export { bestPrice, optimalPrice, estimateDemand } from './market/price';
export { offers, type Offer } from './market/offers';
export { segDemand, attract, attractParts } from './market/demand';
export { rivalActive, rivalVisible } from './rivals/init';
export { rivalValuation } from './rivals/cost';
export { histStats } from './rivals/hist-model';
export { fmtMoney, fmtNum, fmtPerf, fmtFreq, fmtKB, fmtPct, toNominal } from './format';
export { fmtDate, dateOf, gameYf, gameYear, yearFrac } from './calendar';
export { clamp } from './math';
export { priceBand, bidBand, snapBid, snapBidPrice, priceScoreOf, costPlusPrice, costPlusFee, contractPriceNow, tenderRef } from './contracts/pricing';
export { sameDesign, twinProject, eligibleProductsForTender, eligibleProjectsForTender, evaluateBid, isExclusiveContractKind, specFitsReq, pkgMatchesClass, rivalBenchmark } from './contracts/eval';
export { isFormerCustomChip, formerCustomClient, eligibleSwapProducts, canSwapContractChip, swapContractChip, sameOrBetterChip, swapPriceFactor } from './contracts/bind';
export { lineEconomics, type LineEcon } from './production/auto';
export { linePool, reservedLines, maxLinesFor, lineBudget, perLineGood, contractQuota, contractLineInfo, tenderCapacity, CAPACITY_BLOCK_MULT } from './production/alloc';
export type { TenderCapacity } from './production/alloc';
export { bidContract, setContractLines, abandonContract } from './contracts/actions';
export { ensureClient, initContracts } from './contracts/init';
export { chipRadarAxes, type RadarAxes } from './market/axes';
export { initPlatform, socketById, chipsetCost, createSocket, buildChipset, setSdkBudget, setCoopMdf, patchMicrocode, toolchainMult } from './platform/actions';
export { BIZ_MODEL_FROM, FOUNDRY_PARTNERS, initFoundry, effectiveFoundryLines, fablessWaferMult, isFoundryShortage, setBizModel, sellAllFabs, setFoundryPartner, orderFoundry, leaseLines, toggleIpLicensing } from './foundry/actions';
export { REGULATOR_CHOICES, initRegulators, regulatorsMonthly, resolveRegulator } from './regulators/actions';
export { crisisHoldingMult, hasGlutCrisis, hasSanctionsCrisis, hasShortageCrisis } from '../data/crises';
export { FOUNDERS } from '../data/founders';
export { founderFx } from './founder';
export { CONSUMER_SEGS, satDemandMult, satParts, satScore } from './market/satisfaction';
export { goalsMonthly, goalMet, goalState } from './goals';
export { ERA_GOALS } from '../data/goals';
export type { EraGoal } from '../data/goals';
export {
  MAX_MODEL_NAME, TEMPLATE_PRESETS, TEMPLATE_TOKENS, defaultPresetForYear, normalizeRev, fmtRev, nextRev, splitLegacyRev,
  validateTemplate, renderTemplate, companyMark, coreGeneration, buildTemplateCtx, previewTemplate, modelKey,
  isModelNameTaken, uniqueModelName, nextSeriesModelName, suggestAutoModelName, seriesDisplayYears,
} from './series/naming';
export {
  SERIES_NAME_MAX, LINEUP_NAME_MAX, initSeriesState, seriesById, lineupById, activeSeries, createLineup, renameLineup,
  renameBrand, createSeries, renameSeries, updateSeriesTemplate, archiveSeries, renameProduct, moveProductSeries, migrate6to7,
} from './series/actions';
