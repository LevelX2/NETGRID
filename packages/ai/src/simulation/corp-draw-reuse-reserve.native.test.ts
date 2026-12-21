import {
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getPlayerView,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";

const first = 408; // Corporate War
const second = 415; // Hostile Takeover
const wall = 449; // Data Wall

function opening() {
  const standard = ORIGINALSET_DEFAULT_DECKS.corp;
  const start = createGameAfterSetup({
    seed: "native-paid-rez-fort-reuse",
    corpDeck: {
      ...standard,
      cards: [
        ...standard.cards.filter((c) => ![first, second, wall].includes(c.id)),
        ...[first, second, wall].map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
  });
  const s = play(start, read(start, "corp", "mandatory_draw"));
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(second)
    .withCorpRemoteRoot(
      "r1",
      first,
      CARD_DEFINITIONS_BY_ID[first]!.advancementRequirement!,
    )
    .withCorpIceOnServer("r1", wall)
    .withCorpCredits(2)
    .withRunnerCredits(0);
  expect(validateGameState(s).ok).toBe(true);
  return s;
}

function scenario(earlyRez: boolean, credit: 0 | 1) {
  const initial = opening();
  let s = initial;
  const old = s.corp.servers.find((x) => x.id === "r1")!;
  const [agendaA] = old.root;
  const [ice] = old.ice;
  const [agendaB] = s.corp.hq;
  const step = (side: Side, type: LegalAction["type"], source?: string) =>
    (s = play(s, read(s, side, type, source)));
  function startRun() {
    s = play(s, read(s, "runner", "start_run", undefined, old.id));
  }
  function finishStopped() {
    for (let i = 0; i < 6 && s.run; i++) step("runner", "continue_run");
    expect(s.run).toBeUndefined();
    expect(s.eventLog.at(-1)?.publicPayload.result).toBe("ended");
  }
  step("corp", "end_turn");
  if (earlyRez) {
    startRun();
    step("corp", "rez_ice", ice);
    expect(s.corp.credits).toBe(1);
    finishStopped();
  } else expect(s.corp.credits).toBe(2);
  step("runner", "end_turn");
  step("corp", "mandatory_draw");
  step("corp", "score_agenda", agendaA);
  expect(s.corp.credits).toBe(0);
  const same = () => s.corp.servers.find((server) => server.id === old.id)!;
  expect(same()).toMatchObject({ root: [], ice: [ice] });
  s = play(s, read(s, "corp", "install_card", agendaB, old.id));
  if (credit) step("corp", "gain_credit");
  expect(s.corp.credits).toBe(credit);
  const view = getPlayerView(s, "corp");
  const visible = view.servers.find((server) => server.id === old.id)!.ice[0]!;
  expect(visible).toMatchObject({
    known: true,
    instanceId: ice,
    rezzed: earlyRez,
  });
  const quote = visible.effectiveRezCostQuote;
  const required = visible.rezzed
    ? 0
    : quote?.complete
      ? quote.finalCredits
      : undefined;
  if (!earlyRez)
    expect(quote).toMatchObject({
      context: "installed",
      cardId: ice,
      targetServerId: old.id,
      expiresAtStateVersion: s.stateVersion,
    });
  expect(required).toBe(earlyRez ? 0 : 1);
  step("corp", "end_turn");
  startRun();
  const options = actions(s, "corp", "rez_ice", ice);
  expect(options).toHaveLength(!earlyRez && credit ? 1 : 0);
  if (earlyRez || credit) {
    if (!earlyRez) step("corp", "rez_ice", ice);
    finishStopped();
    expect(same()).toMatchObject({ root: [agendaB], ice: [ice] });
    expect(getPlayerView(s, "runner").own.agendaPoints).toBe(0);
    expect(credit - s.corp.credits).toBe(required);
  } else {
    step("corp", "decline_rez");
    for (let i = 0; i < 6 && !actions(s, "runner", "access_card").length; i++)
      step("runner", "continue_run");
    step("runner", "access_card");
    step("runner", "steal_agenda", agendaB);
    expect(s.runner.scoreArea).toContain(agendaB);
    expect(s.corp.credits).toBe(0);
  }
  verifyReplay(initial, s);
}

it.each([
  [true, 0],
  [false, 1],
  [false, 0],
] as const)(
  "checks second protection after early Rez %s with %i newly funded credits",
  scenario,
);
