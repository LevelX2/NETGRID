import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  createMechanicFixtureGameAfterSetup,
  installRunnerHardwareForTest,
  moveCorpCardToHq,
  apply,
  applyChoice,
  applyChoices,
  moveRunnerCardCopyToGrip,
  scoreRunnerAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";

export const corporatePayoff = 1286;
export const corporateBribery = 1287;
export const publicKnowledge = 1288;
export const hiddenInformation = 1289;
export const retractionOffer = 1290;
export const insiderNegotiations = 1291;
export const wnsLicense = 1292;

export function payoffFixture(
  operationId = corporatePayoff,
  runnerExtraId?: number | number[],
) {
  const state = createMechanicFixtureGameAfterSetup({
    seed:
      operationId === corporatePayoff
        ? "negotiated-exchange-payoff"
        : "negotiated-exchange-bribery",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (entry) =>
            ![
              operationId,
              635,
              588,
              ...(operationId === publicKnowledge ? [1162] : []),
            ].includes(entry.id),
        ),
        { id: operationId, quantity: 1 },
        { id: 635, quantity: operationId === publicKnowledge ? 1 : 2 },
        ...(operationId === publicKnowledge ? [{ id: 1162, quantity: 2 }] : []),
        { id: 588, quantity: operationId === publicKnowledge ? 2 : 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter((entry) => entry.id !== 668),
        { id: 668, quantity: 2 },
        ...[runnerExtraId ?? []].flat().map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  let start = apply(state, "corp", (a) => a.type === "mandatory_draw");
  start.corp.clicks = 7; // Paid setup actions precede the tested origin.
  start.corp.credits = 30;
  const source = moveCorpCardToHq(start, operationId);
  const installed = (
    operationId === publicKnowledge
      ? [1162, 1162, 588, 588, 635]
      : [635, 635, 588]
  ).map((definitionId) => {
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
  return { start, source, ownUnrezzed, alternate, hardware, agenda, installed };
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

export function bindExchangeTargets(state: GameState, targets: string[]) {
  const choice = state.pendingChoice!;
  const selected = targets.map((target) => {
    const option = choice.options.find((item) => item.value === target);
    if (!option) throw Error("negotiated_exchange_test_missing_target");
    return option.id;
  });
  return applyChoices(state, choice.side, selected);
}

export function runnerNegotiationFixture(
  eventId = hiddenInformation,
  extraIds: number[] = [],
) {
  const prior = payoffFixture(corporatePayoff, [eventId, ...extraIds]);
  prior.start.corp.maxHandSize = prior.start.corp.hq.length + 1;
  const start = toRunnerTurnFromCorpMain(prior.start);
  const source = moveRunnerCardCopyToGrip(start, eventId);
  start.corp.credits = 6;
  start.runner.credits = 2;
  start.cardInstances[prior.ownUnrezzed]!.counters = { bug: 2, virus: 1 };
  start.cardInstances[prior.alternate]!.counters = { bug: 2 };
  start.cardInstances[prior.hardware]!.counters = { virus: 1 };
  start.purgeableRunnerVirusCounters = { corp: { thought: 2 } };
  return { ...prior, start, source };
}

export function playRunnerNegotiation(
  f: ReturnType<typeof runnerNegotiationFixture>,
) {
  return apply(
    f.start,
    "runner",
    (a) => a.type === "play_event" && a.source === f.source,
  );
}

export function bindCounterOccurrences(state: GameState, keys: string[]) {
  const choice = state.pendingChoice!;
  const selected: string[] = [];
  for (const key of keys) {
    const option = choice.options.find(
      (item) => item.value === key && !selected.includes(item.id),
    );
    if (!option) throw Error("negotiated_exchange_test_missing_counter");
    selected.push(option.id);
  }
  return applyChoices(state, choice.side, selected);
}

export function insiderNegotiationFixture() {
  const f = runnerNegotiationFixture(insiderNegotiations);
  scoreRunnerAgendaForTest(f.start, 588);
  return f;
}
