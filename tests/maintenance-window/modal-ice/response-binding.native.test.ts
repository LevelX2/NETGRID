import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { expect, it } from "vitest";
import {
  DEMO_DECKS,
  type AiDecisionInput,
  type ChoiceOption,
  type GameState,
  type VisiblePrintedTraceResponse,
} from "../../../packages/shared/src/index";
import {
  createGameAfterSetup,
  hashState,
} from "../../../packages/engine/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { printedModeTraceResponsesMatchView } from "../../../packages/ai/src/actions/printed-mode-trace-response-binding";
import { sanitizePrintedTraceResponseFrontier } from "../../../packages/ai/src/actions/printed-mode-trace-response-facts";
import { runnerRigAfterModeResponse } from "../../../packages/ai/src/corp/defense/subroutine-mode-value";
import { visibleRunnerRunPathCreditBudgetForRig } from "../../../packages/ai/src/run-analysis/visible-run-credit-budget";
import { apply, encounter, offer, openModes } from "./fixture";

type ModeQuote = NonNullable<ChoiceOption["subroutineModeQuote"]>;
function nativeInput(state: GameState) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === "corp")
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "trace-response-binding-native",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function quote(input: AiDecisionInput, id = "maintenance"): ModeQuote {
  const result = input.playerView.pendingChoice?.options.find(
    (option) => option.id === id,
  )?.subroutineModeQuote;
  if (!result) throw Error("Current native mode quote required");
  return result;
}
function bids(q: ModeQuote) {
  const result = q.outcomeQuote!.trace!.publicResponseFrontier!;
  if (!result.complete)
    throw Error("Complete native public responses required");
  return result.bids;
}
function frame(options: Parameters<typeof encounter>[2] = {}) {
  const f = encounter(658, 6, options),
    state = openModes(f.state);
  return { ...f, state, input: nativeInput(state) };
}

it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "binds both actual modes and every current %s response without mutation",
  (traceRulesProfile) => {
    const f = frame({ traceRulesProfile }),
      before = hashState(f.state),
      dto = JSON.stringify(f.input);
    expect(
      printedModeTraceResponsesMatchView(f.input, quote(f.input, "normal")),
    ).toBe(true);
    expect(printedModeTraceResponsesMatchView(f.input, quote(f.input))).toBe(
      true,
    );
    expect(JSON.stringify(f.input)).toBe(dto);
    expect(hashState(f.state)).toBe(before);
  },
);

it("keeps publicly costed Phantom/prevention replies and explicit unknowns correctly bound", () => {
  for (const options of [
    { transmitter: true },
    { support: 373 },
    { support: 210 },
  ] as const) {
    const f = frame(options),
      q = quote(f.input);
    expect(printedModeTraceResponsesMatchView(f.input, q)).toBe(true);
    if ("support" in options && options.support === 210)
      expect(q.outcomeQuote!.trace!.publicResponseFrontier).toMatchObject({
        complete: false,
        bids: [],
      });
  }
});

it("uses completed real maintenance income as one shared post-mode Corp ledger", () => {
  const f = encounter(658, 6, { scoredMaintenanceRewards: 1 });
  f.state.corp.credits = 1;
  const input = nativeInput(openModes(f.state)),
    q = quote(input);
  expect(input.playerView.own.credits).toBe(1);
  expect(q.outcomeQuote!.trace!.regularCreditBalance).toBe(3);
  expect(printedModeTraceResponsesMatchView(input, q)).toBe(true);
  for (const entry of bids(q))
    for (const response of entry.responses)
      expect(response.remainingCorpGeneralCredits).toBe(
        3 - response.corpGeneralCreditsSpent,
      );
});

const mutations: Array<
  [string, (input: AiDecisionInput, q: ModeQuote) => void]
> = [
  [
    "stale choice frame",
    (_input, q) => {
      q.stateVersion++;
    },
  ],
  [
    "different public rules profile",
    (_input, q) => {
      q.outcomeQuote!.trace!.profile = "classic_blind";
      const frontier = q.outcomeQuote!.trace!.publicResponseFrontier!;
      frontier.profile = "classic_blind";
      frontier.corpBidVisibility = "after_both_commit";
    },
  ],
  [
    "invented additional bid",
    (_input, q) => {
      bids(q)[1]!.bid++;
    },
  ],
  [
    "missing guaranteed-bid responses",
    (_input, q) => {
      bids(q).pop();
    },
  ],
  [
    "unspent Corp cash reused",
    (_input, q) => {
      bids(q)[1]!.responses[0]!.remainingCorpGeneralCredits++;
    },
  ],
  [
    "different bid-payment amount",
    (_input, q) => {
      const response = bids(q)[1]!.responses[0]!;
      response.corpGeneralCreditsSpent--;
      response.remainingCorpGeneralCredits++;
    },
  ],
  [
    "Runner cash reused",
    (_input, q) => {
      bids(q)[0]!.responses[0]!.remainingRunnerGeneralCredits++;
    },
  ],
  [
    "unbound public source consumed",
    (_input, q) => {
      bids(q)[0]!.responses[0]!.consumedPublicSourceIds.push("foreign");
    },
  ],
  [
    "unbound public source tapped",
    (_input, q) => {
      bids(q)[0]!.responses[0]!.tappedPublicSourceIds.push("foreign");
    },
  ],
  [
    "hidden rig with fabricated closed replies",
    (input, _q) => {
      input.playerView.opponent.rig!.push({
        instanceId: "hidden-slot",
        known: false,
        controller: "runner",
      });
    },
  ],
  [
    "guaranteed bid with a failure reply",
    (_input, q) => {
      const failure = structuredClone(
        bids(q)[0]!.responses.find(
          (response) => response.outcome === "failure",
        )!,
      );
      failure.corpGeneralCreditsSpent = bids(q)[1]!.bid;
      failure.remainingCorpGeneralCredits =
        q.outcomeQuote!.trace!.regularCreditBalance! -
        failure.corpGeneralCreditsSpent;
      bids(q)[1]!.responses.push(failure);
    },
  ],
];
it.each(mutations)("rejects relationally false %s", (_name, mutate) => {
  const f = frame(),
    q = quote(f.input);
  mutate(f.input, q);
  expect(
    sanitizePrintedTraceResponseFrontier(
      q.outcomeQuote!.trace!.publicResponseFrontier,
    ),
  ).toBeDefined();
  expect(printedModeTraceResponsesMatchView(f.input, q)).toBe(false);
});

