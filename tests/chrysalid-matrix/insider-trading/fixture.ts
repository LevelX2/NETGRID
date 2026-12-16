import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpRootInRemote,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
import {
  play as playRecall,
  pick as pickRecall,
} from "../voluntary-recall/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r030-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1067, quantity: 3 }],
};
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-r030-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[7, 1034, 1001, 449, 491, 435].map((id) => ({ id, quantity: 1 })),
  ],
};
function putPreparedAgenda(s: GameState, definition: number) {
  const id = putCorpRootInRemote(s, definition);
  s.cardInstances[id]!.advancementCounters = 9;
  return id;
}
function score(s: GameState, id: string) {
  return apply(
    s,
    offer(
      s,
      "corp",
      (a) => a.type === "score_agenda" && a.payload?.cardId === id,
    ),
  );
}
export function ready({ asset = true, pay = false, defended = false } = {}) {
  let s = createGameAfterSetup({ seed: "cm-r030", runnerDeck, corpDeck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  // Install both before play; preparation is the replay's starting snapshot.
  const project = putPreparedAgenda(s, 1001);
  const assetAgenda = asset ? putPreparedAgenda(s, 7) : undefined;
  if (assetAgenda) {
    s.corp.servers.find((server) => server.id === "r1")!.root = [project];
    s.corp.servers.push({
      id: "r2",
      kind: "remote",
      label: "Remote 2",
      ice: [],
      root: [assetAgenda],
    });
    s.cardInstances[assetAgenda]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "r2",
    };
  }
  const recall = moveCorpCardToHq(s, 1034);
  const cards = Object.entries(s.cardInstances)
    .filter(([, c]) => c.definitionId === 1067)
    .map(([id]) => id);
  for (const id of cards) {
    s.runner.stack = s.runner.stack.filter((known) => known !== id);
    s.runner.grip = s.runner.grip.filter((known) => known !== id);
    s.runner.grip.push(id);
    s.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  s.corp.badPublicity = 3;
  s.corp.credits = 10;
  s.runner.credits = 0;
  // An auditable economy comparison: the three copies are the only grip
  // offers; all other cards remain in the actual legal Stack.
  for (const id of s.runner.grip.filter((id) => !cards.includes(id))) {
    s.runner.grip = s.runner.grip.filter((candidate) => candidate !== id);
    s.runner.stack.push(id);
    s.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  if (defended) {
    for (const [fort, definition] of [
      ["hq", 449],
      ["rd", 491],
      ["archives", 435],
    ] as const) {
      const card = putCorpIceOnServer(s, fort, definition);
      s.cardInstances[card]!.rezzed = true;
      s.cardInstances[card]!.faceup = true;
    }
  }
  const before = s;
  s = score(s, project);
  if (assetAgenda) s = score(s, assetAgenda);
  if (pay) {
    s = pickRecall(playRecall(s, recall), 1);
    s = apply(
      s,
      offer(s, "corp", (a) => a.type === "forgo_action"),
    );
  }
  const corp = s;
  s = toRunnerTurnFromCorpMain(s);
  return { before, corp, runner: s, cards, project, assetAgenda };
}
export function offers(s: GameState, cards: string[]) {
  return getLegalActions(s, "runner").filter(
    (a) => a.type === "play_event" && cards.includes(a.source),
  );
}
export function paid() {
  const f = ready({ pay: true });
  return { ...f, after: apply(f.runner, offers(f.runner, f.cards)[0]!) };
}
