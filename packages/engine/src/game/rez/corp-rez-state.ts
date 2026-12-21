import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { consumeNextApproachRezDiscounts } from "../../mechanics/next-approach-rez-discount";
import { consumeCorpVirusRezCounters } from "../counters/corp-virus-rez-cost";
import { credits } from "../state/economy-mutation";

/** Shared rule state of an already paid, committed rez. Neither a cost quote
 * nor this owner opens a run window or invents a future PlayerAction. */
export function recordCorpRezState(
  state: GameState,
  cardId: CardInstanceId,
  definition: CardDefinition,
  ensureRunnerTurnFlags: () => NonNullable<GameState["runnerTurnFlags"]>,
  legalAction?: LegalAction,
  options?: { freePlacement?: true },
): void {
  const hasSubtype = (subtype: string) =>
    (definition.subtypes ?? []).some(
      (candidate) =>
        candidate
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "") === subtype,
    );
  if (definition.type === "ice") {
    if (!options?.freePlacement) {
      consumeNextApproachRezDiscounts(state, cardId, legalAction);
      consumeCorpVirusRezCounters(state, legalAction);
    }
    const flags = ensureRunnerTurnFlags();
    flags.corpRezzedIceThisTurn =
      Math.max(0, Math.floor(flags.corpRezzedIceThisTurn ?? 0)) + 1;
    if (hasSubtype("black_ice")) {
      const instance = state.cardInstances[cardId];
      if (!instance) throw Error("corp_rez_state_source_missing");
      if (instance.zone.side === "corp" && instance.zone.zone === "serverIce")
        flags.lastRezzedBlackIceThisTurn = {
          cardId,
          definitionId: definition.id,
          serverId: instance.zone.serverId,
        };
    }
  }
  if (state.run && hasSubtype("black_ops"))
    state.run.rezzedBlackOpsCount =
      Math.max(0, Math.floor(state.run.rezzedBlackOpsCount ?? 0)) + 1;
  const reward = Math.max(
    0,
    Math.floor(state.run?.runnerCreditGainOnCorpRez ?? 0),
  );
  if (reward > 0) {
    const gain = credits(state, "runner", reward, {
      kind: "run_effect",
      ...(state.run?.successfulRunSourceDefinitionId
        ? { sourceDefinitionId: state.run.successfulRunSourceDefinitionId }
        : {}),
      reason: "runner_credit_gain_on_corp_rez",
    });
    if (legalAction)
      legalAction.payload = {
        ...legalAction.payload,
        runnerCreditGainOnCorpRez: reward,
        gainedCredits: gain.creditedAmount,
        runnerCreditsAfter: gain.creditsAfter,
      };
  }
}
