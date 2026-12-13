import { quoteCentralCounterRunRequirements } from "@netgrid/engine";
import type {
  AiDecisionInput,
  VisibleCard,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import {
  activeTerms,
  scoredIncomeAvailable,
  termBudget,
} from "../../corp-deck-playbook";
import { blocksPublicRig } from "./financed-score-ice";
import type { CorpCentralDefenseAllocationEvidence } from "./corp-central-defense-allocation";

// A self-financing saving line also needs the actions it plans to spend.
// Check the public counter payment that could consume those actions first.
// This is exposure, never a prediction of the Runner's choices.
export function centralStopPreservesSavingActions(
  input: AiDecisionInput,
  serverId: string,
  exposure: CorpCentralDefenseAllocationEvidence,
  ice: VisibleCard,
  run: VisibleEffectiveIceRunQuote,
  duration: number,
  clicks: number,
) {
  const view = input.playerView,
    { own, runnerNextTurnBasicClicks: runs } = view;
  const rig = view.opponent.rig;
  const future = own.corpFutureFlexibleClicks;
  const server = view.servers.find((s) => s.id === serverId);
  if (
    exposure.threat !== "acute" ||
    !exposure.recentSuccessfulAccessRunnerTurns ||
    !exposure.expectedAgendaLoss.numerator ||
    !server ||
    server.root.length ||
    server.ice.some((c) => c.instanceId !== ice.instanceId || c.rezzed) ||
    !rig?.length ||
    rig.some((c) => !c.known) ||
    runs === undefined ||
    !future ||
    own.corpCreditGainDebt ||
    own.corpEndTurnCreditObligation ||
    own.installRezOnlyCredits ||
    own.clicks < clicks ||
    own.stackOrRdCount <= future.length
  )
    return false;
  const terms = activeTerms(input);
  if (terms.length !== 1 || terms.some((t) => t <= future.length)) return false;
  const repeatable = scoredIncomeAvailable(input);
  const income = (actions: number) =>
    actions + (repeatable ? Math.floor(actions / 2) : 0);
  const saved = termBudget(input, own.credits + income(own.clicks));
  const extra = termBudget(
    input,
    own.credits + income(own.clicks - clicks),
    duration,
  );
  // Only consider a deferred payment when the remaining actions cannot
  // fund both installments. A missed installment extends the term of the
  // unpaid contract. Even a full saving turn must fall short of direct rez.
  if (extra.covered || own.credits + income(own.clicks) >= duration)
    return false;
  for (const card of rig) {
    if (!card.known || !card.definitionId) continue;
    const quote = quoteCentralCounterRunRequirements(
      card.definitionId,
      view.servers,
    );
    if (!quote.complete) continue;
    for (const option of quote.options) {
      if (
        !option.requiredRuns.some((r) => r.serverId === serverId) ||
        option.requiredRuns.reduce((n, r) => n + r.runs, 0) > runs ||
        option.requiredRuns.some(
          (r) =>
            r.serverId !== serverId &&
            view.servers.find((s) => s.id === r.serverId)?.ice.length !== 0,
        )
      )
        continue;
      // Test the same existing liability with and without recurring
      // action loss. The new lease is not treated as fully funded.
      if (
        future.every(
          (actions) =>
            income(actions) > saved.due &&
            income(Math.max(0, actions - option.nextCorpTurnActionsDenied)) <=
              saved.due,
        )
      )
        return blocksPublicRig(input, ice, run);
    }
  }
  return false;
}
