import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  quoteCorpActionRisk,
  quoteCorpScoreDevelopment,
  replayEvents,
} from "../../packages/engine/src/index";
import {
  assertAiInputIsSideSafe,
  type CorpDecisionExplanation,
} from "../../packages/ai/src/simulation";
import type { AiSimulationAppliedActionCapture as Capture } from "../../packages/ai/src/simulation/ai-simulation-config";
import { observeAgendaWindow } from "../../packages/ai/src/plans/corp-agenda-observation";
import { visibleInstalledRoot } from "../../packages/ai/src/runtime/visible-server-cards";
import { inspectAgendaDefenseSets } from "../../packages/ai/src/corp/defense/corp-agenda-window-alternatives";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRiskNotes,
} from "../../packages/ai/src/corp/defense/corp-agenda-window-risk";

type State = Capture["stateBefore"];
type Action = Capture["legalAction"];
type Input = Capture["input"];

// Private post-game checks only. Each exit starts from the same head and
// ends before Runner decisions. Never synthesize a draw, discard or target.
function direct(state: State, action: Action, index: number) {
  assert(
    action.side === "corp" &&
      state.stateVersion === action.expiresAtStateVersion &&
      !action.choiceRequirements?.length &&
      !action.targetRequirements.length,
    "corp_development:unbound_step",
  );
  const next = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    clientKnownStateVersion: state.stateVersion,
    actionId: action.actionId,
    idempotencyKey: "ai-sim-" + index,
  });
  assert(next.ok, "corp_development:rejected_step");
  return next.state;
}

function confirm(initial: State, state: State) {
  const replay = replayEvents(initial, state.eventLog);
  const hash = hashState(state);
  assert(
    replay.ok && replay.actualFinalStateHash === hash,
    "corp_development:replay",
  );
  return hash;
}

function windowAt(
  initial: State,
  state: State,
  index: number,
  input: Input,
  source?: string,
) {
  const open = (reason: string) => ({ reason, risk: null });
  if (state.winner) return open("game_over");
  const ends = getLegalActions(state, "corp").filter(
    (a) => a.type === "end_turn",
  );
  if (!ends.length) return open("no_native_end_turn");
  assert(ends.length === 1, "corp_development:ambiguous_end");
  const action = ends[0]!;
  const exit = quoteCorpActionRisk(state, action);
  assert(
    exit &&
      exit.stateVersion === state.stateVersion &&
      exit.actionId === action.actionId,
    "corp_development:exit_binding",
  );
  if (!exit.complete) return open(exit.reason);
  if (!exit.runnerWindow.complete) return open(exit.runnerWindow.reason);
  assert(
    exit.runnerWindow.additionalActions === 0,
    "corp_development:unexpected_intermediate_step",
  );
  const next = direct(state, action, index);
  const view = getPlayerView(next, "corp");
  const projected = exit.runnerWindow.projectedView;
  assert(
    view.stateVersion === projected.stateVersion &&
      view.activeSide === "runner" &&
      view.timingPoint === "runner_action.main" &&
      view.own.credits === projected.own.credits,
    "corp_development:window_mismatch",
  );
  const find = (v: typeof projected) =>
    source === undefined
      ? null
      : (v.servers
          .flatMap(visibleInstalledRoot)
          .filter((a) => a.instanceId === source)
          .at(0)?.scoreContinuationQuote ?? null);
  const continuation = find(view);
  assert(
    (source === undefined || continuation !== null) &&
      isDeepStrictEqual(continuation, find(projected)) &&
      (!continuation ||
        (continuation.agendaCardId === source &&
          continuation.expiresAtStateVersion === view.stateVersion &&
          view.servers.some(
            (s) =>
              s.id === continuation.serverId &&
              visibleInstalledRoot(s).some((c) => c.instanceId === source),
          ))),
    "corp_development:continuation",
  );
  // This is the native minimum for the next turn. It excludes any project
  // floor following a score. With no certificate, report only raw exposure.
  const reserve = continuation?.complete
    ? continuation.creditsRequiredBeforeNextCorpTurn
    : null;
  const runnerInput = (v: typeof projected): Input => ({
    ...input,
    playerView: { ...v, publicEvents: [], legalActions: [] },
    legalActions: [],
  });
  function assess(v: typeof projected, amount: number) {
    const notes: AgendaRiskNotes = new WeakMap();
    const risk = assessCorpAgendaWindowRisk(
      runnerInput(v),
      amount,
      undefined,
      notes,
    );
    assert(
      risk.stateVersion === view.stateVersion,
      "corp_development:risk_version",
    );
    return {
      risk,
      note: notes.get(risk) ?? null,
      agendaWindow: observeAgendaWindow(input.playerView, v, risk),
    };
  }
  const check = (amount: number) => {
    const actual = assess(view, amount);
    assert(
      isDeepStrictEqual(actual, assess(projected, amount)),
      "corp_development:projected_risk",
    );
    return actual;
  };
  const raw = check(0);
  const withReserve =
    reserve === null ? null : reserve === 0 ? raw : check(reserve);
  const obstacle = (withReserve ?? raw).note;
  const alternatives =
    continuation && obstacle?.kind === "joint_budget"
      ? inspectAgendaDefenseSets(
          runnerInput(view),
          continuation.serverId,
          obstacle,
        )
      : null;
  return {
    reason: null,
    hash: confirm(initial, next),
    credits: view.own.credits,
    continuation,
    reserve,
    risk: raw,
    withReserve,
    alternatives,
  };
}

