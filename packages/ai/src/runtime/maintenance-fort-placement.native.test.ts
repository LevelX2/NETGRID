import { corpFortSupportRezPreparationSignals } from "../corp/defense/fort-support-rez-preparation";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { corpIceReservePreparationSignal } from "../corp/defense/ice-reserve";
import { corpGenericDefensePriorityClass } from "../plans/corp-defense-funding-contract";
import { afterEach, expect, it } from "vitest";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import {
  classicFormatProfile,
  createDeckSnapshot,
  type EditableDeck,
} from "@netgrid/decks";
import {
  applyAction,
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  apply,
  applyChoice,
  moveCorpCardCopyToHq,
  moveCorpCardToArchives,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { toSuccess } from "../../../../tests/maintenance-window/identification-please/fixture";
import { RUNTIME_CARDS } from "../ai-hints";
import {
  standardDeck,
  deckDefinition,
} from "../simulation/last-call-at-rd.test-support";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import type { GameState } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);

function snapshot(id: string) {
  const d = standardDeckCatalogData.decks.find((d) => d.standardDeckId === id)!;
  const profile = classicFormatProfile("revised_constructed");
  return createDeckSnapshot(
    {
      ...d,
      deckId: d.standardDeckId,
      deckVersion: d.version,
      createdAt: "2026-12-12",
      updatedAt: "2026-12-12",
      formatProfileId: profile.profileId,
      formatProfileVersion: profile.version,
    } as EditableDeck,
    { profile, cardsById: RUNTIME_CARDS },
    {
      snapshotId: "simulation-test",
      rulesBaselineId: profile.rulesBaselineIds[0]!,
    },
  );
}

const tollDeck = "standard_corp_zoll_oder_zunder";
const reserveDeck = "standard_corp_noch_eine_tuer";
function fixture(deck = tollDeck) {
  const state = apply(
    createGameAfterSetup({
      seed: "fort-placement",
      rulesFormatId: "revised_constructed",
      corpDeck: deckDefinition(standardDeck(deck)),
      runnerDeck: deckDefinition(
        standardDeck("standard_runner_restwert_express"),
      ),
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  state.corp.clicks = 1;
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(12);
  return { state, builder };
}
function choose(state: GameState, deck = tollDeck) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: snapshot(deck),
  });
  const decision = chooseAiAction(input);

  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return { action, next: result.state, decision, input };
}

it.each([
  [1241, 12, "r1"],
  [723, 12, "r1"],
  [723, 4, "r1"],
  [723, 3, "rd"],
  [723, 2, "rd"],
] as const)(
  "places a toll with receiver %i and %i credits on %s",
  (receiver, credits, serverId) => {
    const { state, builder } = fixture();
    builder
      .withCorpCardInHq(725)
      .withCorpRemoteRoot("r1", receiver)
      .withCorpCredits(credits);
    const { action, input } = choose(state);
    expect(
      input.legalActions
        .filter((a) => a.type === "install_card")
        .map((a) => a.payload?.serverId),
    ).toEqual(expect.arrayContaining(["rd", "r1"]));
    expect(action).toMatchObject({
      type: "install_card",
      payload: { serverId },
    });
  },
);

