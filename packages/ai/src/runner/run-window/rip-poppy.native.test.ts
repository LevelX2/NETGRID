import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  poppyFixture,
  poppyId,
  dataMasons,
} from "../../../../../tests/cards/poppy/fixture";
import {
  hitOnHqId,
  clytonId,
  chuckLieId,
} from "../../../../../tests/cards/cyberpunk-breach/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

const playerInput = (s: GameState, branch: string) =>
  buildAiDecisionInput(s, s.activeSide, {
    decisionId: `${s.matchId}:${branch}:${s.stateVersion}:${s.activeSide}`,
    profileId: `poppy-native-${branch}-${s.activeSide}`,
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: `poppy-native-${s.activeSide}`,
      side: s.activeSide,
      cards: (s.activeSide === "runner"
        ? [poppyId, hitOnHqId, clytonId, chuckLieId]
        : [dataMasons]
      ).map((cardId) => ({
        cardId,
        quantity: cardId === chuckLieId ? 2 : cardId === dataMasons ? 4 : 1,
      })),
    },
  });
function native(s: GameState, branch: string) {
  const input = playerInput(s, branch);
  const pick = chooseAiAction(input);
  expect(pick).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find((a) => a.actionId === pick.actionId)!;
  expect(action).toBeDefined();
  return {
    action,
    choices: pick.selectedChoices,
    alternatives: pick.decisionDebug?.actionAlternatives,
  };
}
function submit(
  s: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: s.activeSide,
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `poppy-native-${s.stateVersion}-${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
function replay(a: GameState, b: GameState) {
  expect(
    replayEvents(a, b.eventLog.slice(a.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(b));
}

it("plays the real Solo route, settles the chosen trash, and compares a legal alternative from the same access", () => {
  const f = poppyFixture({
    seed: "poppy-native-free",
    cops: 2,
    credits: 8,
    targets: [dataMasons, dataMasons, dataMasons, dataMasons],
  });
  for (const id of f.state.runner.grip.filter((id) => id !== f.source)) {
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  f.state.runner.grip = [f.source];
  const input = playerInput(f.state, "native");
  expect(JSON.stringify(input)).not.toContain(f.targetId);
  const first = native(f.state, "native");
  expect(first.action.type).toBe("play_event");
  expect(first.action.source).toBe(f.source);
  let s = submit(f.state, first.action, first.choices);
  let savedAlternative: { state: GameState; action: LegalAction } | undefined;
  let solo = false;
  for (let i = 0; i < 24 && s.run; ++i) {
    const next = native(s, "native");
    if (
      !savedAlternative &&
      next.action.type === "trash_accessed_card" &&
      next.action.payload?.cyberpunkBreachTrashSource !== undefined
    ) {
      expect(next.action.payload?.runnerTrashRewardOfferCredits).toBe(2);
      const ranked = next.alternatives?.find((a) => !a.selected && !a.excluded);
      expect(ranked).toBeDefined();
      const alternative = playerInput(
        s,
        "current-alternative",
      ).legalActions.find((a) => a.actionId === ranked?.actionId)!;
      expect(alternative).toBeDefined();
      savedAlternative = { state: s, action: alternative };
      solo = true;
    }
    s = submit(s, next.action, next.choices);
  }
  expect(s.run).toBeUndefined();
  expect(solo).toBe(true);
  expect(s.runner.credits).toBeGreaterThan(8);
  expect(s.corp.hq.length).toBeLessThan(4);
  replay(f.state, s);
  expect(savedAlternative).toBeDefined();
  const alt = savedAlternative!;
  let other = submit(alt.state, alt.action);
  if (alt.action.type === "decline_trash")
    expect(other.runner.credits).toBe(alt.state.runner.credits);
  else {
    expect(alt.action.type).toBe("trash_accessed_card");
    expect(other.runner.credits).toBe(alt.state.runner.credits + 1);
  }

  for (let i = 0; i < 20 && other.run; ++i) {
    const next = native(other, "current-alternative");
    other = submit(other, next.action, next.choices);
  }
  expect(other.run).toBeUndefined();
  replay(f.state, other);
});
