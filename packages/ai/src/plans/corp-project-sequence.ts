import type { AiDecisionInputWithDeckCapabilities } from "../runtime/ai-decision-input-types";
import { corpFundedScoreProtectionCertifiesBinding } from "../runtime/corp-funded-score-protection";
import {
  readCorpProtectionHorizon,
  protectionSupportsWindow,
  type CorpProtectionHorizon,
} from "./corp-protection-horizon";
import { actionClickCost } from "../runtime/action-cost";
import type { CorpFundingOrder } from "./corp-funding-orders";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import { readScoreInstallTiming } from "./corp-score-install-timing";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import {
  compareTurnLinePriorities,
  type TurnRemainderSearchResult,
} from "./turn-remainder-search";

// Simulator evidence of the preceding delegation, not a second commitment.
// No price, predicted protection or action for the next window is carried.
export type CorpScoreHandoff = Readonly<{
  index: number;
  version: number;
  turn: number;
  root: string;
  project: string;
  agenda: string;
  ice: string;
  fort: string;
  action: string;
}>;

export function compareCorpScoreFollowUp(
  input: AiDecisionInputWithDeckCapabilities,
  prior: CorpScoreHandoff,
  search: TurnRemainderSearchResult,
  heads: readonly TurnPlanningHeadCandidate[],
  funding: ReadonlyMap<string, CorpFundingOrder>,
  projects: readonly CorpScoreProjectSignal[],
  committed: boolean,
  withHorizon: boolean,
) {
  const v = input.playerView,
    seen = input.observedTurnPlanAction;
  if (
    input.side !== "corp" ||
    v.pendingChoice ||
    v.timingPoint !== "corp_action.main" ||
    prior.index + 1 !== input.actionNumber ||
    prior.version + 1 !== v.stateVersion ||
    v.turnSerial !== prior.turn ||
    seen?.actionId !== prior.action ||
    seen.source !== prior.ice ||
    seen.matchId !== input.matchId ||
    seen.side !== input.side ||
    seen.actionType !== "install_card" ||
    seen.stateVersionBefore !== prior.version ||
    seen.stateVersionAfter !== v.stateVersion
  )
    throw Error("corp_project:sequence_receipt");
  const base = search.lines.find((l) => l.lineId === search.selectedLineId);
  const headFor = (id: string | undefined) =>
    heads.find((h) => h.candidateId === id);
  const first = headFor(base?.steps[0]?.candidateId);
  if (!first || !base) throw Error("corp_project:sequence_search");
  const sites = v.servers.filter((s) =>
    s.ice.some((c) => c.instanceId === prior.ice),
  );
  const fort = sites[0]?.id;
  if (
    sites.length !== 1 ||
    !fort ||
    (prior.fort !== "new_remote" && fort !== prior.fort)
  )
    throw Error("corp_project:sequence_fort");
  const matches = projects.filter((p) => p.projectId === prior.project);
  const p = matches[0];
  if (
    matches.length > 1 ||
    (p && (p.serverId !== fort || p.agendaInstanceId !== prior.agenda))
  )
    throw Error("corp_project:sequence_identity");
  const result = (
    reason: string,
    chosen = first,
    line = base,
    costs?: {
      requiredNow: number;
      availableNow: number;
      afterIncome: number;
      nextClicks: number;
      installCredits: number;
      rezCredits: number;
      conversionCredits: number;
      income: number;
    },
    protectionHorizon?: CorpProtectionHorizon,
  ) => ({
    lineId: line.lineId,
    receipt: {
      prior,
      fort,
      reference: first.candidateId,
      selected: chosen.candidateId,
      action: chosen.currentBinding.actionId,
      priority: first.priorityClass,
      reason,
      costs,
      ...(protectionHorizon ? { protectionHorizon } : {}),
    },
  });
  if (committed) return result("committed");
  if (
    base.priorityClass !== "P4" ||
    first.priorityClass !== "P4" ||
    base.priorityCoverage.violatedObligationIds.length ||
    v.own.corpEndTurnCreditObligation?.creditsDue ||
    v.own.installRezOnlyCredits
  )
    return result("protected_priority");
  if (
    !p?.conversion?.residentParent ||
    !p.feasible ||
    p.phase !== "install_agenda"
  )
    return result("project_unavailable");
  const offer = readScoreInstallTiming(input, p);
  const need = p.protectionNeed;
  if (
    !offer ||
    !need ||
    !corpFundedScoreProtectionCertifiesBinding({
      need,
      expectedParentProjectId: p.projectId,
      expectedTargetServerId: fort,
      observedAtStateVersion: v.stateVersion,
    })
  )
    return result("no_funded_route");
  const protection = need.agendaInstallProtection;
  if (!protection) return result("unknown_protection");
  if (
    protection.observedAtStateVersion !== v.stateVersion ||
    protection.actionId !== offer.install
  )
    throw Error("corp_project:sequence_quote");
  const a = protection.assessment;
  if (
    a.knowledge !== "known" ||
    a.rezSearchIncomplete ||
    !a.fundedProtection ||
    !a.preservesScoreCreditReserve ||
    !a.preservesHardClickReserve ||
    !a.protection.protectsScore ||
    a.protection.runnerAccessSuccessProbability.numerator !== 0 ||
    a.totalScoreReserveCredits < p.conversion.remainingScoreCredits
  )
    return result("protection_changed");
  const match = (h: TurnPlanningHeadCandidate) =>
    h.moduleId === "corp.score_agenda" &&
    h.rootPlanInstanceId === prior.root &&
    h.rootPlanDedupeKey === prior.project &&
    h.invocation.sourceCardInstanceId === prior.agenda &&
    h.currentBinding.actionId === offer.install &&
    h.currentBinding.stateVersion === v.stateVersion;
  if (match(first)) return result("already_selected");
  const order = funding.get(first.candidateId);
  if (first.moduleId !== "corp.economy" || order?.kind !== "income")
    return result("other_purpose");
  const income = input.legalActions.find(
    (x) => x.actionId === first.currentBinding.actionId,
  );
  if (
    !income ||
    income.expiresAtStateVersion !== v.stateVersion ||
    first.currentBinding.stateVersion !== v.stateVersion ||
    order.balance !== v.own.credits + order.gain
  )
    throw Error("corp_project:sequence_income");
  const candidates = search.lines.flatMap((line) => {
    const h = headFor(line.steps[0]?.candidateId);
    if (
      h?.moduleId === "corp.score_agenda" &&
      h.priorityClass === "P4" &&
      compareTurnLinePriorities(base, line) === 0 &&
      input.legalActions.some(
        (x) =>
          x.actionId === h.currentBinding.actionId && x.type === "advance_card",
      )
    )
      throw Error("corp_project:third_purpose");
    if (
      !h ||
      !match(h) ||
      h.priorityClass !== "P4" ||
      line.priorityClass !== "P4" ||
      compareTurnLinePriorities(base, line) !== 0 ||
      line.priorityCoverage.violatedObligationIds.length ||
      !base.priorityCoverage.satisfiedObligationIds.every((id) =>
        line.priorityCoverage.satisfiedObligationIds.includes(id),
      )
    )
      return [];
    return [{ h, line }];
  });
  const next = candidates[0];
  if (!next) return result("no_equal_offer");
  const t = offer.timing;
  const requiredNow = Math.max(0, t.advancesRequired - t.guaranteedNext);
  const free = v.own.clicks - t.agendaClicks - a.hardClickReserve;
  const availableNow = Math.min(t.maximumNow, free);
  const afterIncome = free - actionClickCost(income);
  const costs = {
    requiredNow,
    availableNow,
    afterIncome,
    nextClicks: t.guaranteedNext,
    installCredits: t.agendaCredits,
    rezCredits: a.totalSelectedRezCost,
    conversionCredits: p.conversion.remainingScoreCredits,
    income: order.gain,
  };
  if (requiredNow > availableNow || afterIncome >= requiredNow)
    return result("no_expiring_window", first, base, costs);
  const horizon = withHorizon
    ? readCorpProtectionHorizon(input, p, false)
    : undefined;
  if (horizon && !protectionSupportsWindow(horizon))
    return result(
      "unconfirmed_protection_duration",
      first,
      base,
      costs,
      horizon,
    );
  return result("keep_protected_window", next.h, next.line, costs, horizon);
}
