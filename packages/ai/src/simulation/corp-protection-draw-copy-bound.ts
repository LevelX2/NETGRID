import { minimumCorpIceInstallCredits } from "@netgrid/engine";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { exactCostDimension } from "../runtime/action-cost";
import type { CorpFundedRemoteAccessRiskNeed } from "../runtime/corp-funded-score-protection";
import { corpScoreDefenseEffectSuitableIceDensity } from "../runtime/corp-economy/corp-score-defense-draw-density";
import { explainCreditVsProtectionDraw } from "./corp-credit-vs-protection-draw";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";

type Frame = CorpStrategyBatch["windows"][number];
const schema = "corp-protection-draw-copy-bound-v1";

export function protectionPopulation(
  input: AiDecisionInput,
  need: CorpFundedRemoteAccessRiskNeed,
) {
  const population = knownCorpRdDefinitionCounts(input);
  const fitting = corpScoreDefenseEffectSuitableIceDensity(input, need);
  const ids = [...new Set(fitting.suitableDefinitionIds)];
  const count =
    population && ids.reduce((n, id) => n + (population.get(id) ?? 0), 0);
  return { population, fitting, ids, count };
}

type FundingEnvelope = Readonly<{
  stateVersion: number;
  drawActionId: string;
  protectionNeedId: string;
  fort: CorpFundedRemoteAccessRiskNeed["targetServerId"];
  /** Certified cash ceiling BEFORE the separately preserved credit reserve.
   * Includes alternate payment sources, passive receipts and further clicks.
   * Undefined unless all admissible payment variants are bounded. */
  grossPaymentCeiling: number;
  /** Minimum combined cash-equivalent cost after all legal reductions and
   * alternative payments. Excludes reserve already withheld below. */
  minimumByDefinition: ReadonlyMap<number, number>;
  /** Portion of the score reserve proved separate from the combined price.
   * Overlap/unknown must not be subtracted. Zero is safely optimistic. */
  disjointReserve: number;
}>;

function safe(x: number) {
  return Number.isSafeInteger(x) && x >= 0;
}

function exactBasic(
  action: LegalAction | undefined,
  type: "draw_card" | "gain_credit",
  version: number,
) {
  if (
    !action ||
    action.side !== "corp" ||
    action.source !== "basic_action" ||
    action.type !== type ||
    (type === "gain_credit" && action.payload?.gainCreditsAmount !== 1) ||
    action.timingPoint !== "corp_action.main" ||
    action.expiresAtStateVersion !== version
  )
    return false;
  const click = exactCostDimension(action, "clicks");
  const credits = exactCostDimension(action, "credits");
  return (
    click.status === "known" &&
    click.value === 1 &&
    credits.status === "known" &&
    credits.value === 0
  );
}

function ceiling(
  evidence: FundingEnvelope | undefined,
  version: number,
  actionId: string,
  need: CorpFundedRemoteAccessRiskNeed,
  cash: number,
  freeClicks: number,
) {
  if (
    !evidence ||
    evidence.stateVersion !== version ||
    evidence.drawActionId !== actionId ||
    evidence.protectionNeedId !== need.needId ||
    evidence.fort !== need.targetServerId ||
    !safe(evidence.grossPaymentCeiling) ||
    !safe(evidence.disjointReserve) ||
    evidence.disjointReserve > need.baseline.totalScoreReserveCredits ||
    // A proposed ceiling must not pretend that feasible ordinary +1 clicks
    // are absent; retain one unrestricted click for the actual installation.
    evidence.grossPaymentCeiling < cash + Math.max(0, freeClicks - 1)
  )
    return null;
  return Math.max(0, evidence.grossPaymentCeiling - evidence.disjointReserve);
}

/** Read-only, before-draw diagnosis for the ordinary same-turn installation
 * after exactly one voluntary draw. Neither the actual draw, its order, the
 * selected action nor any projected board from AFTER drawing is an input.
 * The current-board install floor is evidence, not a future complete quote. */
