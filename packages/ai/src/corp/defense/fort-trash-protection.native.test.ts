import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { quoteAccessTrashCost } from "../../../../engine/src/ability-engine/trash-cost-modifiers";
import { afterEach, expect, it } from "vitest";
import type { GameState, Side } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  prepareCentralTax,
  apply,
  approachAccess,
  accessNext,
  toRunnerTurnFromCorpMain,
  SOURCE,
  TARGET,
} from "../../../../engine/src/test-fixtures/central-trash-tax";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { moveRunnerCardToGrip } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
afterEach(resetResidentPlanPortfolioMemory);
function choose(state: GameState, side: Side = "corp") {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === side)
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "central-tax-native",
      side,
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { input, action, decision };
}
function execute(state: GameState, selected: ReturnType<typeof choose>) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: selected.input.side,
    actionId: selected.action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selected.decision.selectedChoices
      ? { selectedChoices: selected.decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function assertOwner(state: GameState, selected: ReturnType<typeof choose>) {
  expect(selected.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "corp.defend_servers" },
    route: {
      actionId: selected.action.actionId,
      stateVersion: state.stateVersion,
    },
  });
}
it.each(["hq", "rd"] as const)(
  "natively installs in %s for known receivers, then pays the useful rez",
  (server) => {
    const f = prepareCentralTax(server, {
      rezzed: false,
      seed: "native-tax-" + server,
      extraCards: [578],
    });
    let state = structuredClone(f.initial);
    // R&D's hidden contents are deliberately not used to select its placement.
    // A known installed upgrade supplies that fort's current defensive purpose.
    if (server === "rd")
      RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
        "rd",
        578,
        0,
        { rezzed: true, faceup: true },
      );
    state.corp.clicks = 1;
    const before = structuredClone(state);
    const install = choose(state);
    expect(install.action).toMatchObject({
      type: "install_card",
      source: f.sources[0],
      payload: { serverId: server },
    });
    assertOwner(state, install);
    state = execute(state, install);
    expect(state.corp.servers.find((fort) => fort.id === server)!.root).toContain(f.sources[0]);
    expect(state.cardInstances[f.sources[0]!]!.rezzed).toBe(false);
    // Inspect the actual stored receiver only after choosing the side-safe
    // Defense action; its hidden R&D identity is not a decision input.
    const targetDefinition = CARD_DEFINITIONS_BY_ID[TARGET]!;
    expect(state.cardInstances[f.target]!.zone.zone).toBe(server);
    const beforeTrashCost = quoteAccessTrashCost(
      state, f.target, targetDefinition, targetDefinition.trashCost!,
    ).totalCost;
    const rez = choose(state);
    expect(rez.action).toMatchObject({
      type: "rez_card",
      source: f.sources[0],
    });
    assertOwner(state, rez);
    const cash = state.corp.credits;
    state = execute(state, rez);
    expect(state.corp.credits).toBe(cash - printedRez(SOURCE));
    expect(state.cardInstances[f.sources[0]!]!.rezzed).toBe(true);
    expect(quoteAccessTrashCost(
      state, f.target, targetDefinition, targetDefinition.trashCost!,
    ).totalCost).toBe(beforeTrashCost + 2);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it("natively keeps affordable rez credits when only the source itself is protected", () => {
  const f = prepareCentralTax("rd", {
    rezzed: false,
    seed: "native-tax-defer",
  });
  f.state.corp.clicks = 0;
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "rez_card" && a.source === f.sources[0],
    ),
  ).toBe(true);
  const selected = choose(f.state);
  expect(selected.action.type).toBe("end_turn");
  const after = execute(f.state, selected);
  expect(after.corp.credits).toBe(f.state.corp.credits);
  expect(after.cardInstances[f.sources[0]!]!.rezzed).toBe(false);
});
it.each(["hq", "rd"] as const)(
  "natively handles the actual %s rez window, including funded refusal without known receivers",
  (server) => {
    const f = prepareCentralTax(server, {
      rezzed: false,
      seed: "native-tax-window-" + server,
    });
    let state = toRunnerTurnFromCorpMain(f.state);
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === server,
    );
    for (
      let n = 0;
      n < 8 &&
      !getLegalActions(state, "corp").some((a) => a.type === "rez_card");
      n++
    )
      state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(
      getLegalActions(state, "corp").some(
        (a) => a.type === "rez_card" && a.source === f.sources[0],
      ),
    ).toBe(true);
    const selected = choose(state);
    expect(selected.action.type).toBe(
      server === "hq" ? "rez_card" : "decline_rez",
    );
    const cash = state.corp.credits;
    const after = execute(state, selected);
    expect(after.corp.credits).toBe(cash - (server === "hq" ? printedRez(SOURCE) : 0));
    expect(after.cardInstances[f.sources[0]!]!.rezzed).toBe(server === "hq");
    expect(after.run).toBeDefined();
  },
);
it.each([0, 30])(
  "natively resolves a protected central access with %i runner credits after source trash",
  (credits) => {
    const f = prepareCentralTax("hq", { seed: "native-tax-runner-" + credits });
    let state = approachAccess(f.state, "hq");
    state = accessNext(state, f.sources[0]);
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    state = accessNext(state);
    state.runner.credits = credits;
    const selected = choose(state, "runner");
    // The uninstalled Node has no current worthwhile payoff. Its canonical
    // printed price still receives the lingering +2 protection after source trash.
    if (credits > 0)
      expect(
        selected.input.legalActions.find(
          (a) => a.type === "trash_accessed_card",
        )?.costs,
      ).toEqual([{ credits: CARD_DEFINITIONS_BY_ID[TARGET]!.trashCost! + 2 }]);
    expect(selected.action.type).toBe("decline_trash");
    const after = execute(state, selected);
    expect(after.runner.credits).toBe(credits);
    expect(after.run).toBeUndefined();
  },
);
it("natively protects the resolved HQ access destination of an Archives run", () => {
  const f = prepareCentralTax("hq", {
    rezzed: false,
    runnerCards: [274],
    seed: "native-tax-off-server",
  });
  let state = toRunnerTurnFromCorpMain(f.state);
  const program = moveRunnerCardToGrip(state, 274);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === program,
  );
  const before = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "activated_card_ability" && a.source === program,
  );
  expect(state.run).toMatchObject({
    attackedServerId: "archives",
    accessServerOverride: "hq",
  });
  for (
    let n = 0;
    n < 8 &&
    !getLegalActions(state, "corp").some(
      (a) => a.type === "rez_card" && a.source === f.sources[0],
    );
    n++
  ) {
    if (getLegalActions(state, "corp").some((a) => a.type === "decline_rez"))
      state = apply(state, "corp", (a) => a.type === "decline_rez");
    else state = apply(state, "runner", (a) => a.type === "continue_run");
  }
  const selected = choose(state);
  expect(selected.action).toMatchObject({
    type: "rez_card",
    source: f.sources[0],
  });
  assertOwner(state, selected);
  const after = execute(state, selected);
  expect(after.corp.credits).toBe(state.corp.credits - printedRez(SOURCE));
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
});
it("preserves every qualifier in generated functional effects", () => {
  expect(AI_HINTS_BY_CARD.get(SOURCE)?.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        target: "access.fort_trash_cost",
        amount: 2,
        trashProtection: {
          cardType: "asset",
          targetScope: "stored_and_installed",
          includeSource: true,
          persistsUntilRunEndIfSourceTrashed: true,
        },
      }),
      expect.objectContaining({
        target: "access.fort_trash_cost",
        amount: 2,
        trashProtection: {
          cardType: "upgrade",
          targetScope: "stored_and_installed",
          includeSource: true,
          persistsUntilRunEndIfSourceTrashed: true,
        },
      }),
    ]),
  );
});
