import type { CardInstanceId, GameState, PublicEventPayload } from "@netgrid/shared";
import { mustServer } from "../state/card-server-lookup";

type Receipts = Pick<PublicEventPayload,
  "runSpendLimitOffer" | "runSpendLimitRequest" | "runSpendLimitDeclaration" |
  "runStartWindowPassed" | "runSpendLimitSettlement">;

// The original action may resume through another action, or finish without
// one. Both owners operate on the same per-transition state used by buildEvent.
const receipts = new WeakMap<GameState, Receipts>();

function current(state: GameState): Receipts {
  let entry = receipts.get(state);
  if (!entry) {
    entry = {};
    receipts.set(state, entry);
  }
  return entry;
}

export function publicRunSpendLimitReceipts(state: GameState): Receipts | undefined {
  return receipts.get(state);
}

function location(state: GameState) {
  if (!state.run) throw Error("run_start_window_without_run");
  return { runId: state.run.runId, serverId: state.run.attackedServerId };
}

function rootSource(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id];
  const server = mustServer(state, location(state).serverId);
  const sourceRootPosition = server.root.indexOf(id);
  if (!card?.rezzed || sourceRootPosition < 0) throw Error("run_spend_limit_source_not_public");
  return { sourceDefinitionId: card.definitionId, sourceRootPosition };
}

export function recordRunStartWindowPass(state: GameState) {
  current(state).runStartWindowPassed = location(state);
}

export function recordRunSpendLimitOffer(state: GameState, active: readonly CardInstanceId[]) {
  current(state).runSpendLimitOffer = {
    ...location(state),
    sources: active.map(id => rootSource(state, id)).sort((a, b) => a.sourceRootPosition - b.sourceRootPosition),
  };
}

export function recordRunSpendLimitRequest(
  state: GameState, id: CardInstanceId,
  trigger: { kind: "automatic" | "enforce" } | { kind: "rez"; rezCost: number },
) {
  current(state).runSpendLimitRequest = { ...location(state), ...rootSource(state, id), ...trigger };
}

export function recordRunSpendLimitDeclaration(state: GameState, id: CardInstanceId, amount: number) {
  current(state).runSpendLimitDeclaration = { ...location(state), ...rootSource(state, id), amount };
}

export function recordRunSpendLimitSettlement(
  state: GameState, settlement: NonNullable<Receipts["runSpendLimitSettlement"]>,
) {
  current(state).runSpendLimitSettlement = settlement;
}