/** Actual installation and public PlayerView for a source that can pay both
 * Trace and later ICE costs. Its Engine counter display is part of the proof. */
function omnitechFrame() {
  let state = createGameAfterSetup({
    seed: "mode-response-omnitech-binding",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter((card) => card.id !== 658),
        { id: 658, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter((card) => card.id !== 52),
        { id: 52, quantity: 1 },
      ],
    },
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  const source = putCorpIceOnServer(state, "rd", 658);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  const support = moveRunnerCardToGrip(state, 52);
  state = apply(
    state,
    offer(
      state,
      "runner",
      "install_card",
      (action) => action.source === support,
    ),
  );
  state.runner.credits = 4;
  state.corp.credits = 20;
  state = apply(
    state,
    offer(
      state,
      "runner",
      "start_run",
      (action) => action.payload?.serverId === "rd",
    ),
  );
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (action) => action.source === source),
  );
  state = openModes(enterEncounterFromMovementWindow(state));
  const input = nativeInput(state),
    q = quote(input);
  const reply = bids(q)[0]!.responses.find(
    (response) => response.runnerRestrictedCreditsSpent === 2,
  )!;
  if (!reply) throw Error("Actual Omnitech trace-pool payment required");
  return { state, input, q, reply, support };
}

it("cannot reuse the actual exhausted Omnitech counter display on the following ICE", () => {
  const f = omnitechFrame(),
    rig = f.input.playerView.opponent.rig!;
  expect(printedModeTraceResponsesMatchView(f.input, f.q)).toBe(true);
  expect(f.state.runner.rig.hardware).toContain(f.support);
  const supportRef = publicInstallationOf(f.state, f.support);
  const before = rig.find((card) => card.instanceId === supportRef)!;
  expect(before.known).toBe(true);
  expect(before.counters?.bit).toBe(2);
  expect(visibleRunnerRunPathCreditBudgetForRig(rig).icebreakerCredits).toBe(2);
  expect(f.reply.remainingTraceCreditSources).toContainEqual({
    sourceCardInstanceId: supportRef,
    counter: "bit",
    amount: 0,
  });
  const after = runnerRigAfterModeResponse(rig, f.reply);
  expect(
    after.find((card) => card.instanceId === supportRef)!.counters?.bit ?? 0,
  ).toBe(0);
  expect(
    after
      .find((card) => card.instanceId === supportRef)!
      .counterDisplays!.find((display) => display.counterType === "bit")!
      .amount,
  ).toBe(0);
  expect(visibleRunnerRunPathCreditBudgetForRig(after).icebreakerCredits).toBe(
    0,
  );
  expect(before.counters?.bit).toBe(2);
});

const poolMutations: Array<
  [string, (response: VisiblePrintedTraceResponse) => void]
> = [
  [
    "wrong Shared counter type",
    (response) => {
      response.remainingTraceCreditSources[0]!.counter = "recurring_credit";
    },
  ],
  [
    "missing exhausted pool delta",
    (response) => {
      response.remainingTraceCreditSources = [];
    },
  ],
  [
    "invented pool amount",
    (response) => {
      response.remainingTraceCreditSources[0]!.amount = 3;
    },
  ],
  [
    "understated finite trace payment",
    (response) => {
      response.runnerRestrictedCreditsSpent--;
    },
  ],
  [
    "foreign pool source",
    (response) => {
      response.remainingTraceCreditSources[0]!.sourceCardInstanceId = "foreign";
    },
  ],
];
it.each(poolMutations)(
  "rejects %s against an actual public Omnitech view",
  (_name, mutate) => {
    const f = omnitechFrame();
    mutate(f.reply);
    expect(
      sanitizePrintedTraceResponseFrontier(
        f.q.outcomeQuote!.trace!.publicResponseFrontier,
      ),
    ).toBeDefined();
    expect(printedModeTraceResponsesMatchView(f.input, f.q)).toBe(false);
  },
);
