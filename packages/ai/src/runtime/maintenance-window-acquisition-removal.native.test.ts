import { printedPlay } from "../test-fixtures/printed-card.test-support";
import { runnerProgramSearchStrategyDevelopmentSignals } from "../runner/hand-development/development-signals";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { afterEach, describe, expect, it } from "vitest";
import {
  fixture,
  install,
  activation,
  putInHeap,
  runnerDeck,
  corpDeck,
} from "../../../../tests/cards/acquisition-removal/fixture";
import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { moveCorpCardToHq } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { AiDecision, DeckDefinition, GameState } from "@netgrid/shared";
import { buildAiDecisionInput } from "./ai-decision-input";
import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { buildDeckStrategyProfile } from "../deck-doctrine-strategy";
import { AI_HINTS_BY_CARD } from "../ai-hints";
function input(state: GameState, runner: DeckDefinition = runnerDeck) {
  const deck: DeckDefinition =
    state.activeSide === "runner" ? runner : corpDeck;
  return buildAiDecisionInput(state, state.activeSide, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: `native-${deck.id}`,
      side: deck.side,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
    eventTail: state.eventLog,
  });
}
function decide(state: GameState, deck: DeckDefinition = runnerDeck) {
  const i = input(state, deck),
    d = chooseAiAction(i);
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  expect(i.legalActions.some((a) => a.actionId === d.actionId)).toBe(true);
  const p = residentPlanPortfolioSnapshot(i);
  return { i, d, p };
}

