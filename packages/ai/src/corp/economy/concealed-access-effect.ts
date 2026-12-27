import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { deckTactic } from "../../deck-tactics";
import { publicRunnerTurnObservations } from "../../runtime/corp-fixed-tag-damage-operation-facts";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";
import { reconstructBeliefState } from "../../belief-state";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";

/** A revealed or unusable trap has no concealment premium. Re-evaluate the
 * visible target and both budgets on every voluntary cashout decision. */
export function preferConcealedAccessEffect(
  input: AiDecisionInput,
  card: VisibleCard,
  projects: readonly CorpScoreProjectSignal[],
) {
  const { turnSerial, own } = input.playerView;
  if (
    !card.known ||
    !card.definitionId ||
    card.rezzed !== false ||
    turnSerial === undefined ||
    deckTactic(input) !== "access_traps" ||
    projects.some((p) => {
      const gap = p.fundingMilestone?.remainingGap ?? p.fundingGap;
      return gap !== undefined && gap > 0;
    }) ||
    !publicRunnerTurnObservations(input, turnSerial - 1).runs
  )
    return false;
  const memory =
    reconstructBeliefState(input).corpOpponentModel?.runnerKnownCorpCardMemory;
  if (!memory || memory.some((c) => c.cardInstanceId === card.instanceId))
    return false;
  const effect = projectKnownCorpCardAccessEffect({
    input,
    sourceDefinitionId: card.definitionId,
    sourceCard: card,
  });
  return (
    effect.status === "complete" &&
    effect.threatValue > 0 &&
    effect.corpCanPayActivation === true &&
    effect.activationCreditCost !== undefined &&
    corpGeneralCredits(own) >=
      effect.activationCreditCost + corpFundedCentralProtectionReserve(input)
  );
}
