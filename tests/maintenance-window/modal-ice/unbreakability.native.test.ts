import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { corpVisibleSingleSubroutineIsUnbreakable } from "../../../packages/ai/src/runtime/corp-score-protection-assessment";
import type {
  GameState,
  LegalAction,
} from "../../../packages/shared/src/index";
import { apply, encounter, offer } from "./fixture";

function nativeFacts(state: GameState, source: string) {
  const view = getPlayerView(state, "corp");
  const ice = view.servers
    .flatMap((server) => server.ice)
    .find((card) => card.instanceId === source);
  const runnerRig = view.opponent.rig;
  if (!ice?.known || !ice.effectiveRunQuote || !runnerRig)
    throw Error("Current known ICE and public installed Rig are required");
  return { ice, runnerRig, runnerCredits: view.opponent.credits };
}

function applyAndReplay(state: GameState, action: LegalAction) {
  const initial = structuredClone(state),
    next = apply(state, action);
  const replay = replayEvents(
    initial,
    next.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(next));
  expect(next.randomCounter).toBe(initial.randomCounter);
  expect(next.randomDrawRecords).toEqual(initial.randomDrawRecords);
  return next;
}

it("does not charge a hypothetical pump before Nightjar's real strength-ignoring one-credit overload break", () => {
  const f = encounter(658, 1, { breaker: 660 });
  const breaker = f.installed["660"]!,
    facts = nativeFacts(f.state, f.source);
  expect(facts.ice.strength).toBe(3);
  expect(
    facts.runnerRig.find((card) => card.instanceId === publicInstallationOf(f.state, breaker))?.strength,
  ).toBe(1);
  const action = getLegalActions(f.state, "runner").find(
    (candidate) =>
      candidate.type === "break_subroutine" &&
      candidate.source === breaker &&
      candidate.costs.some((cost) => cost.maintenanceSourceCardId === breaker),
  );
  expect(action).toBeDefined();
  if (!action)
    throw Error(
      "The actual one-credit overload break must be legal below ICE strength",
    );
  expect(action.costs).toEqual([
    { credits: 1 },
    { maintenanceSourceCardId: breaker },
  ]);
  expect(action.abilityRef).toBeDefined();
  expect(corpVisibleSingleSubroutineIsUnbreakable(facts)).toBe(false);
  const next = applyAndReplay(f.state, action);
  expect(next.runner.credits).toBe(0);
  expect(next.cardInstances[breaker]!.maintenance).toBe(true);
});

it("still certifies the current subroutine when Nightjar cannot pay even its strength-ignoring break", () => {
  const f = encounter(658, 0, { breaker: 660 });
  const breaker = f.installed["660"]!;
  expect(
    getLegalActions(f.state, "runner").some(
      (action) =>
        action.type === "break_subroutine" && action.source === breaker,
    ),
  ).toBe(false);
  expect(
    corpVisibleSingleSubroutineIsUnbreakable(nativeFacts(f.state, f.source)),
  ).toBe(true);
  expect(f.state.cardInstances[breaker]!.maintenance).not.toBe(true);
});

it.each([
  [1, true],
  [3, false],
] as const)(
  "retains the real pump cost for an ordinary strength-requiring break at %s credits",
  (credits, unbreakable) => {
    const f = encounter(659, credits, { breaker: 629 });
    const breaker = f.installed["629"]!,
      facts = nativeFacts(f.state, f.source);
    expect(facts.ice.strength).toBe(4);
    expect(
      facts.runnerRig.find((card) => card.instanceId === publicInstallationOf(f.state, breaker))?.strength,
    ).toBe(1);
    expect(
      getLegalActions(f.state, "runner").some(
        (action) =>
          action.type === "break_subroutine" && action.source === breaker,
      ),
    ).toBe(false);
    expect(corpVisibleSingleSubroutineIsUnbreakable(facts)).toBe(unbreakable);
    if (credits === 3) {
      const pump = offer(
        f.state,
        "runner",
        "pump_breaker",
        (action) => action.source === breaker,
      );
      expect(pump.costs).toEqual([{ credits: 2 }]);
      const pumped = applyAndReplay(f.state, pump);
      const breakAction = offer(
        pumped,
        "runner",
        "break_subroutine",
        (action) => action.source === breaker,
      );
      expect(breakAction.costs).toEqual([{ credits: 1 }]);
      const broken = applyAndReplay(pumped, breakAction);
      expect(broken.runner.credits).toBe(0);
      expect(broken.cardInstances[breaker]!.maintenance).not.toBe(true);
      const replay = replayEvents(
        f.state,
        broken.eventLog.slice(f.state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(broken));
    }
  },
);
