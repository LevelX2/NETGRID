import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { matchesExecutedHead } from "../../packages/ai/src/simulation/corp-ice-competition";
import type { CorpStrategyBatch } from "../../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture as Capture } from "../../packages/ai/src/simulation/ai-simulation-config";
import { hash } from "../corp-paired-decks.mts";

// The journal can bind a cost only once a choice is resolved. Neither
// the quote nor the net change in cash is a general payment receipt.
function amounts(entries: Capture["legalAction"]["costs"]) {
  return {
    entries,
    credits: entries.reduce((sum, c) => sum + (c.credits ?? 0), 0),
    clicks: entries.reduce((sum, c) => sum + (c.clicks ?? 0), 0),
  };
}
export function appliedCosts(
  before: Capture["stateBefore"],
  after: Capture["stateAfter"],
  offered: Capture["legalAction"],
) {
  const event = after.eventLog.at(-1);
  const side = offered.side;
  const action = event?.privatePayload?.[side]?.legalAction as
    | Capture["legalAction"]
    | undefined;
  assert(
    event &&
      before.matchId === after.matchId &&
      event.stateVersionBefore === before.stateVersion &&
      event.stateVersionAfter === after.stateVersion &&
      after.stateVersion === before.stateVersion + 1 &&
      offered.expiresAtStateVersion === before.stateVersion &&
      action?.expiresAtStateVersion === before.stateVersion &&
      action.side === side &&
      action.type === offered.type &&
      action.actionId === offered.actionId &&
      (action.type === "resolve_choice" ||
        isDeepStrictEqual(action.costs, offered.costs)),
    "corp_report:applied_cost_binding",
  );
  const payload = action.payload;
  // Rez quotes can already contain rezCostPaid before any source is debited.
  const opened = after.pendingChoice?.corpIceRezPayment;
  const deferred = opened && opened.originActionId === action.actionId;
  const completed = payload?.corpIceRezPaymentCompleted === true;
  const regular = payload?.corpIceRezRegularCreditsPaid;
  const hosted = payload?.corpIceRezHostedCreditsPaid;
  const paid = payload?.rezCostPaid;
  const split = typeof regular === "number" && typeof hosted === "number";
  if (
    completed ||
    (!deferred && (regular !== undefined || hosted !== undefined))
  )
    assert(
      split && regular + hosted === paid,
      "corp_report:rez_payment_binding",
    );
  if (completed)
    assert(
      before.pendingChoice?.corpIceRezPayment?.creditCost === paid,
      "corp_report:rez_choice_binding",
    );
  if (payload?.corpIceRezPaymentChoiceOpened)
    assert(deferred, "corp_report:rez_open_binding");
  const rez = deferred
    ? {
        status: "pending" as const,
        quote: opened.creditCost,
        origin: opened.originActionId,
      }
    : typeof paid === "number" &&
        (split ||
          action.type === "rez_ice" ||
          action.type === "rez_card" ||
          typeof payload?.operationRezCreditCost === "number")
      ? {
          status: "paid" as const,
          credits: paid,
          regular: split ? regular : null,
          hosted: split ? hosted : null,
          origin: completed
            ? before.pendingChoice!.corpIceRezPayment!.originActionId
            : action.actionId,
        }
      : null;
  return {
    offered: amounts(offered.costs),
    journal: amounts(action.costs),
    rez,
    before: { credits: before[side].credits, clicks: before[side].clicks },
    after: { credits: after[side].credits, clicks: after[side].clicks },
  };
}

export function recordCommand(c: Capture) {
  const {
    actionIndex: index,
    side,
    legalAction: action,
    stateBefore,
    stateAfter,
    application,
  } = c;
  const cost = appliedCosts(stateBefore, stateAfter, action);
  const event = stateAfter.eventLog.at(-1)!;
  assert(
    side === action.side &&
      c.input.playerView.stateVersion === stateBefore.stateVersion,
    "corp_report:applied_actor",
  );
  return {
    index,
    side,
    version: stateBefore.stateVersion,
    action: action.actionId,
    type: action.type,
    site:
      typeof action.payload?.serverId === "string"
        ? action.payload.serverId
        : null,
    selection: application.kind,
    // Includes actual choices, target bindings and any randomized receipt.
    input: hash(c.input),
    binding: hash([
      application,
      event.privatePayload?.[side],
      action.source,
      action.payload,
    ]),
    cost,
    stateHashAfter: event.stateHashAfter,
  };
}

type Command = ReturnType<typeof recordCommand>;

export function decisionControl(
  batch: CorpStrategyBatch,
  commands: readonly Command[],
) {
  assert(
    commands.every((c, i) => c.index === i) &&
      commands.at(-1)?.stateHashAfter === batch.study.finalStateHash &&
      batch.windows.length === batch.study.agendaWindows.length,
    "corp_report:control_sequence",
  );
  const windows = batch.windows.map((w, k) => {
    const step = batch.study.agendaWindows[k]!;
    const executed = commands[w.index];
    const winner = w.comparison?.winner;
    const resolution = step.resolution;
    assert(
      executed &&
        executed.side === "corp" &&
        w.index === step.actionIndex &&
        executed.version === step.stateVersion &&
        executed.selection === step.selection &&
        executed.action === step.actionId &&
        executed.type === step.actionType &&
        executed.stateHashAfter === step.stateHashAfter &&
        (resolution.kind === "plan"
          ? winner && matchesExecutedHead(winner, step)
          : !winner),
      "corp_report:control_window:" + w.index,
    );
    const next = commands[w.index + 1];
    return {
      index: w.index,
      executed,
      resolution,
      executor: winner?.module ?? null,
      root: winner?.rootPlan ?? null,
      need: winner?.need ?? null,
      next: next
        ? {
            index: next.index,
            side: next.side,
            version: next.version,
            type: next.type,
            binding: next.binding,
          }
        : null,
    };
  });
  return {
    steps: commands.map((c) => hash(c)),
    payments: commands.flatMap(({ index, cost }) =>
      cost.rez || !isDeepStrictEqual(cost.offered, cost.journal)
        ? [{ index, cost }]
        : [],
    ),
    windows,
    planExecutions: batch.planExecutions,
    iceDestinations: batch.iceDestinations,
  };
}

type Control = ReturnType<typeof decisionControl>;
export function compareDecisionControls(before: Control, after: Control) {
  assert.equal(
    after.steps.length,
    before.steps.length,
    "corp_report:control_length",
  );
  const step = after.steps.findIndex((s, i) => s !== before.steps[i]);
  assert(step < 0, "corp_report:command_drift:" + step);
  assert.equal(
    after.windows.length,
    before.windows.length,
    "corp_report:control_windows",
  );
  for (const [k, w] of after.windows.entries())
    assert(
      isDeepStrictEqual(w, before.windows[k]),
      "corp_report:binding_drift:" + w.index,
    );
  assert(
    isDeepStrictEqual(before.payments, after.payments),
    "corp_report:payment_drift",
  );
  assert(
    isDeepStrictEqual(before.planExecutions, after.planExecutions) &&
      isDeepStrictEqual(before.iceDestinations, after.iceDestinations),
    "corp_report:continuation_drift",
  );
}
