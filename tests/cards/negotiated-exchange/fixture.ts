import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  createMechanicFixtureGameAfterSetup,
  installRunnerHardwareForTest,
  moveCorpCardToHq,
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";

export const corporatePayoff = 1286;

export function payoffFixture() {
  const state = createMechanicFixtureGameAfterSetup({
    seed: "negotiated-exchange-payoff",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (entry) => ![corporatePayoff, 635, 588].includes(entry.id),
        ),
        { id: corporatePayoff, quantity: 1 },
        { id: 635, quantity: 2 },
        { id: 588, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter((entry) => entry.id !== 668),
        { id: 668, quantity: 2 },
      ],
    },
  });
  let start = apply(state, "corp", (a) => a.type === "mandatory_draw");
  start.corp.clicks = 7; // Paid setup actions precede the tested origin.
  start.corp.credits = 30;
  const source = moveCorpCardToHq(start, corporatePayoff);
  const installed = [635, 635, 588].map((definitionId) => {
    const id = [...start.corp.hq, ...start.corp.rd].find(
      (candidate) =>
        start.cardInstances[candidate]?.definitionId === definitionId,
    );
    if (!id) throw Error("negotiation_fixture_card_unavailable");
    start.corp.rd = start.corp.rd.filter((candidate) => candidate !== id);
    if (!start.corp.hq.includes(id)) start.corp.hq.push(id);
    start.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    start = apply(
      start,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.serverId === "new_remote",
    );
    return id;
  });
  const [ownUnrezzed, alternate, agenda] = installed as [
    string,
    string,
    string,
  ];
  const hardware = installRunnerHardwareForTest(start, 668);
  start.corp.credits = 6;
  start.runner.credits = 2;
  return { start, source, ownUnrezzed, alternate, hardware, agenda };
}

export function playPayoff(f: ReturnType<typeof payoffFixture>) {
  return apply(
    f.start,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.source,
  );
}

export function chooseExchangeValue(state: GameState, value: string | number) {
  const choice = state.pendingChoice!;
  const option = choice.options.find((entry) => entry.value === value);
  if (!option) throw Error("negotiated_exchange_test_missing_option");
  return applyChoice(state, choice.side, option.id);
}
