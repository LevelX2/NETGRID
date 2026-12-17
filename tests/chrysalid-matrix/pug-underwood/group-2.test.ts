import { expect, it } from "vitest";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enter } from "../ai-template/fixture";
import { apply, assertReplay, offer, pugInstall } from "./fixture";

it("AI Template pays with a different Runner resource, causing a second real Tank departure while the ICE is only passed", () => {
  let s = createGameAfterSetup({
    seed: "cm-group2-ai-template-kelp",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 98, quantity: 1 }],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        ...[1038, 1055, 678].map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const ice = putCorpIceOnServer(s, "hq", 98);
  s = toRunnerTurnFromCorpMain(s);
  s.corp.credits = 20;
  const program = moveRunnerCardToGrip(s, 1038);
  const tank = moveRunnerCardToGrip(s, 1055);
  const other = moveRunnerCardToGrip(s, 678);
  for (const id of [program, tank, other]) s = apply(s, pugInstall(s, id));
  const encounter = enter(s, ice);
  const passed = apply(
    encounter,
    offer(
      encounter,
      "runner",
      (a) => a.source === program && a.payload?.sacrificeCardId === other,
    ),
  );
  expect(passed.specialZones?.removedFromGame).toContain(program);
  expect(passed.runner.heap).toEqual(expect.arrayContaining([tank, other]));
  expect(passed.run?.fullyBrokenIceIds ?? []).not.toContain(ice);
  expect(
    passed.run?.lastPassedIceId === ice ||
      passed.run?.position.kind === "server",
  ).toBe(true);
  assertReplay(encounter, passed);
});
