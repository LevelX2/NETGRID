import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  thaneFixture,
  thaneId,
  handDefinitions,
} from "../../../../../tests/cards/thane-kent/fixture";
import {
  clytonId,
  hitOnRdId,
} from "../../../../../tests/cards/cyberpunk-breach/fixture";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";

function trim(s: GameState, ids: string[]) {
  for (const id of s.runner.grip.slice()) {
    if (ids.includes(id)) continue;
    removeFromAllZones(s, id);
    s.runner.stack.push(id);
    Object.assign(s.cardInstances[id]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "stack" },
    });
  }
}
function choose(s: GameState, branch: string) {
  const side = s.pendingChoice?.side ?? s.activeSide;
  const input = buildAiDecisionInput(s, side, {
    decisionId: `${s.matchId}:${branch}:${s.stateVersion}:${side}`,
    profileId: `thane-${branch}`,
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: `thane-native-${side}`,
      side,
      cards: (side === "runner"
        ? [
            thaneId,
            clytonId,
            hitOnRdId,
            handDefinitions.odd,
            handDefinitions.zero,
            handDefinitions.nonhardware,
          ]
        : [493, 529, 102]
      ).map((cardId) => ({
        cardId,
        quantity: cardId === handDefinitions.odd ? 2 : 1,
      })),
    },
  });
  const d = chooseAiAction(input);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(action).toBeDefined();
  return {
    action,
    choices: d.selectedChoices,
    ranked: d.decisionDebug?.actionAlternatives,
  };
}
function submit(
  s: GameState,
  action: LegalAction,
  picks?: PlayerAction["selectedChoices"],
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `thane-native-${s.stateVersion}-${action.actionId}`,
    ...(picks ? { selectedChoices: picks } : {}),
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

it("sells a real duplicate for three and leaves useful or zero-paying alternatives in grip", () => {
  const f = thaneFixture({ seed: "thane-native-discard", hardwired: true });
  trim(f.state, [
    f.hand.odd,
    f.hand.duplicate,
    f.hand.zero,
    f.hand.nonhardware,
  ]);
  f.state.runner.clicks = 1;
  const head = choose(f.state, "pay");
  expect(head.action.payload).toMatchObject({
    salvageDiscardDefinitionId: handDefinitions.odd,
    salvageRewardCredits: 3,
  });
  const after = submit(f.state, head.action, head.choices);
  expect(after.runner.credits).toBe(3);
  expect(after.runner.grip).toHaveLength(3);
  expect(after.runner.grip).toContain(f.hand.zero);
  expect(after.runner.grip).toContain(f.hand.nonhardware);
  const legal = getLegalActions(f.state, "runner");
  const ranked = head.ranked?.find((a) => !a.selected && !a.excluded);
  expect(ranked).toBeDefined();
  const alternative = legal.find((a) => a.actionId === ranked?.actionId)!;
  const comparative = submit(f.state, alternative);
  expect(comparative.runner.credits).toBeLessThanOrEqual(3);
  const gain = submit(f.state, legal.find((a) => a.type === "gain_credit")!);
  expect(gain.runner.credits).toBe(1);
  expect(gain.runner.grip).toHaveLength(4);
  for (const s of [after, comparative, gain]) replay(f.state, s);
});

it("keeps thin grip instead of discarding for zero and chooses the native Tech route when the actual card is installed", () => {
  const f = thaneFixture({
    seed: "thane-native-real-tech",
    credits: 8,
    targets: [493, 529, 102],
  });
  trim(f.state, [f.source, f.hand.zero]);
  const head = choose(f.state, "tech");
  expect(head.action.type).toBe("play_event");
  expect(head.action.source).toBe(f.source);
  const origin = f.state;
  let s = submit(origin, head.action, head.choices);
  let accesses = 0,
    freeTrash = 0,
    paidTrash = 0;
  for (let i = 0; i < 20 && s.run; ++i) {
    const next = choose(s, "tech");
    if (next.action.type === "access_card") accesses++;
    if (next.action.payload?.cyberpunkBreachTrashSource === hitOnRdId)
      freeTrash++;
    else if (next.action.type === "trash_accessed_card")
      paidTrash += next.action.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
    s = submit(s, next.action, next.choices);
  }
  expect(s.run).toBeUndefined();
  expect(accesses).toBe(2);
  expect(freeTrash).toBe(1);
  expect(paidTrash).toBe(1);
  expect(s.runner.credits).toBe(8 - paidTrash);
  expect(s.runner.grip).toContain(f.hand.zero);
  replay(origin, s);
  const basic = getLegalActions(origin, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  )!;
  let other = submit(origin, basic);
  let ordinary = 0;
  for (let i = 0; i < 20 && other.run; ++i) {
    const next = choose(other, "ordinary");
    if (next.action.type === "access_card") ordinary++;
    other = submit(other, next.action, next.choices);
  }
  expect(other.run).toBeUndefined();
  expect(ordinary).toBe(1);
  expect(other.runner.credits).toBe(8);
  replay(origin, other);
});