function apply(state: GameState, d: AiDecision) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: d.actionId!,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `decision-${state.stateVersion}`,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  if (!r.ok) throw new Error(r.error.message);
  return r.state;
}
function clearGrip(state: GameState) {
  for (const id of state.runner.grip) {
    state.runner.stack.push(id);
    state.cardInstances[id] = {
      ...state.cardInstances[id]!,
      zone: { side: "runner", zone: "stack" },
      faceup: false,
      rezzed: false,
    };
  }
  state.runner.grip = [];
}
afterEach(resetResidentPlanPortfolioMemory);
describe("normal acquisition/removal plan adoption", () => {
  it("keeps nonbreaker search separate from breaker capability and remove-source separate from trash", () => {
    const profile = buildDeckStrategyProfile({
      deckSnapshotId: "restricted-search",
      side: "runner",
      cards: [{ cardId: 661, quantity: 3 }],
    });
    expect(AI_HINTS_BY_CARD.get(661)?.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "search",
          scope: "stack",
          target: "non_icebreaker_program",
        }),
      ]),
    );
    expect(AI_HINTS_BY_CARD.get(662)?.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ target: "source.remove_from_game" }),
      ]),
    );
    expect(
      AI_HINTS_BY_CARD.get(662)?.effects?.some(
        (e) => e.target === "source.trash",
      ),
    ).toBe(false);
    expect(profile.runnerProfile?.coverageProfile.wall.count).toBe(0);
  });
  it("does not claim breaker coverage or a strategic target when the coherent engine line is absent", () => {
    const f = install(fixture(), 661),
      i = input(f.state);
    expect(
      i.ownDeckCapabilities?.runner?.searchAccess.tools.find(
        (t) => t.cardId === 661,
      )?.canSearchBreakers,
    ).toBe(false);
    const c = buildActionSemanticCandidates({
      legalActions: i.legalActions,
      observerSide: i.side,
      stateVersion: i.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(i.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    expect(
      runnerProgramSearchStrategyDevelopmentSignals(
        i,
        c,
        { ...i.ownRunnerStrategicIntent!, setupEngine: [], engineLineIds: [] },
        [],
        [],
        0,
      ),
    ).toEqual([]);
  });
  it("declines optional search when only breakers remain without losing normal plan coverage", () => {
    const f = install(fixture(), 661);
    for (const id of [...f.state.runner.stack])
      if (f.state.cardInstances[id]!.definitionId !== 35) {
        f.state.runner.stack = f.state.runner.stack.filter((x) => x !== id);
        f.state.runner.heap.push(id);
        f.state.cardInstances[id] = {
          ...f.state.cardInstances[id]!,
          zone: { side: "runner", zone: "heap" },
          faceup: true,
        };
      }
    const a = activation(f.state, f.id)!;
    expect(decide(f.state).d.actionId).not.toBe(a.actionId);
  });
  it("uses Tool Index through a normal Development plan and the bound search continuation", () => {
    const deck = {
      ...runnerDeck,
      id: "tool-index-killer-rig",
      cards: runnerDeck.cards.map((c) => ({
        ...c,
        id: c.id === 35 ? 32 : c.id === 58 ? 351 : c.id,
      })),
    };
    let state = install(fixture("runner", deck), 32).state;
    state = install(state, 247).state;
    const f = install(state, 661);
    state = f.state;
    clearGrip(state);
    duplicateHand(state);
    state.runner.clicks = 4;
    state.runner.credits = 30;
    blockCentrals(state);
    const before = structuredClone(state),
      a = activation(state, f.id)!;
    const { d, p } = decide(state, deck);
    expect(d.actionId).toBe(a.actionId);
    expect(
      p?.instances.find((x) => x.instanceId === p.executorInstanceId)?.moduleId,
    ).toBe("runner.develop_board_and_hand");
    state = apply(state, d);
    expect(state.pendingChoice).toBeDefined();
    const choice = decide(state, deck);
    state = apply(state, choice.d);
    expect(
      state.runner.grip.some(
        (id) => state.cardInstances[id]!.definitionId === 223,
      ),
    ).toBe(true);
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  });
  it.each(["target", "miss", "foreign-filter"] as const)(
    "continues a native bounded Development program search without another target (%s)",
    (scenario) => {
      const deck = {
        ...runnerDeck,
        id: "partial-program-search-development",
        cards: runnerDeck.cards.map((card) => ({
          ...card,
          id:
            card.id === 661
              ? 363
              : card.id === 35
                ? 32
                : card.id === 58
                  ? 351
                  : card.id,
        })),
      };
      let state = install(fixture("runner", deck), 32).state;
      state = install(state, 247).state;
      const source = install(state, 363);
      state = source.state;
      clearGrip(state);
      duplicateHand(state);
      state.runner.clicks = 4;
      state.runner.credits = 30;
      blockCentrals(state);
      const target = state.runner.stack.find(
        (id) => state.cardInstances[id]!.definitionId === 223,
      )!;
      const other = state.runner.stack.filter(
        (id) => state.cardInstances[id]!.definitionId !== 223,
      );
      // Afterimage is also a legal pickup, but never this plan's target.
      const alternative = other.find(
        (id) => state.cardInstances[id]!.definitionId === 662,
      )!;
      const top = [
        alternative,
        ...(scenario === "miss" ? [] : [target]),
        ...other
          .filter((id) => id !== alternative)
          .slice(0, scenario === "miss" ? 4 : 3),
      ];
      state.runner.stack = [
        ...top,
        ...state.runner.stack.filter((id) => !top.includes(id)),
      ];
      const before = structuredClone(state);
      const actionId = activation(state, source.id)!.actionId;
      const opening = input(state, deck);
      // Controlled opening: test the native continuation of this specific
      // Development source, not a comparison with an unrelated draw line.
      expect(opening.legalActions.some((a) => a.type === "draw_card")).toBe(
        true,
      );
      opening.legalActions = opening.legalActions.filter(
        (a) => a.actionId === actionId,
      );
      const d = chooseAiAction(opening);
      expect(d.actionId).toBe(actionId);
      expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
      const open = { p: residentPlanPortfolioSnapshot(opening), d };
      const executor = open.p?.instances.find(
        (entry) => entry.instanceId === open.p?.executorInstanceId,
      );
      expect(executor).toMatchObject({
        moduleId: "runner.develop_board_and_hand",
        moduleState: {
          signal: {
            programSearchCommitment: {
              sourceDefinitionId: 363,
              sourceCardInstanceId: source.id,
              selectedActionId: actionId,
              selectedAtStateVersion: before.stateVersion,
              targetDefinitionId: 223,
            },
          },
        },
      });
      state = apply(state, open.d);
      const next = input(state, deck);
      const pending = next.playerView.pendingChoice!;
      expect(pending).toMatchObject({
        stateVersion: state.stateVersion,
        sourceCardDefinitionId: 363,
        sourceCardInstanceId: source.id,
        minSelections: 0,
        cardSearchPresentation: {
          sourceZone: "stack",
          destination: "grip",
          selectableFilter: "program",
          costPerTaken: 1,
        },
      });
      const otherOption = pending.options.find(
        (option) => option.card?.instanceId === alternative,
      );
      expect(otherOption).toBeDefined();
      expect(otherOption?.selectable).not.toBe(false);
      if (scenario === "foreign-filter") {
        pending.cardSearchPresentation!.selectableFilter = "matching_cards";
        expect(() => chooseAiAction(next)).toThrow("window_origin_missing");
        return;
      }
      const close = decide(state, deck);
      expect(close.p?.executorInstanceId).toBe(executor?.instanceId);
      expect(close.d.selectedChoices).toEqual({
        choiceId: pending.choiceId,
        selectedOptionIds: scenario === "miss" ? [] : [`card_${target}`],
      });
      const credits = state.runner.credits;
      state = apply(state, close.d);
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.grip.includes(target)).toBe(scenario === "target");
      expect(state.runner.grip).not.toContain(alternative);
      expect(state.runner.credits).toBe(
        credits - (scenario === "target" ? 1 : 0),
      );
      expect(
        replayEvents(before, state.eventLog.slice(before.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
    },
  );
  it("uses Afterimage through a normal recovery/development plan and bound Heap installation", () => {
    const f = install(fixture(), 662),
      target = putInHeap(f.state, 35);
    let state = f.state;
    clearGrip(state);
    safeHand(state);
    state.runner.clicks = 4;
    state.runner.credits = 1;
    blockCentrals(state);
    const before = structuredClone(state);
    const { d } = decide(state);
    expect(d.actionId).toBe(activation(state, f.id)!.actionId);
    state = apply(state, d);
    expect(state.runner.rig.programs).toContain(target);
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  });
  it.each([58, 48, 191])(
    "binds the correct public trash or private hand inspection for resource %i without prior runs",
    (resourceDefinitionId) => {
      let state = install(fixture(), resourceDefinitionId).state;
      const target = state.runner.rig.resources[0]!;
      state.runnerTurnFlags!.runAttemptsLastTurn = 0;
      state.activeSide = "corp";
      state.phase = "corp_action_phase";
      state.timingPoint = "corp_action.main";
      RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
      const source = moveCorpCardToHq(state, 663);
      state.corp.clicks = 1;
      state.corp.credits = printedPlay(663);
      const before = structuredClone(state),
        { d, p } = decide(state);
      expect(
        input(state).legalActions.find((a) => a.actionId === d.actionId)
          ?.payload?.cardId,
      ).toBe(source);
      expect(
        p?.instances.find((x) => x.instanceId === p.executorInstanceId)
          ?.moduleId,
      ).toBe("corp.punish_campaign");
      const offers = input(state).legalActions.filter(
        (a) => a.source === source,
      );
      const trash = offers.find(
        (a) => a.payload?.runnerPublicZoneMode === "trash_resource",
      );
      const eligible = resourceDefinitionId === 58;
      expect(!!trash).toBe(eligible);
      const chosen = offers.find((a) => a.actionId === d.actionId)!;
      expect(chosen.payload?.runnerPublicZoneMode).toBe(
        eligible ? "trash_resource" : "look_grip",
      );
      if (eligible) {
        expect(state.cardInstances[target]!.definitionId).toBe(resourceDefinitionId);
        expect(chosen.payload?.targetCardId).toBe(publicInstallationOf(state, target));
        const native = getLegalActions(state, "corp").find(
          (a) => a.source === source && a.payload?.runnerPublicZoneMode === "trash_resource" && a.payload?.targetCardId === target,
        );
        expect(native?.actionId).toBe(chosen.actionId);
      }
      if (resourceDefinitionId === 191)
        expect(JSON.stringify(input(state).playerView.opponent)).not.toContain(
          "Chiba Bank Account",
        );
      state = apply(state, d);
      expect(state.corp.credits).toBe(0);
      if (eligible) {
        expect(state.runner.heap).toContain(target);
        expect(state.cardInstances[target]!.faceup).toBe(true);
      } else {
        expect(state.runner.rig.resources).toContain(target);
        const choice = decide(state);
        expect(choice.p?.executorInstanceId).toBe(p?.executorInstanceId);
        expect(choice.i.playerView.pendingChoice?.side).toBe("corp");
        state = apply(state, choice.d);
        expect(state.pendingChoice).toBeUndefined();
      }
      expect(
        replayEvents(before, state.eventLog.slice(before.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
    },
  );
});

function blockCentrals(state: GameState) {
  const ids = Object.keys(state.cardInstances).filter(
    (id) => state.cardInstances[id]!.definitionId === 99,
  );
  for (const [index, server] of state.corp.servers
    .filter((s) => ["hq", "rd", "archives"].includes(s.id))
    .entries()) {
    const id = ids[index]!;
    state.corp.rd = state.corp.rd.filter((x) => x !== id);
    state.corp.hq = state.corp.hq.filter((x) => x !== id);
    server.ice.push(id);
    state.cardInstances[id] = {
      ...state.cardInstances[id]!,
      zone: { side: "corp", zone: "serverIce", serverId: server.id },
      faceup: true,
      rezzed: true,
    };
  }
}

function take(state: GameState, id: string) {
  state.runner.stack = state.runner.stack.filter((x) => x !== id);
  state.runner.grip.push(id);
  state.cardInstances[id] = {
    ...state.cardInstances[id]!,
    zone: { side: "runner", zone: "grip" },
    faceup: true,
  };
}
function duplicateHand(state: GameState) {
  const installed = new Set(
    state.runner.rig.programs.map(
      (id) => state.cardInstances[id]!.definitionId,
    ),
  );
  const ids = state.runner.stack
    .filter(
      (id) =>
        installed.has(state.cardInstances[id]!.definitionId) &&
        state.cardInstances[id]!.definitionId !== 247,
    )
    .slice(0, 3);
  for (const id of ids) take(state, id);
}
function safeHand(state: GameState) {
  for (const definition of [48, 647, 651]) {
    const id = state.runner.stack.find(
      (id) => state.cardInstances[id]!.definitionId === definition,
    )!;
    take(state, id);
  }
}
