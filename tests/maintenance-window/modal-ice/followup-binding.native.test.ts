import { expect, it } from "vitest";
import type {
  AiDecisionInput,
  ChoiceOption,
  CorpPrintedModeFollowupRoute,
  GameState,
} from "../../../packages/shared/src/index";
import { hashState } from "../../../packages/engine/src/index";
import { putCorpIceCopyOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { printedModeFollowupMatchesView } from "../../../packages/ai/src/actions/printed-mode-followup-binding";
import { sanitizePrintedModeFollowupQuote } from "../../../packages/ai/src/actions/printed-mode-followup-facts";
import { encounter, openModes } from "./fixture";

type ModeQuote = NonNullable<ChoiceOption["subroutineModeQuote"]>;
function nativeInput(state: GameState) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === "corp")
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "followup-binding-native",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function quote(
  input: AiDecisionInput,
  id: "normal" | "maintenance" = "normal",
): ModeQuote {
  const result = input.playerView.pendingChoice?.options.find(
    (option) => option.id === id,
  )?.subroutineModeQuote;
  if (!result) throw Error("Current native mode quote required");
  return result;
}
function frame(twoIce = false) {
  const f = encounter(658, 12, {
    innerIce: 659,
    innerRezzed: false,
    startupReserve: true,
    traceRulesProfile: "modern_open",
  });
  f.state.corp.credits = 0;
  if (twoIce) {
    const extra = putCorpIceCopyOnServer(f.state, "rd", 659);
    const server = f.state.corp.servers.find(
      (candidate) => candidate.id === "rd",
    )!;
    server.ice = [f.innerSource!, extra, f.source];
    f.state.run!.position = {
      kind: "ice",
      serverId: "rd",
      iceIndex: server.ice.indexOf(f.source),
    };
  }
  const state = openModes(f.state);
  return { ...f, state, input: nativeInput(state) };
}
function fullRoute(q: ModeQuote, count = 1): CorpPrintedModeFollowupRoute {
  const followup = q.outcomeQuote?.corpFollowupQuote;
  if (followup?.status !== "known") throw Error("Known native route required");
  const route = followup.routes.find(
    (candidate) =>
      candidate.encounters.length === count &&
      candidate.encounters.every((ice) => ice.mode?.id === "normal"),
  );
  if (!route) throw Error("Fully funded native normal-mode route required");
  return route;
}

it("accepts fresh actor-only native bindings for both current modes and leaves the Engine state unchanged", () => {
  const f = frame(true),
    before = hashState(f.state);
  for (const id of ["normal", "maintenance"] as const)
    expect(printedModeFollowupMatchesView(f.input, quote(f.input, id))).toBe(
      true,
    );
  expect(hashState(f.state)).toBe(before);
});

const bindingMutations: Array<
  [string, (input: AiDecisionInput, q: ModeQuote) => void]
> = [
  [
    "stale private version",
    (_input, q) => {
      q.outcomeQuote!.corpFollowupQuote!.stateVersion++;
    },
  ],
  [
    "different choice",
    (_input, q) => {
      q.outcomeQuote!.corpFollowupQuote!.choiceId += ":other";
    },
  ],
  [
    "different source",
    (_input, q) => {
      q.outcomeQuote!.corpFollowupQuote!.sourceCardInstanceId += ":other";
    },
  ],
  [
    "different fort",
    (_input, q) => {
      q.outcomeQuote!.corpFollowupQuote!.serverId = "hq";
    },
  ],
  [
    "wrong inner order",
    (_input, q) => {
      q.outcomeQuote!.corpFollowupQuote!.iceOrder.reverse();
    },
  ],
];
it.each(bindingMutations)(
  "rejects %s against the actual pending-choice frame",
  (_name, mutate) => {
    const f = frame(true),
      q = quote(f.input);
    mutate(f.input, q);
    expect(printedModeFollowupMatchesView(f.input, q)).toBe(false);
  },
);

const routeMutations: Array<
  [string, (route: CorpPrintedModeFollowupRoute, q: ModeQuote) => void]
