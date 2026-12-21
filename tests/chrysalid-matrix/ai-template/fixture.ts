import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
const resources = [734, 651] as const;
export const deck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r001-ai-template-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 1038, quantity: 1 },
    ...resources.map((id) => ({ id, quantity: 1 })),
  ],
};
export function encounterFixture(
  installResources: boolean,
  iceDefinitionId = 98,
) {
  let s = createGameAfterSetup({
    seed: "cm-r001",
    runnerDeck: deck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: iceDefinitionId, quantity: 1 },
      ],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const ice = putCorpIceOnServer(s, "hq", iceDefinitionId);
  s = toRunnerTurnFromCorpMain(s);
  s.corp.credits = 20;
  const program = moveRunnerCardToGrip(s, 1038);
  const a = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === program,
    ),
  );
  const targets = installResources
    ? resources.map((id) => installRunnerResourceForTest(a, id))
    : [];
  return { initial: a, program, ice, targets };
}
export function enter(s: GameState, ice: string) {
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  for (let i = 0; i < 10; i++) {
    if (s.timingPoint === "run.encounter_ice") return s;
    const actions = getLegalActions(s, s.activeSide);
    const a =
      actions.find((a) => a.type === "rez_ice" && a.source === ice) ??
      actions.find((a) => ["continue_run", "decline_rez"].includes(a.type));
    if (!a) throw Error("cannot enter encounter");
    s = apply(s, a);
  }
  throw Error("encounter bound exceeded");
}
