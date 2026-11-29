import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";

export function offered(
  s: GameState,
  side: Side,
  p: (a: LegalAction) => boolean,
) {
  const a = getLegalActions(s, side).find(p);
  if (!a) throw Error(`Missing ${side} ${s.timingPoint} offer`);
  return a;
}
export function apply(
  s: GameState,
  a: LegalAction,
  selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"],
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(`${r.error.code}: ${r.error.message}`);
  return r.state;
}
export function networkExpansionFixture() {
  let s = createGameAfterSetup({
    seed: "normal-network-expansion-20261129",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 667, quantity: 3 },
        { id: 635, quantity: 3 },
        { id: 98, quantity: 3 },
      ],
    },
  });
  s = apply(
    s,
    offered(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s.corp.credits = 30;
  for (const id of s.corp.hq) {
    s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    s.corp.rd.push(id);
  }
  s.corp.hq = [];
  const agenda = putCorpRootInRemote(s, 667);
  s.cardInstances[agenda]!.advancementCounters = 4;
  putCorpIceOnServer(s, "hq", 635);
  putCorpIceOnServer(s, "rd", 98);
  const first = moveCorpCardToHq(s, 589),
    second = moveCorpCardToHq(s, 590),
    before = structuredClone(s);
  s = apply(
    s,
    offered(s, "corp", (a) => a.type === "score_agenda" && a.source === agenda),
  );
  return { state: s, before, agenda, first, second };
}
export function nativeInput(state: GameState, side: Side) {
  const counts = new Map<number, number>();
  for (const [, instance] of Object.entries(state.cardInstances).filter(
    ([id, c]) => c.owner === side && id !== state[side].identity,
  ))
    counts.set(
      instance.definitionId,
      (counts.get(instance.definitionId) ?? 0) + 1,
    );
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: `final-support-${side}`,
      side,
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}

export function overhaulFixture(targetDefinitionId = 652) {
  let state = createGameAfterSetup({
    seed: "normal-overhaul-20261129",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 669, quantity: 3 },
        { id: 652, quantity: 2 },
        { id: 626, quantity: 2 },
      ],
    },
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state.corp.credits = 30;
  const source = moveCorpCardToHq(state, 669),
    target = putCorpRootInRemote(state, targetDefinitionId);
  state.cardInstances[target]!.rezzed = true;
  state.cardInstances[target]!.faceup = true;
  state.cardInstances[target]!.maintenance = true;
  return { state, source, target };
}
