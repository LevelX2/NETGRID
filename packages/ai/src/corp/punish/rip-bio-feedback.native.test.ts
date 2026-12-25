import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import {
  applyAction,
  hashState,
  getPlayerView,
  quoteCorpPunishRoute,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  bioFeedback,
  bioFeedbackFixture,
} from "../../../../../tests/cards/bio-feedback/fixture";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

function corpAi(state: GameState) {
  const i = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: `${state.matchId}:${state.stateVersion}:bio`,
    ownDeckSnapshot: {
      deckSnapshotId: "bio-corp",
      side: "corp",
      cards: [{ cardId: bioFeedback, quantity: 1 }],
    },
  });
  const pick = chooseAiAction(i, {
    quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(state, request),
  });
  expect(pick).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = i.legalActions.find((a) => a.actionId === pick.actionId)!;
  expect(action).toBeDefined();
  return {
    action,
    choices: pick.selectedChoices,
    alternatives: pick.decisionDebug?.actionAlternatives,
    legal: i.legalActions,
  };
}
function play(
  s: GameState,
  a: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `bio:${s.stateVersion}:${a.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
function replay(s: GameState, after: GameState) {
  expect(
    replayEvents(s, after.eventLog.slice(s.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}
it("natively chooses the lethal operation, pays three credits and selects two exact public cybernetics", () => {
  const f = bioFeedbackFixture({ seed: "bio-native", credits: 3 });
  for (const id of f.state.runner.grip.slice(1)) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
  }
  for (const id of f.state.corp.hq.filter((id) => id !== f.source)) {
    removeFromAllZones(f.state, id);
    f.state.corp.archives.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      faceup: false,
      zone: { side: "corp", zone: "archives" },
    });
  }
  const opening = corpAi(f.state);
  expect(opening.action).toMatchObject({
    type: "play_operation",
    source: f.source,
    costs: [{ clicks: 1, credits: 3 }],
  });
  const offered = play(f.state, opening.action, opening.choices);
  expect(offered.corp.credits).toBe(0);
  const targets = corpAi(offered);
  const selected = targets.choices?.selectedOptionIds;
  if (!Array.isArray(selected) || !selected.every((id): id is string => typeof id === "string"))
    throw Error("missing native Cybernetics selection");
  expect(selected).toHaveLength(2);
  expect(targets.choices?.choiceId).toBe(offered.pendingChoice!.choiceId);
  const choice = getPlayerView(offered, "corp").pendingChoice!;
  expect(choice.choiceId).toBe(offered.pendingChoice!.choiceId);
  const physicalTarget = (ref: unknown) => {
    const matches = f.targets.filter(id => publicInstallationOf(offered, id) === ref);
    expect(matches).toHaveLength(1);
    expect(offered.pendingChoice!.options.some(o => o.value === matches[0])).toBe(true);
    return matches[0]!;
  };
  const pickedOptions = selected.map(id => {
    const option = choice.options.find(o => o.id === id);
    expect(option).toBeDefined();
    return option!;
  });
  const ids = pickedOptions.map(o => physicalTarget(o.value));
  expect(new Set(ids).size).toBe(2);
  const result = play(offered, targets.action, targets.choices);
  expect(result.winner).toBe("corp");
  expect(result.runner.rig.hardware).toContain(f.ordinary);
  expect(ids.every((id) => result.runner.heap.includes(String(id)))).toBe(true);
  expect(result.eventLog.at(-1)?.publicPayload).toMatchObject({
    damageAmount: 2,
    corpHardwareDamageTrashedCount: 2,
    unpreventableDamage: true,
  });
  const almost = choice.options.find(
    (o) => !Array.isArray(selected) || !selected.includes(o.id),
  )!;
  const alternate = play(offered, targets.action, {
    choiceId: offered.pendingChoice!.choiceId,
    selectedOptionIds: [pickedOptions[0]!.id, almost.id],
  });
  expect(alternate.winner).toBe("corp");
  expect(alternate.runner.heap).toContain(physicalTarget(almost.value));
  const best = opening.alternatives?.find((o) => !o.selected && !o.excluded);
  const instead = opening.legal.find((l) => l.actionId === best?.actionId)!;
  expect(instead).toBeDefined();
  const deferred = play(f.state, instead);
  expect(deferred.winner).not.toBe("corp");
  replay(f.state, result);
  replay(f.state, alternate);
  replay(f.state, deferred);
});
