import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c030-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[1030, 1001, 427].map((id) => ({ id, quantity: 1 })),
  ],
};
export function perpetual({
  local = true,
  credits = 20,
}: { local?: boolean; credits?: number } = {}) {
  let s = createGameAfterSetup({ seed: "cm-c030", corpDeck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const target = putCorpRootInRemote(s, 1001);
  const remote = s.corp.servers.find((s) => s.id === "r1")!;
  const wrong = putCorpRootInRemote(s, 427);
  s.corp.servers.push({
    id: "r2",
    kind: "remote",
    label: "Remote 2",
    ice: [],
    root: local ? [wrong] : [wrong, target],
  });
  remote.root = remote.root.filter(
    (id) => !s.corp.servers.at(-1)!.root.includes(id),
  );
  for (const id of s.corp.servers.at(-1)!.root)
    s.cardInstances[id]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "r2",
    };
  const ice = putCorpIceOnServer(s, "r1", 1030);
  s.cardInstances[ice]!.faceup = true;
  s.cardInstances[ice]!.rezzed = true;
  s = toRunnerTurnFromCorpMain(s);
  s.corp.credits = credits;
  return { s, target, wrong, ice };
}
export function reach(s: GameState) {
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  for (let i = 0; i < 10; i++) {
    if (s.timingPoint === "run.encounter_ice") return s;
    const a = getLegalActions(s, s.activeSide).find(
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
    if (!a) throw Error("could not enter CM-C030 encounter");
    s = apply(s, a);
  }
  throw Error("CM-C030 encounter bound exceeded");
}
export function start(s: GameState) {
  const encounter = reach(s);
  return apply(
    encounter,
    offer(encounter, "runner", (a) => a.type === "continue_run"),
  );
}
export function resolve(s: GameState, id: string) {
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "resolve_choice"),
    { choiceId: s.pendingChoice!.choiceId, selectedOptionIds: [id] },
  );
}
