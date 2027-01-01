import type { AiDecisionInput } from "@netgrid/shared";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { corpNextTurnScoreContinuationProjects } from "../corp/score/score-project-signals";
import { assessCorpExactIceRezAgainstScoreReserves } from "../corp/defense/corp-defense-score-reserve";
import { corpCurrentRunAgendaExposure } from "../corp/defense/corp-server-protection-reserve";
import { corpCurrentRunAccessServerId } from "../corp/defense/corp-central-defense-facts-adapter";
import {
  projectExactCorpIceRezRoute,
  readExactInstalledCorpIceRezQuote,
} from "../runtime/corp-exact-ice-rez-route";
import { scoringTurns } from "./corp-score-schedule";
import { restrictedRezSource } from "../corp/score/score-alternatives";

// The simulator can retain only the projects priced at this exact ICE offer.
export function compareBinaryIceOffer(input: AiDecisionInput) {
  const v = input.playerView,
    legal = input.legalActions;
  const offers = legal.filter((a) => a.type === "rez_ice");
  if (input.side !== "corp" || !offers.length) return;
  const open = (reason: string) => ({ status: "open" as const, reason });
  const run = v.run;
  const passes = legal.filter((a) => a.type === "decline_rez");
  if (!run || offers.length !== 1 || passes.length !== 1 || legal.length !== 2)
    return open("not_binary");
  const offer = offers[0]!;
  if (
    v.side !== "corp" ||
    legal.some(
      (a) => a.side !== "corp" || a.expiresAtStateVersion !== v.stateVersion,
    )
  )
    return open("binding");
  const server = run.attackedServerId;
  const ice = v.servers
    .find((s) => s.id === server)
    ?.ice.find((c) => c.instanceId === offer.source);
  const target = corpCurrentRunAccessServerId(input);
  if (!ice?.known || !ice.definitionId || !target) return open("target");
  const params = { input, sourceCard: ice, targetServerId: server };
  const candidates = buildActionSemanticCandidates({
    legalActions: legal,
    observerSide: "corp",
    stateVersion: v.stateVersion,
    projectionMode: "basic_semantics",
    visibleSourceDefinitionsByInstanceId: {
      [ice.instanceId]: ice.definitionId,
    },
  });
  const candidate = candidates.find((c) => c.actionId === offer.actionId);
  if (!candidate) return open("missing_candidate");
  const price = readExactInstalledCorpIceRezQuote({ ...params, candidate });
  if (
    !price ||
    price.quote.mandatoryAdditionalCosts.agendaPoints ||
    offer.corpIceRezPaymentQuote ||
    offer.corpRezStateCostQuote ||
    restrictedRezSource(v) ||
    price.totalRezCredits > v.own.credits ||
    v.own.corpEndTurnCreditObligation?.creditsDue
  )
    return open("nonstandard_payment");
  const route = projectExactCorpIceRezRoute({ ...params, candidate });
  if (
    route?.immediateCorpCreditGain ||
    (route && route.totalRezCredits !== price.totalRezCredits)
  )
    return open("other_cash_flow");
  // Reconstruct only the published continuation claims. Resident plan IDs
  // and any intervening choices are deliberately not reconstructed here.
  const projects = corpNextTurnScoreContinuationProjects(input, candidates);
  const reserve =
    route &&
    assessCorpExactIceRezAgainstScoreReserves({
      input,
      route,
      scoreProjects: projects,
    });
  const exposure = corpCurrentRunAgendaExposure(input, server);
  const turns = v.own.corpFutureFlexibleClicks,
    draws = scoringTurns(v);
  if (!turns || draws === undefined) return open("budget");
  return {
    status: "comparable" as const,
    server,
    target,
    ice,
    price,
    run,
    projects,
    reserve,
    exposure,
    turns,
    draws,
    route,
    passId: passes[0]!.actionId,
  };
}
