import type { CorpPostPassIceMoveQuote, LegalAction } from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { spendCorpRunTemporaryCreditsForCurrentRunCost } from "../payment/corp-run-credit-payment";
import { resolvePostPassOtherFortIceMove } from "../run/post-pass-other-fort-ice-move-rule";
import type { FortPassWindowHost } from "../run/windows/fort-pass-window-contracts";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import {
  definitionFor,
  mustInstance,
  mustServer,
  publicInstalledCorpCardIdentityKnown,
} from "../state/card-server-lookup";

/** Runs the same movement and payment owner on a clone, never on the real board. */
export function visiblePostPassIceMoveQuote(
  host: FortPassWindowHost,
  action: LegalAction,
): string | undefined {
  const original = host.state;
  const state = cloneGameStateForAction(original);
  const applied = structuredClone(action);
  resolvePostPassOtherFortIceMove(
    {
      ...host,
      state,
      cards: {
        ...host.cards,
        definitionFor: (id) => definitionFor(state, id),
        cardInstanceFor: (id) => mustInstance(state.cardInstances, id),
        publicInstalledCorpCardIdentityKnown: (id) =>
          publicInstalledCorpCardIdentityKnown(state, id),
      },
      servers: { mustServer: (id) => mustServer(state, id) },
      payment: {
        spendCorpCredits: (amount) =>
          spendCorpRunTemporaryCreditsForCurrentRunCost(state, amount),
      },
    },
    applied,
  );
  const iceId = String(action.payload!.targetCardId);
  const origin = original.corp.servers.find(
    (s) => s.id === action.payload!.sourceServerId,
  );
  const target = original.corp.servers.find(
    (s) => s.id === action.payload!.targetServerId,
  );
  const moved = state.cardInstances[iceId];
  const run = original.run;
  if (!origin || !target || !moved || !run?.lastPassedIceId) return undefined;
  const card = visibleCorpCard(state, iceId, "corp", "ice");
  const runQuote = visibleEffectiveIceRunQuote(state, iceId, card);
  if (!runQuote) return undefined;
  const quote: CorpPostPassIceMoveQuote = {
    schemaVersion: "corp-post-pass-ice-move-v1",
    stateVersion: original.stateVersion,
    actionId: action.actionId,
    runId: run.runId,
    passedIceId: run.lastPassedIceId,
    sourceCardId: action.source,
    sourceDefinitionId: original.cardInstances[action.source]!.definitionId,
    iceInstanceId: iceId,
    iceDefinitionId: moved.definitionId,
    sourceServerId: origin.id,
    targetServerId: target.id,
    sourceIceIndex: Number(action.payload!.sourceIceIndex),
    targetIceIndex: 0,
    creditCost: Number(action.payload!.creditCost),
    corpCreditsAfterMove: state.corp.credits,
    sourceMaintenanceAfter: true,
    targetIceBeforeIds: [...target.ice],
    targetIceAfterIds: [
      ...state.corp.servers.find((s) => s.id === target.id)!.ice,
    ],
    originIceBeforeIds: [...origin.ice],
    originIceAfterIds: [
      ...state.corp.servers.find((s) => s.id === origin.id)!.ice,
    ],
    remainingIceBeforeIds: [],
    remainingIceAfterIds: [iceId],
    movedIce: { ...card, effectiveRunQuote: runQuote },
  };
  return JSON.stringify(quote);
}