export function explainProtectionDrawCopyBound(
  frame: Frame,
  input: AiDecisionInput,
  need: CorpFundedRemoteAccessRiskNeed,
  evidence?: FundingEnvelope,
) {
  const view = input.playerView,
    version = view.stateVersion;
  if (
    input.side !== "corp" ||
    view.side !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice ||
    need.observedAtStateVersion !== version ||
    need.baseline.knowledge !== "known" ||
    need.baseline.fundedProtection ||
    input.actionNumber !== frame.index ||
    need.baseline.availableCorpCredits !== view.own.credits ||
    need.baseline.availableCorpClicks !== view.own.clicks ||
    need.baseline.hardClickReserve !== need.scoreReserve.hardClickReserve
  )
    return null;
  const pair = explainCreditVsProtectionDraw(frame);
  if (pair.length !== 1 || pair[0]!.version !== version) return null;
  const observation = frame.observation;
  const rows = observation?.draws.filter(
    (d) =>
      d.version === version &&
      d.project === need.parentProjectId &&
      d.need === need.needId &&
      d.fort === need.targetServerId,
  );
  if (rows?.length !== 1) return null;
  const d = rows[0]!,
    { credit, draw } = pair[0]!;
  const choice = frame.domain?.search.strategicChoice;
  const drawSlot =
    choice?.bindings.findIndex((b) => b.action === d.action) ?? -1;
  if (
    drawSlot < 0 ||
    !choice ||
    choice.bindings.length !== 2 ||
    !exactBasic(
      input.legalActions.find((a) => a.actionId === d.action),
      "draw_card",
      version,
    ) ||
    !exactBasic(
      input.legalActions.find(
        (a) => a.actionId === choice.bindings[1 - drawSlot]?.action,
      ),
      "gain_credit",
      version,
    ) ||
    d.remaining !== view.own.stackOrRdCount ||
    d.capacity !== view.own.maxHandSize ||
    d.hand !== view.own.gripOrHq.length ||
    d.clicks !== view.own.clicks ||
    d.hardClicks !== need.scoreReserve.hardClickReserve ||
    d.creditReserve !== need.baseline.totalScoreReserveCredits ||
    credit.availableBefore !== view.own.credits
  )
    return null;

  const { population, fitting, ids, count } = protectionPopulation(input, need);
  const inventory =
    !population ||
    fitting.confidence !== "deck_snapshot" ||
    d.reconciled === null
      ? "unknown"
      : count !== fitting.remainingSuitableIceCount ||
          count !== d.reconciled ||
          count !== d.suitable
        ? "contradictory"
        : "confirmed";
  const fort = need.targetServerId;
  const boardInstallFloor =
    fort === "new_remote"
      ? 0
      : (minimumCorpIceInstallCredits(view, fort) ?? null);
  const knownPaymentCeiling = ceiling(
    evidence,
    version,
    d.action,
    need,
    credit.availableBefore,
    draw.freeClicks,
  );
  const routeScope = "ordinary_same_turn_installation" as const;
  const out = {
    schema,
    version,
    routeScope,
    credit,
    budget: {
      freeClicksAfterDraw: draw.freeClicks,
      handBefore: d.hand,
      handLimit: d.capacity,
      handAfterDraw: d.hand + d.net,
      creditAfterOrdinaryDrawBeforeOtherEffects: credit.availableBefore,
      currentBoardInstallFloor: boardInstallFloor,
      paymentCeiling: knownPaymentCeiling,
    },
    inventory,
  };
  if (inventory !== "confirmed" || !population)
    return {
      ...out,
      suitableCopies: null,
      excludedLate: null,
      excludedCost: null,
      upperBound: null,
      missing: ["reconciled_suitable_population"] as const,
    };
  let excludedLate = 0,
    excludedCost = 0,
    possible = 0;
  let missingCost = false;
  for (const id of ids) {
    const n = population.get(id) ?? 0;
    if (draw.freeClicks <= 0) {
      // This excludes only the specified normal route, which requires an
      // unreserved installation click. It does not speak to other mechanisms,
      // an extra-turn effect, or a later use of the card.
      excludedLate += n;
      continue;
    }
    const floor = evidence?.minimumByDefinition.get(id);
    if (knownPaymentCeiling !== null && floor !== undefined && safe(floor)) {
      if (floor > knownPaymentCeiling) {
        excludedCost += n;
        continue;
      }
    } else missingCost = true;
    possible += n;
  }
  return {
    ...out,
    suitableCopies: count,
    excludedLate,
    excludedCost,
    upperBound: possible,
    missing: missingCost
      ? (["candidate_bound_install_rez_and_cash_envelope"] as const)
      : [],
  };
}
