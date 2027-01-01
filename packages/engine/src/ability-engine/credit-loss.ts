import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  ResolvedGameEffect,
  Side,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { executeHostedCreditAddition } from "./hosted-credit-addition";
import type { CardEffectExecutionContext } from "./effect-execution-types";

export type CreditLossCause = {
  kind: "card_effect";
  controller: Side;
  sourceDefinitionId: CardDefinitionId;
  sourceCardId?: CardInstanceId;
};

/** Forced pool loss, distinct from payment. The causal card survives choices and zone changes. */
export function executeCreditLoss(
  state: GameState,
  side: Side,
  requested: number,
  cause: CreditLossCause,
  addHostedCredits: CardEffectExecutionContext["addHostedCredits"],
): { amount: number; resolvedEffects: ResolvedGameEffect[] } {
  if (
    !Number.isSafeInteger(requested) ||
    requested < 0 ||
    !Number.isSafeInteger(state[side].credits) ||
    state[side].credits < 0
  )
    throw Error("credit_loss_amount_invalid");
  if (
    !cause.sourceDefinitionId ||
    (cause.sourceCardId &&
      state.cardInstances[cause.sourceCardId]?.definitionId !==
        cause.sourceDefinitionId)
  )
    throw Error("credit_loss_cause_binding_invalid");
  const amount = Math.min(requested, state[side].credits);
  const sources =
    side === "corp" && cause.controller === "runner" && amount > 0
      ? state.corp.servers
          .flatMap((s) => s.root)
          .filter((id) => {
            const c = state.cardInstances[id];
            return (
              c?.controller === "corp" &&
              c.rezzed &&
              !c.maintenance &&
              c.zone.zone === "serverRoot" &&
              cardImplementationForDefinitionId(c.definitionId)
                ?.creditLossRecovery?.cause === "runner_card_effect"
            );
          })
          .sort()
      : [];
  if (sources.length && !addHostedCredits)
    throw Error("credit_loss_recovery_owner_missing");
  // Run grants are part of the Corp's pool, not hosted credits. Forced
  // loss consumes the non-run portion first (unlike voluntary payment).
  // Settle both balances here, before any recovery or later credit gain.
  if (side === "corp" && state.run?.corpRunTemporaryCredits) {
    const runCredits = state.run.corpRunTemporaryCredits;
    const freeCredits = state.corp.credits - runCredits.remaining;
    runCredits.remaining -= Math.max(0, amount - freeCredits);
  }
  state[side].credits -= amount;
  const resolvedEffects: ResolvedGameEffect[] = [];
  for (const id of sources) {
    const definition =
      CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!;
    const result = executeHostedCreditAddition(
      state,
      {
        sourceCardId: id,
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
        controller: "corp",
        reason: "opponent_forced_credit_loss",
        addHostedCredits: addHostedCredits!,
      },
      {
        kind: "add_hosted_credits",
        target: "source",
        amount,
        visibility: "public",
      },
      0,
    );
    resolvedEffects.push(
      ...result.resolvedEffects.map((effect) => ({
        ...effect,
        sourceCardInstanceId: id,
      })),
    );
  }
  return { amount, resolvedEffects };
}