export function reviewDevelopment(
  initial: State,
  d: Capture,
  w: CorpDecisionExplanation,
) {
  const { input, stateBefore: state, actionIndex: index } = d;
  assert(
    index === w.index &&
      d.side === "corp" &&
      input.side === "corp" &&
      input.actionNumber === index &&
      assertAiInputIsSideSafe(input) &&
      input.playerView.timingPoint === "corp_action.main" &&
      input.playerView.stateVersion === w.version &&
      state.stateVersion === w.version &&
      d.legalAction.actionId === w.execution.action &&
      hashState(d.stateAfter) === w.execution.hash &&
      state.matchId === initial.matchId,
    "corp_development:window_binding",
  );
  const before = confirm(initial, state);
  const legal = getLegalActions(state, "corp");
  const ids = legal.map((a) => a.actionId);
  assert(
    new Set(ids).size === ids.length &&
      isDeepStrictEqual(
        ids,
        input.legalActions.map((a) => a.actionId),
      ) &&
      isDeepStrictEqual(
        ids,
        w.observation.legal.map((a) => a.action),
      ),
    "corp_development:actions",
  );
  const rows = legal.flatMap((action, i) => {
    const q = quoteCorpScoreDevelopment(state, action);
    assert(
      isDeepStrictEqual(q, input.legalActions[i]!.corpScoreDevelopmentQuote),
      "corp_development:stale_quote",
    );
    if (!q) return [];
    const key = q.actionId;
    const proposals = w.proposals.filter((p) => p.binding.actionId === key);
    const base = {
      action: key,
      source: q.agendaCardId,
      target: q.targetServerId,
      actual: key === w.execution.action,
      disposition: proposals.map((p) => ({ stage: p.stage, reason: p.reason })),
      excluded:
        w.observation.admission?.excluded
          .filter((x) => x.actionId === key)
          .map((x) => x.reason) ?? [],
      offered:
        w.decision?.options
          .filter((o) => o.binding.action === key)
          .map((o) => o.index) ?? [],
    };
    return [{ ...base, quote: q, steps: q.complete ? steps(action, q) : [] }];
  });
  const wait = windowAt(initial, state, index, input);
  assert(hashState(state) === before, "corp_development:state_changed");
  return { index, before, wait, rows };

  function steps(
    action: Action,
    q: Extract<
      NonNullable<Action["corpScoreDevelopmentQuote"]>,
      { complete: true }
    >,
  ) {
    let current = direct(state, action, index);
    const head = hashState(current);
    if (
      w.execution.action === action.actionId &&
      d.application.kind === "direct"
    )
      assert(head === w.execution.hash, "corp_development:first_step");
    const summarize = (cmd: Action, offset: number) => {
      const v = getPlayerView(current, "corp");
      const card = visibleInstalledRoot(
        v.servers.find((s) => s.id === q.serverId),
      ).find((a) => a.instanceId === q.agendaCardId);
      const scored = v.own.scoreArea.some(
        (a) => a.instanceId === q.agendaCardId,
      );
      assert(
        cmd.type === "score_agenda" ? scored : card?.type === "agenda",
        "corp_development:recipient",
      );
      return {
        action: cmd.actionId,
        type: cmd.type,
        version: v.stateVersion,
        credits: v.own.credits,
        liquid: v.own.credits - (v.own.installRezOnlyCredits ?? 0),
        clicks: v.own.clicks,
        points: v.own.agendaPoints,
        markers: card?.advancementCounters ?? null,
        hash: hashState(current),
        exit: windowAt(
          initial,
          current,
          index + offset + 1,
          input,
          scored ? undefined : q.agendaCardId,
        ),
      };
    };
    const path = [summarize(action, 0)];
    for (const [j, use] of q.steps.entries()) {
      const type = use === "advance_agenda" ? "advance_card" : "score_agenda";
      const next = getLegalActions(current, "corp").filter(
        (a) => a.type === type && a.source === q.agendaCardId,
      );
      assert(next.length === 1, "corp_development:ambiguous_step");
      current = direct(current, next[0]!, index + j + 1);
      path.push(summarize(next[0]!, j + 1));
    }
    const last = path.at(-1)!;
    assert(
      last.hash === confirm(initial, current) &&
        last.credits === q.after.credits &&
        last.liquid === q.after.liquidCredits &&
        last.clicks === q.after.clicks &&
        last.points === q.after.agendaPoints &&
        (q.outcome.kind === "scored"
          ? last.type === "score_agenda"
          : last.markers === q.after.advancement),
      "corp_development:quote_mismatch",
    );
    return path;
  }
}
export type DevelopmentReview = ReturnType<typeof reviewDevelopment>;
