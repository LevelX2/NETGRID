import { expect, it } from "vitest";
import { createGame } from "@netgrid/engine";
import type {
  ChoiceSource,
  GameEvent,
  GameState,
  LegalAction,
  PublicEventPayload,
  Side,
} from "@netgrid/shared";
import { createPerformanceObserver, deckMetrics } from "./deck-performance";

// Exercise the observer's transition boundary. These are deliberately scoped
// receipts, not an alternative implementation of the underlying card rules.
function measure(
  side: Side,
  type: LegalAction["type"],
  recipient: Side,
  delta: number,
  publicPayload: PublicEventPayload,
  options: {
    nextTurn?: boolean;
    choice?: { id: number; source: ChoiceSource };
    payload?: LegalAction["payload"];
    badBinding?: boolean;
  } = {},
) {
  const before = createGame({ setupMode: "completed" });
  before.activeSide = side;
  if (options.choice) {
    const id = Object.keys(before.cardInstances)[0]!;
    before.cardInstances[id]!.definitionId = options.choice.id;
    before.pendingChoice = {
      choiceId: "choice",
      side,
      stateVersion: before.stateVersion,
      source: options.choice.source,
      sourceCardDefinitionId: options.choice.id,
      sourceCardInstanceId: id,
      kind: "select_option",
      options: [],
      prompt: "choice",
      visibility: "public",
      minSelections: 1,
      maxSelections: 1,
    };
    if (!options.badBinding && side === "corp") before.corp.scoreArea.push(id);
  }
  const after: GameState = structuredClone(before);
  after.stateVersion++;
  after[recipient].credits += delta;
  if (options.nextTurn) {
    after.turnSerial = before.turnSerial! + 1;
    after.activeSide = recipient;
  }
  const event: GameEvent = {
    eventId: after.stateVersion,
    type,
    stateHashAfter: "test",
    stateVersionBefore: before.stateVersion,
    stateVersionAfter: after.stateVersion,
    publicPayload,
    privatePayload: {
      [side]: {
        legalAction: {
          type,
          side,
          source: "rule",
          costs: [],
          payload: options.payload,
        },
      },
    },
  };
  const observer = createPerformanceObserver();
  observer.observe(before, after, event);
  const player = {
    controller: "ai" as const,
    profile: null,
    difficulty: "normal",
    deckId: "test",
    deckVersion: "1",
    snapshot: "s",
  };
  return observer.finish(
    after,
    { runner: player, corp: player },
    {
      winner: null,
      status: "interrupted",
      reason: "action_limit",
      replayOk: null,
      finalHash: "hash",
      points: { runner: 0, corp: 0 },
    },
  );
}

const receipts: PublicEventPayload = {
  resolvedEffects: [
    {
      effectId: 0,
      sourceDefinitionId: 48,
      side: "runner",
      kind: "gain_credits",
      reason: "start_of_turn",
      visibility: "public",
      amount: 1,
    },
    {
      effectId: 1,
      sourceDefinitionId: 208,
      side: "runner",
      kind: "take_hosted_credits",
      reason: "start_of_turn",
      visibility: "public",
      amount: 1,
    },
  ],
};