it.each([
  ["acute", 1, "material", "hq"],
  ["material", 0, "acute", "rd"],
  ["terminal", 0, "acute", "hq"],
  ["acute", 1, "terminal", "rd"],
] as const)(
  "directs the same funded toll to a decisive or recently breached central (%s, %i, %s)",
  (hq, successful, rd, expected) => {
    const { state, builder } = fixture();
    builder
      .withCorpCardInHq(725)
      .withCorpCardInHq(1241)
      .withCorpRemoteRoot("r1", 723);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot(tollDeck),
    });
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
    });
    const evidence = (
      threat: "material" | "acute" | "terminal",
      recent: number,
    ) => ({
      threat,
      installedIceCount: 0,
      expectedAgendaLoss: { numerator: 1, denominator: 2 },
      expectedTrashableLoss: { numerator: 0, denominator: 1 },
      accessibleCardCount: 1,
      isMultiaccess: false,
      recentRunOrAccessEvents: recent,
      recentSuccessfulAccessRunnerTurns: recent,
      serverBoundEffectIds: [],
    });
    const targets = corpFortSupportRezPreparationSignals(
      input,
      candidates,
      [],
      {
        status: "known",
        selectedServerId: expected === "hq" ? "rd" : "hq",
        canonicalNearTieCandidateServerIds: [],
        hqHold: { status: "ineligible" },
        evidence: {
          hq: evidence(hq, successful),
          rd: evidence(rd, rd === "acute" ? 1 : 0),
        },
      },
    );
    expect(targets.map((s) => s.serverId)).toEqual([expected]);
  },
);

it.each([true, false])(
  "pairs the delivery only with an active toll (rezzed=%s)",
  (rezzed) => {
    const { state, builder } = fixture();
    builder
      .withCorpCardInHq(723)
      .withCorpRemoteRoot("r1", 725, 0, { rezzed, faceup: rezzed });
    const { action, next } = choose(state);
    expect(action).toMatchObject({
      type: "install_card",
      payload: { serverId: rezzed ? "r1" : "new_remote" },
    });
    if (!rezzed) return;
    const toll = toSuccess(
      apply(
        toRunnerTurnFromCorpMain(next),
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      ),
    );
    const paid = applyChoice(toll, "runner", "pay");
    const first = apply(paid, "runner", (a) => a.type === "access_card");
    expect(first.run?.accessedCardId).toBe(
      state.corp.servers.find((s) => s.id === "r1")!.root[0],
    );
    const remaining = apply(first, "runner", (a) => a.type === "decline_trash");
    const access = apply(remaining, "runner", (a) => a.type === "access_card");
    const payment = choose(access);
    expect(payment.decision.selectedChoices?.selectedOptionIds).toEqual([
      "pay",
    ]);
    expect(payment.next.runner.grip).toHaveLength(
      access.runner.grip.length - 3,
    );
    const replay = replayEvents(
      state,
      payment.next.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(payment.next));
  },
);

it("spreads idle bays on overflow without claiming stocked ICE", () => {
  const { state, builder } = fixture(reserveDeck);
  builder.withCorpRemoteRoot("hq", 1229);
  const spare = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 1229,
  )!;
  state.corp.rd.splice(state.corp.rd.indexOf(spare), 1);
  state.corp.hq.push(spare);
  state.cardInstances[spare]!.zone = { side: "corp", zone: "hq" };
  for (const id of [688, 688, 688, 688, 1243]) moveCorpCardCopyToHq(state, id);
  expect(state.corp.hq).toHaveLength(6);
  const { action } = choose(state, reserveDeck);
  expect(action).toMatchObject({
    type: "install_card",
    payload: { serverId: "rd" },
  });
});

it("ranks the scoring fort above central reserve placements without overriding the immediate score project", () => {
  const { state, builder } = fixture(reserveDeck);
  state.corp.clicks = 2;
  builder.withCorpCardInHq(1229).withCorpRemoteRoot("r1", 1243);
  moveCorpCardToArchives(state, 703, false);
  const { action, input } = choose(state, reserveDeck);
  // The higher priority score project still requests immediate ICE.
  expect(action.type).toBe("draw_card");
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
  });
  const placements = candidates.flatMap(
    (c) => corpIceReservePreparationSignal(input, c, [], undefined) ?? [],
  );
  const remote = placements.find((p) => p.serverId === "r1")!;
  expect(remote.installedAccessReceiver).toBe("agenda");
  for (const id of ["hq", "rd"]) {
    const central = placements.find((p) => p.serverId === id)!;
    expect(corpGenericDefensePriorityClass([remote])).toBe(
      corpGenericDefensePriorityClass([central]),
    );
    expect(remote.value).toBeGreaterThan(central.value);
  }
});
