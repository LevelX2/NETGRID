import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerProgramForTest,
  moveCorpCardToHq,
  scoreCorpAgendaForTest,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enter } from "../ai-template/fixture";
import { apply, offer } from "../lobe-yank/fixture";

export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export { choose } from "../../maintenance-window/repair-reactive-group/fixture";
export { enter } from "../ai-template/fixture";

const breakerId = 233;
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c024-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[1024, 98, 99, 446]
      .filter((id) => !DEMO_DECKS.demo_corp_001.cards.some((c) => c.id === id))
      .map((id) => ({ id, quantity: 1 })),
  ],
};
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-c024-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: breakerId, quantity: 1 }],
};
export function voicemail(
  params: {
    balance?: number;
    rezzed?: boolean;
    otherIce?: boolean;
    withBreaker?: boolean;
  } = {},
) {
  const {
    balance = 1,
    rezzed = true,
    otherIce = false,
    withBreaker = false,
  } = params;
  let s = createGameAfterSetup({ seed: "cm-c024", corpDeck, runnerDeck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const ice = putCorpIceOnServer(s, "hq", 1024);
  s.cardInstances[ice]!.faceup = rezzed;
  s.cardInstances[ice]!.rezzed = rezzed;
  if (otherIce) {
    putCorpIceCopyOnServer(s, "rd", 98);
    const rd = s.corp.servers.find((server) => server.id === "rd")!.ice[0]!;
    s.cardInstances[rd]!.rezzed = true;
    s.cardInstances[rd]!.faceup = true;
    // Use a distinct title; fixtures must avoid reusing an existing instance.
    putCorpIceOnServer(s, "rd", 446);
    putCorpIceOnServer(s, "archives", 99);
  }
  s = toRunnerTurnFromCorpMain(s);
  s.corp.credits = balance;
  s.runner.credits = 20;
  const breaker = withBreaker
    ? installRunnerProgramForTest(s, breakerId)
    : undefined;
  return { s, ice, breaker, corpDeck, runnerDeck };
}

export function approach(initial: GameState, source: string) {
  return enter(initial, source);
}
export function proceed(state: GameState) {
  return apply(
    state,
    offer(state, "runner", (a) => a.type === "continue_run"),
  );
}

export function nativeRunnerRedirectSetup(stoppingAlternatives: boolean) {
  const withCards = (deck: typeof DEMO_DECKS.demo_corp_001, ids: number[]) => ({
    ...deck,
    cards: [
      ...deck.cards.filter((card) => !ids.includes(card.id)),
      ...ids.map((id) => ({ id, quantity: id === 491 ? 3 : 1 })),
    ],
  });
  const aiDeck = withCards(DEMO_DECKS.demo_corp_001, [1024, 599, 617, 491]);
  let s = createGameAfterSetup({
    seed: `cm-c024-native-redirect-${stoppingAlternatives}`,
    corpDeck: aiDeck,
    runnerDeck,
    traceRulesProfile: "modern_open",
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s.corp.credits = 30;
  s.corp.clicks = 10;
  const source = moveCorpCardToHq(s, 1024);
  s = apply(
    s,
    offer(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === "new_remote",
    ),
  );
  const zone = s.cardInstances[source]!.zone;
  if (zone.zone !== "serverIce")
    throw Error("Native Voicemail ICE not installed");
  const serverId = zone.serverId;
  const agenda = moveCorpCardToHq(s, 588);
  s = apply(
    s,
    offer(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === serverId,
    ),
  );
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "advance_card" && a.source === agenda),
  );
  scoreCorpAgendaForTest(s, 599);
  scoreCorpAgendaForTest(s, 617);
  if (stoppingAlternatives)
    for (const id of ["hq", "rd", "archives"] as const) {
      // Bind each unique deck instance independently; the generic fixture's
      // convenience helper excludes only the ICE on the current fort.
      const card = Object.values(s.cardInstances).find(
        (c) => c.definitionId === 491 && c.zone.zone !== "serverIce",
      )!;
      const instance = card.instanceId;
      removeFromAllZones(s, instance);
      s.corp.servers
        .find((candidate) => candidate.id === id)!
        .ice.push(instance);
      s.cardInstances[instance] = {
        ...card,
        zone: { side: "corp", zone: "serverIce", serverId: id },
        faceup: true,
        rezzed: true,
      };
    }
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 10;
  return { s, ice: source, serverId, runnerDeck };
}