it.each(["end_turn", "resolve_choice"] as const)(
  "assigns both passive gains to the incoming runner after %s",
  (type) => {
    const g = measure("corp", type, "runner", 2, receipts, { nextTurn: true });
    expect(g.version).toBe(3);
    expect(g.turns[0]!.economy.runner.net).toBe(0);
    expect(g.turns[1]!.economy.runner).toEqual({
      net: 2,
      unassigned: 0,
      agendaCredits: 0,
      clicks: 0,
    });
    expect(deckMetrics(g, "corp").net).toBe(0);
    expect(deckMetrics(g, "runner").economy).toBeNull();
  },
);
it("counts each receipt once, including turn-start ordering within an existing turn", () => {
  const g = measure("runner", "resolve_choice", "runner", 2, {
    ...receipts,
    sourceDefinitionId: 48,
  });
  expect(g.turns).toHaveLength(1);
  expect(deckMetrics(g, "runner")).toMatchObject({
    net: 2,
    clicks: 0,
    unassigned: 0,
  });
});
it("keeps a surplus unexplained and never invents credits when receipts exceed the actual change", () => {
  const g = measure("corp", "end_turn", "runner", 3, receipts, {
    nextTurn: true,
  });
  expect(deckMetrics(g, "runner")).toMatchObject({
    net: 2,
    unassigned: 1,
    economy: null,
  });
  const h = measure("corp", "end_turn", "runner", 1, receipts, {
    nextTurn: true,
  });
  expect(deckMetrics(h, "runner")).toMatchObject({
    net: 0,
    unassigned: 1,
    economy: null,
  });
});

it("separates direct agenda income from money actions, even with multiple representations of the payment", () => {
  const g = measure(
    "corp",
    "score_agenda",
    "corp",
    4,
    {
      gainedCredits: 4,
      resolvedEffects: [
        {
          effectId: 0,
          sourceDefinitionId: 412,
          side: "corp",
          kind: "gain_credits",
          reason: "card_resolver",
          visibility: "public",
          amount: 4,
        },
      ],
    },
    { payload: { onScoreGainCredits: 4, gainedCredits: 4 } },
  );
  expect(deckMetrics(g, "corp")).toMatchObject({
    agendaCredits: 4,
    net: 0,
    clicks: 0,
    unassigned: 0,
  });
});
it("records the scored-agenda bonus on resolution only and rejects a disconnected source", () => {
  const open = measure(
    "corp",
    "score_agenda",
    "corp",
    0,
    {},
    {
      payload: {
        agendaAbility: "scored_subtype_reveal",
        scoredSubtypeRevealChoiceOpened: true,
      },
    },
  );
  expect(deckMetrics(open, "corp").agendaCredits).toBe(0);
  const payment = {
    choice: {
      id: 412,
      source: "scored_agenda.subtype_reveal:fixture:code_gate:1:0" as const,
    },
    payload: { agendaAbility: "scored_subtype_reveal", gainedCredits: 5 },
  };
  const g = measure(
    "corp",
    "resolve_choice",
    "corp",
    5,
    { gainedCredits: 5 },
    payment,
  );
  expect(deckMetrics(g, "corp")).toMatchObject({
    agendaCredits: 5,
    net: 0,
    clicks: 0,
    unassigned: 0,
  });
  expect(() =>
    measure(
      "corp",
      "resolve_choice",
      "corp",
      5,
      { gainedCredits: 5 },
      { ...payment, badBinding: true },
    ),
  ).toThrow("performance_agenda_source");
});
it("uses the bound sale receipt without treating the alternate reserve install as an income action", () => {
  const choice = { id: 1238, source: "runner_start.reserve_trade" as const };
  const g = measure(
    "runner",
    "resolve_choice",
    "runner",
    4,
    {
      programReserveChanges: [
        { status: "sold", sourceDefinitionId: 1238, credits: 4 },
      ],
    },
    { choice },
  );
  expect(deckMetrics(g, "runner")).toMatchObject({
    net: 4,
    clicks: 0,
    unassigned: 0,
  });
  const install = measure(
    "runner",
    "resolve_choice",
    "runner",
    -2,
    {
      programReserveChanges: [
        { status: "installed", sourceDefinitionId: 1238, credits: 2 },
      ],
    },
    { choice },
  );
  expect(deckMetrics(install, "runner").net).toBe(0);
  expect(() =>
    measure(
      "runner",
      "resolve_choice",
      "runner",
      4,
      {
        programReserveChanges: [
          { status: "sold", sourceDefinitionId: 1239, credits: 4 },
        ],
      },
      { choice },
    ),
  ).toThrow("performance_reserve_source");
});