> = [
  [
    "missing original source",
    (route) => {
      route.sourcesBefore.shift();
    },
  ],
  [
    "wrong original definition",
    (route) => {
      route.sourcesBefore[0]!.definitionId = 659;
    },
  ],
  [
    "invented prior maintenance",
    (route) => {
      route.sourcesBefore[0]!.maintenance = true;
      route.sourcesBefore[0]!.repairCost = { actions: 1, credits: 2 };
    },
  ],
  [
    "invented original rez",
    (route) => {
      route.sourcesBefore.find(
        (source) => source.instanceId === route.encounters[0]!.instanceId,
      )!.rezzed = true;
    },
  ],
  [
    "missing after source",
    (route) => {
      route.sourcesAfter.shift();
    },
  ],
  [
    "foreign encounter",
    (route) => {
      route.encounters[0]!.effectiveRunQuote = structuredClone(
        route.encounters[0]!.effectiveRunQuote,
      );
      route.encounters[0]!.instanceId += ":foreign";
      route.encounters[0]!.effectiveRunQuote.iceInstanceId =
        route.encounters[0]!.instanceId;
    },
  ],
  [
    "reversed encounters",
    (route) => {
      route.encounters.reverse();
    },
  ],
  [
    "false already-rezzed claim",
    (route) => {
      route.encounters[0]!.rez = "already_rezzed";
      delete route.encounters[0]!.rezPayment;
    },
  ],
  [
    "omitted exclusive mode",
    (route) => {
      delete route.encounters[0]!.mode;
    },
  ],
  [
    "lost current maintenance",
    (route, q) => {
      const after = route.sourcesAfter.find(
        (source) => source.instanceId === q.sourceCardInstanceId,
      )!;
      after.maintenance = false;
      delete after.repairCost;
      route.maintenanceSources = route.maintenanceSources.filter(
        (source) => source.instanceId !== q.sourceCardInstanceId,
      );
    },
  ],
  [
    "forged repair amount",
    (route, q) => {
      const after = route.sourcesAfter.find(
        (source) => source.instanceId === q.sourceCardInstanceId,
      )!;
      after.repairCost = { actions: 0, credits: 0 };
      route.maintenanceSources.find(
        (source) => source.instanceId === q.sourceCardInstanceId,
      )!.repairCost = after.repairCost;
    },
  ],
  [
    "understated repeated pool claim",
    (route) => {
      route.reserveClaims[0]!.amount--;
    },
  ],
  [
    "invented remaining pool",
    (route) => {
      route.remainingRestrictedSources.push({
        sourceCardInstanceId: route.reserveClaims[0]!.sourceCardInstanceId,
        sourceDefinitionId: 656,
        available: 1,
        availability: "corp_scored",
        onEmpty: "retain",
        automaticAmount: 1,
      });
    },
  ],
];
it.each(routeMutations)(
  "rejects structurally valid but relationally false %s",
  (_name, mutate) => {
    const f = frame(true),
      q = quote(f.input, "maintenance"),
      route = fullRoute(q, 2);
    mutate(route, q);
    // The existing positive shape boundary deliberately cannot prove relations.
    expect(
      sanitizePrintedModeFollowupQuote(q.outcomeQuote!.corpFollowupQuote),
    ).toBeDefined();
    expect(printedModeFollowupMatchesView(f.input, q)).toBe(false);
  },
);

it("rejects aggregated real payments beyond the current finite-source balance", () => {
  const f = frame(true),
    q = quote(f.input),
    route = fullRoute(q, 2);
  const source = f.input.playerView.own.scoreArea.find(
    (card) => card.instanceId === route.reserveClaims[0]!.sourceCardInstanceId,
  )!;
  source.counters = { ...source.counters, bit: 3 };
  expect(route.reserveClaims[0]!.amount).toBe(4);
  expect(printedModeFollowupMatchesView(f.input, q)).toBe(false);
});

it("binds every private trace condition to one actual public response", () => {
  const f = frame(),
    q = quote(f.input, "maintenance"),
    route = fullRoute(q);
  expect(printedModeFollowupMatchesView(f.input, q)).toBe(true);
  route.condition.traceResponseId += ":other";
  expect(printedModeFollowupMatchesView(f.input, q)).toBe(false);
});

it("accepts a correctly bound explicit unknown without constructing routes or a zero outcome", () => {
  const f = encounter(658, 2, { innerIce: 658, innerRezzed: false });
  const input = nativeInput(openModes(f.state)),
    q = quote(input);
  expect(q.outcomeQuote!.corpFollowupQuote?.status).toBe("unknown");
  expect(printedModeFollowupMatchesView(input, q)).toBe(true);
  expect(Object.hasOwn(q.outcomeQuote!.corpFollowupQuote!, "routes")).toBe(
    false,
  );
  q.outcomeQuote!.corpFollowupQuote!.stateVersion++;
  expect(printedModeFollowupMatchesView(input, q)).toBe(false);
});
