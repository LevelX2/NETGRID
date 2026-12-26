import {
  toRunnerTurn,
  v199CardReleaseGame,
  ONR_V1_9_9_CORP_DECK,
  ONR_V1_9_9_RUNNER_DECK,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveCorpCardToHq,
  putCorpRootInRemote,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  createGameAfterSetup,
  CURRENT_RULES_BASELINE,
} from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";

export function wormEncounter(withAlternative?: {
  matchId: string;
  extraBreaker?: 242 | 243 | 710 | 664;
  immediate?: boolean;
  countertrace?: boolean;
  protection?: boolean;
}) {
  let state = toRunnerTurn(
    withAlternative
      ? createGameAfterSetup({
          matchId: withAlternative.matchId,
          seed: "corp-defense-aardvark-native",
          baseline: CURRENT_RULES_BASELINE,
          agendaPointsToWin: 7,
          corpDeck: withAlternative.countertrace
            ? {
                ...ONR_V1_9_9_CORP_DECK,
                cards: [
                  ...ONR_V1_9_9_CORP_DECK.cards,
                  { id: 1037, quantity: 1 },
                ],
              }
            : ONR_V1_9_9_CORP_DECK,
          runnerDeck: {
            ...ONR_V1_9_9_RUNNER_DECK,
            cards: [
              ...ONR_V1_9_9_RUNNER_DECK.cards,
              ...(withAlternative.protection ? [{ id: 398, quantity: 1 }] : []),
              { id: withAlternative.extraBreaker ?? 243, quantity: 1 },
            ],
          },
        })
      : v199CardReleaseGame("v199-aardvark"),
  );
  state.runner.credits = 20;
  state.corp.credits = 20;
  const wormId = installRunnerProgramForTest(state, 286);
  if (withAlternative)
    installRunnerProgramForTest(state, withAlternative.extraBreaker ?? 243);
  if (withAlternative?.protection) installRunnerResourceForTest(state, 398);
  if (withAlternative?.countertrace) moveCorpCardToHq(state, 1037);
  const aardvarkId = withAlternative?.immediate
    ? moveCorpCardToHq(state, 561)
    : putCorpRootInRemote(state, 561);
  if (withAlternative?.immediate) putCorpRootInRemote(state, 415);
  const wallId = putCorpIceOnServer(state, "r1", 491);
  state.cardInstances[wallId] = {
    ...state.cardInstances[wallId]!,
    faceup: true,
    rezzed: true,
  };

  if (withAlternative && !withAlternative.immediate)
    putCorpRootInRemote(state, 415);
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "r1",
  );
  if (state.timingPoint === "run.approach_ice")
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "decline_rez" &&
        action.payload?.runRootRezPass !== true,
    );

  return { before: state, wormId, aardvarkId, wallId };
}

export function useWorm(
  state: GameState,
  action: "pump_breaker" | "break_subroutine",
) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === action &&
      state.cardInstances[String(a.source)]?.definitionId === 286,
  );
}
export function respond(
  state: GameState,
  decision: "decline" | "rez_trash_worm",
) {
  return applyChoice(state, "corp", decision);
}

export function publicBreakerSteps(
  extraBreaker: 242 | 710,
  countertrace = false,
) {
  const { before } = wormEncounter({
    matchId: "chronicle-breaker-steps",
    extraBreaker,
    countertrace,
  });
  const uses =
    (action: "pump_breaker" | "break_subroutine") => (state: GameState) =>
      apply(
        state,
        "runner",
        (a) =>
          a.type === action &&
          state.cardInstances[String(a.source)]?.definitionId ===
            extraBreaker &&
          (action === "pump_breaker" ||
            a.costs.some((c) => c.maintenanceSourceCardId === a.source)),
      );
  const paid = uses("pump_breaker")(before);
  const pumped = respond(paid, "decline");
  if (extraBreaker === 242) return { before, paid, pumped };
  const attempt = uses("break_subroutine")(pumped);
  const continued = respond(attempt, "decline");
  return { before, paid, pumped, attempt, continued };
}

export function strengthAfterPump(breaker: 286 | 664, reaction: boolean) {
  const { before, wallId, wormId } = wormEncounter({
    matchId: "chronicle-strength",
    extraBreaker: breaker === 664 ? 664 : 243,
    immediate: !reaction,
  });
  if (breaker === 664) putCorpIceCopyOnServer(before, "r1", 491);
  else before.cardInstances[wormId]!.counters = { power: 1 };
  const paid = apply(
    before,
    "runner",
    (a) =>
      a.type === "pump_breaker" &&
      before.cardInstances[String(a.source)]?.definitionId === breaker,
  );
  return {
    before,
    wallId,
    paid,
    after: reaction ? respond(paid, "decline") : paid,
  };
}

export function interruptCrowbar(before: GameState) {
  const paid = apply(
    before,
    "runner",
    (action) =>
      action.type === "pump_breaker" &&
      before.cardInstances[String(action.source)]?.definitionId === 710,
  );
  const target = paid.pendingAardvarkBreakerContinuation!.breakerId;
  return { paid, target, revealed: respond(paid, "rez_trash_worm") };
}

export function settleCrowbar(before: GameState, protect: boolean) {
  const { paid, target, revealed } = interruptCrowbar(before);
  const option = revealed.pendingChoice!.options.find((o) =>
    protect ? o.id !== "pass" : o.id === "pass",
  )!;
  const decision = applyChoice(revealed, "runner", option.id);
  const end = protect ? applyChoice(decision, "runner", target) : decision;
  return { paid, target, revealed, decision, end };
}

export function interceptedBreak(breaker: 286 | 710) {
  const { before, wallId } = wormEncounter({
    matchId: "chronicle-reaction-break",
    extraBreaker: 710,
  });
  if (breaker === 710) before.cardInstances[wallId]!.definitionId = 635;
  const paid = apply(
    before,
    "runner",
    (a) =>
      a.type === "pump_breaker" &&
      before.cardInstances[String(a.source)]?.definitionId === breaker,
  );
  const pumped = respond(paid, "decline");
  const attempt = apply(
    pumped,
    "runner",
    (a) =>
      a.type === "break_subroutine" &&
      pumped.cardInstances[String(a.source)]?.definitionId === breaker &&
      (breaker === 286 ||
        a.costs.some((c) => c.maintenanceSourceCardId === a.source)),
  );
  return { before, attempt, end: respond(attempt, "rez_trash_worm") };
}
