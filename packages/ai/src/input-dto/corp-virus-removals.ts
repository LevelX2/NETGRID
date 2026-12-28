import type { AiDecisionInput, CorpVirusRemovalQuote } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import { singleVirusRemovalAbility } from "../actions/corp-virus-hand-mode-facts";
import { corpGeneralCredits } from "../plans/corp-credit-obligation";
import { visibleInstalledRoot } from "../visible-installed-root";

function invalid(): never {
  throw Error("corp_virus_removal_quote_unbound");
}
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;

/** Whitelist the proof, not the Engine's projected commands or future state. */
export function sanitizeCorpVirusRemovals(
  input: Pick<AiDecisionInput, "playerView" | "side" | "legalActions">,
  quotes: readonly CorpVirusRemovalQuote[],
): CorpVirusRemovalQuote[] {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.side !== "corp" ||
    view.activeSide !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice
  )
    invalid();
  const installed = view.servers.flatMap(visibleInstalledRoot);
  const seen = new Set<string>();
  return quotes.map((q) => {
    const {
      stateVersion,
      actionId,
      sourceId,
      abilityId,
      activationCost,
      removals,
      fundingClicks,
      grossAfter,
      effect,
    } = q;
    const source = installed.find(
      (c) => c.instanceId === sourceId && c.known && c.rezzed,
    );
    const action = input.legalActions.find((a) => a.actionId === actionId);
    const ability = singleVirusRemovalAbility(source?.definitionId, abilityId);
    const price = ability?.costs[0];
    const key = JSON.stringify([actionId, sourceId, abilityId]);
    if (
      stateVersion !== view.stateVersion ||
      !actionMatchesCurrentDecision(input, action) ||
      seen.has(key) ||
      !ability ||
      ability.costs.length !== 1 ||
      price?.kind !== "credit" ||
      price.amount !== activationCost ||
      !positive(activationCost) ||
      !positive(removals) ||
      !positive(grossAfter) ||
      !Number.isSafeInteger(fundingClicks) ||
      fundingClicks < 0 ||
      fundingClicks > view.own.clicks ||
      Math.max(0, removals * activationCost - corpGeneralCredits(view.own)) !==
        fundingClicks
    )
      invalid();
    seen.add(key);
    if (fundingClicks > 0) {
      if (
        action.type !== "gain_credit" ||
        action.source !== "basic_action" ||
        effect.kind !== "draw"
      )
        invalid();
    } else if (
      action.type !== "activated_card_ability" ||
      action.source !== sourceId ||
      action.abilityRef?.sourceCardInstanceId !== sourceId ||
      action.abilityRef.sourceAbilityId !== abilityId ||
      action.payload?.cardImplementationEffectKind !==
        "remove_one_public_virus_counter" ||
      action.costs.length !== 1 ||
      action.costs[0]?.credits !== activationCost
    )
      invalid();
    const proof = {
      stateVersion,
      actionId,
      sourceId,
      abilityId,
      activationCost,
      removals,
      fundingClicks,
      grossAfter,
    };
    if (effect.kind === "draw") {
      const { counterType, initialCount } = effect;
      if (
        !positive(initialCount) ||
        initialCount < removals ||
        !view.own.identity.counterDisplays?.some(
          (c) => c.counterType === counterType && c.amount === initialCount,
        ) ||
        view.corpMandatoryGrossDrawCount === undefined ||
        view.corpMandatoryGrossDrawCount <= view.own.stackOrRdCount ||
        grossAfter > view.own.stackOrRdCount ||
        (!fundingClicks &&
          (action.payload?.virusCounterType !== counterType ||
            action.payload.singleVirusCounterTargetScope !== "side" ||
            action.payload.singleVirusCounterTargetCount !== initialCount))
      )
        invalid();
      return { ...proof, effect: { kind: "draw", counterType, initialCount } };
    }
    if (effect.kind !== "score") invalid();
    const { serverId, agendaId, wins } = effect;
    if (
      removals !== 1 ||
      typeof wins !== "boolean" ||
      action.payload?.singleVirusCounterTargetScope !== "server" ||
      action.payload.singleVirusCounterTargetServerId !== serverId ||
      !visibleInstalledRoot(view.servers.find((s) => s.id === serverId)).some(
        (c) => c.known && c.instanceId === agendaId && c.type === "agenda",
      ) ||
      input.legalActions.some(
        (a) => a.type === "score_agenda" && a.source === agendaId,
      )
    )
      invalid();
    return { ...proof, effect: { kind: "score", serverId, agendaId, wins } };
  });
}
