import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";

const open = (reason: string) => [{ complete: false as const, reason }];

// A private comparison of the native ways to keep the project through one
// forced discard. No representative hand, choice ID or command leaves here.
export function discardWindows(
  origin: GameState,
  retained?: string,
  credit?: LegalAction,
) {
  let state = origin;
  if (credit) {
    if (
      credit.type !== "gain_credit" ||
      credit.source !== "basic_action" ||
      credit.expiresAtStateVersion !== origin.stateVersion
    )
      throw Error("corp_draw:discard_credit_binding");
    const result = applyAction(
      origin,
      {
        matchId: origin.matchId,
        side: "corp",
        actionId: credit.actionId,
        clientKnownStateVersion: credit.expiresAtStateVersion,
      },
      { publicEventsMode: "latest" },
    );
    if (!result.ok)
      throw Error("corp_draw:discard_credit_rejected:" + result.error.code);
    state = result.state;
    if (
      state.pendingChoice ||
      state.pendingCorpCreditGainReplacement ||
      state.corp.credits !== origin.corp.credits + 1 ||
      state.corp.clicks !== origin.corp.clicks - 1
    )
      return open("operation_discard_credit");
  }
  const end = getLegalActions(state, "corp").filter(
    (a) => a.type === "end_turn" && a.source === "game_rule",
  );
  if (end.length !== 1) return open("operation_end_offer");
  const closed = applyAction(
    state,
    {
      matchId: state.matchId,
      side: "corp",
      actionId: end[0]!.actionId,
      clientKnownStateVersion: state.stateVersion,
    },
    { publicEventsMode: "latest" },
  );
  if (!closed.ok) throw Error("corp_draw:end_rejected:" + closed.error.code);
  const next = closed.state,
    choice = next.pendingChoice;
  const same = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((id, i) => b[i] === id);
  const stable = (s: GameState) =>
    s.randomCounter === state.randomCounter &&
    same(s.corp.rd, state.corp.rd) &&
    same(s.runner.grip, state.runner.grip) &&
    same(s.runner.stack, state.runner.stack);
  if (
    !stable(next) ||
    !same(next.corp.hq, state.corp.hq) ||
    next.timingPoint !== "corp_discard.select_cards" ||
    choice?.source !== "discard_phase" ||
    choice.side !== "corp" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.stateVersion !== next.stateVersion ||
    choice.options.length !== state.corp.hq.length ||
    choice.options.some((o, i) => o.value !== state.corp.hq[i]) ||
    (retained !== undefined && !state.corp.hq.includes(retained))
  )
    return open("operation_discard_choice");
  const actions = getLegalActions(next, "corp").filter(
    (a) => a.type === "resolve_choice",
  );
  if (actions.length !== 1) return open("operation_discard_offer");
  const windows = [];
  for (const option of choice.options) {
    if (option.value === retained) continue;
    const result = applyAction(
      next,
      {
        matchId: next.matchId,
        side: "corp",
        actionId: actions[0]!.actionId,
        clientKnownStateVersion: next.stateVersion,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [option.id],
        },
      },
      { publicEventsMode: "latest" },
    );
    if (!result.ok)
      throw Error("corp_draw:discard_rejected:" + result.error.code);
    const after = result.state;
    if (
      !stable(after) ||
      after.pendingChoice ||
      after.pendingCorpCreditGainReplacement ||
      after.winner ||
      after.activeSide !== "runner" ||
      after.timingPoint !== "runner_action.main" ||
      !same(
        after.corp.hq,
        state.corp.hq.filter((id) => id !== option.value),
      )
    )
      return open("operation_discard_effect");
    const projectedView = getPlayerView(after, "corp");
    if (
      !projectedView.own.heapOrArchives.some(
        (c) => c.instanceId === option.value && c.known,
      )
    )
      return open("operation_discard_location");
    windows.push({
      complete: true as const,
      via: "discard" as const,
      projectedView,
    });
  }
  return windows.length ? windows : open("operation_discard_missing");
}
