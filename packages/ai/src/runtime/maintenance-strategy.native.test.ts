import { createMaestroQuote } from "./maestro-forecast";
import { maestroDecisionOptions } from "./maestro";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";
import { assessIceMaintenanceRepair } from "../corp/defense/ice-maintenance-repair";
import { normalMaintenanceSupportSignal } from "../corp/defense/normal-maintenance-reserve";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  playerRuleQueries,
  createGameAfterSetup,
  validateGameState,
} from "@netgrid/engine";
import {
  classicFormatProfile,
  createDeckSnapshot,
  type EditableDeck,
} from "@netgrid/decks";
import type { GameState } from "@netgrid/shared";
import {
  standardDeck,
  deckDefinition,
} from "../simulation/last-call-at-rd.test-support";
import {
  apply,
  installRunnerProgramCopyForTest,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RUNTIME_CARDS } from "../ai-hints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

function corpCandidate(
  input: ReturnType<typeof buildAiDecisionInput>,
  type: string,
) {
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  return candidates.find((c) => c.actionType === type)!;
}

afterEach(resetResidentPlanPortfolioMemory);
const archive = "standard_runner_umweg_uebers_archiv",
  rest = "standard_runner_restwert_express",
  toll = "standard_corp_zoll_oder_zunder";
function position(deck: string) {
  const start = apply(
    createGameAfterSetup({
      seed: "maintenance-decision",
      rulesFormatId: "revised_constructed",
      runnerDeck: deckDefinition(standardDeck(deck === toll ? rest : deck)),
      corpDeck: deckDefinition(standardDeck(toll)),
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const state = deck === toll ? start : toRunnerTurnFromCorpMain(start);
  const b = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withCorpCredits(5)
    .withRunnerCredits(10);
  return { state, b };
}
function decide(state: GameState, deck: string, maestro = false) {
  expect(validateGameState(state).errors).toEqual([]);
  const side = deck === toll ? "corp" : "runner",
    d = standardDeck(deck),
    profile = classicFormatProfile("revised_constructed");
  const snap = createDeckSnapshot(
    {
      ...d,
      deckId: deck,
      deckVersion: d.version,
      createdAt: "2026-12-14",
      updatedAt: "2026-12-14",
      formatProfileId: profile.profileId,
      formatProfileVersion: profile.version,
    } as EditableDeck,
    { profile, cardsById: RUNTIME_CARDS },
    { snapshotId: deck, rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: snap,
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  const options = maestro
    ? maestroDecisionOptions(
        input,
        createMaestroQuote(state, input, snap),
        (corpAgendaProbe) =>
          chooseAiAction(input, {
            ...playerRuleQueries(state, "corp"),
            persistTacticalPlanMemory: false,
            corpAgendaProbe,
          }),
      )
    : undefined;
  const dcn = chooseAiAction(
    input,
    options ? { ...playerRuleQueries(state, "corp"), ...options } : undefined,
  );
  expect(dcn.fallbackUsed || dcn.timeoutUsed).toBe(false);
  const plan = dcn.decisionDebug!.planFirstDecision!;
  const action = input.legalActions.find((a) => a.actionId === dcn.actionId)!;
  expect(plan.selectedStep).toBeDefined();
  expect(plan.route).toBeDefined();
  const next = () => {
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(dcn.selectedChoices ? { selectedChoices: dcn.selectedChoices } : {}),
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    return result.state;
  };
  return {
    action,
    plan,
    input,
    next,
    comparison: options?.corpAgendaProbe?.strategy?.search?.strategicChoice,
  };
}
it("does not use a historical maintenance receipt to revive the former Fremdwartung post-pass route", () => {
  const { state, b } = position(archive);
  b.withRunnerCardInGrip(1257).withRezzedCorpIceOnServer("rd", 729);
  const target = installRunnerProgramForTest(state, 712);
  state.cardInstances[target]!.maintenance = true;
  const repaired = apply(
    state,
    "runner",
    (a) => a.type === "repair_card" && a.source === target,
  );
  expect(repaired.normalMaintenanceThisTurn?.controllers).toContain("runner");
  const source = Object.values(repaired.cardInstances).find(
    (c) =>
      c.definitionId === 1257 && repaired.runner.grip.includes(c.instanceId),
  )!;
  const installed = apply(
    repaired,
    "runner",
    (a) => a.type === "install_card" && a.source === source.instanceId,
  );
  expect(installed.pendingChoice).toBeUndefined();
  expect(
    decide(
      installed,
      archive,
    ).input.playerView.runnerPostPassCounterPreparations?.some(
      (q) => q.sourceCardInstanceId === source.instanceId,
    ),
  ).not.toBe(true);
});
it.each(["depleted", "charged", "memory", "program"] as const)(
  "sells only a genuinely spare finite pool (%s)",
  (mode) => {
    const { state, b } = position(rest);
    b.withRunnerCardInGrip(1224)
      .withRunnerCredits(0)
      .withRezzedCorpIceOnServer("rd", 703)
      .withRezzedCorpIceOnServer("hq", 729);
    const source = installRunnerHardwareForTest(state, 668);
    if (mode === "charged") state.cardInstances[source]!.counters = { bit: 1 };
    if (mode === "memory" || mode === "program") {
      for (const id of [710, 712, 714]) installRunnerProgramForTest(state, id);
      installRunnerProgramCopyForTest(state, 710);
      if (mode === "memory") installRunnerProgramForTest(state, 1225);
      else b.withRunnerCardInGrip(1225);
    }
    const { input, action, plan, next } = decide(state, rest);
    const sale = input.legalActions.find(
      (a) => a.payload?.onPlayTrashCardId === source,
    );
    expect(sale).toBeDefined();
    if (mode !== "depleted") {
      expect(action.actionId).not.toBe(sale!.actionId);
      return;
    }
    expect(action.actionId).toBe(sale!.actionId);
    expect(["runner.economy", "runner.rig_and_coverage"]).toContain(
      plan.selectedPlan?.moduleId,
    );
    const after = next();
    expect(after.runner.heap).toContain(source);
    expect(after.runner.credits).toBeGreaterThan(state.runner.credits);
    expect(after.runner.grip).toHaveLength(state.runner.grip.length);
  },
);

it.each([
  [668, false],
  [1247, true],
  [668, true],
] as const)(
  "compares a funded breaker pool from hand or catalogue (%i) with a possible free install (%s)",
  (card, hasSample) => {
    const { state, b } = position(rest);
    b.withRunnerCardInGrip(card)
      .withRunnerCardInGrip(1224)
      .withRunnerCardInGrip(1240);
    if (hasSample) b.withRunnerCardInGrip(1256);
    b.withCorpCredits(0)
      .withCorpCardInHq(724)
      .withRezzedCorpIceOnServer("hq", 729)
      .withRezzedCorpIceOnServer("rd", 703);
    installRunnerProgramForTest(state, 712);
    installRunnerProgramForTest(state, 710);
    const { action, plan, next } = decide(state, rest);

    if (hasSample && card === 668) {
      expect(state.cardInstances[action.source]?.definitionId).toBe(1256);
      expect(action.type).toBe("play_event");
      const run = next();
      expect(run.run?.attackedServerId).toBe(action.payload?.serverId);
      expect(run.runner.credits).toBe(state.runner.credits);
      expect(run.runner.clicks).toBe(state.runner.clicks - 1);
      return;
    }
    expect(state.cardInstances[action.source]?.definitionId).toBe(card);
    expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
    let installed = next();
    if (card === 1247) {
      const search = decide(installed, rest);
      expect(search.action.type).toBe("resolve_choice");
      const found = search.next();
      expect(
        found.runner.grip.some(
          (id) => found.cardInstances[id]!.definitionId === 668,
        ),
      ).toBe(true);
      const install = decide(found, rest);
      expect(install.action.type).toBe("resolve_choice");
      installed = install.next();
    }
    const id = installed.runner.rig.hardware.find(
      (id) => installed.cardInstances[id]!.definitionId === 668,
    );
    expect(id).toBeDefined();
    expect(installed.cardInstances[id!]!.counters?.bit).toBe(3);
    expect(installed.runner.credits).toBe(
      state.runner.credits - (card === 1247 ? 3 : 2),
    );
    expect(installed.runner.clicks).toBe(state.runner.clicks - 1);
    expect(installed.firstRunnerReinstallationThisTurn).toBeUndefined();
    // Freshly Rigged now requires a *new* install and chooses its fort only
    // after that installation. This fixture must not expose the retired
    // preselected-HQ/R&D form based on the completed ordinary install.
    expect(
      getLegalActions(installed, "runner").some((a) =>
        a.type === "play_event" &&
        installed.cardInstances[a.source]?.definitionId === 1240 &&
        a.payload?.serverId !== undefined),
    ).toBe(false);
  },
);

it("prepares a useful heap target without finding a redundant hand chip first", () => {
  const { state, b } = position(rest);
  // A real optional search remains in hand. Do not rely on Freshly Rigged's
  // retired trigger from an already-completed Workshop installation.
  b.withRunnerResourceInstalled(1242)
    .withRunnerCardInGrip(1247)
    .withRunnerCardInGrip(1236);
  const pico = state.runner.grip.find(
    (id) => state.cardInstances[id]!.definitionId === 1236,
  )!;
  state.runner.grip.splice(state.runner.grip.indexOf(pico), 1);
  state.runner.heap.push(pico);
  Object.assign(state.cardInstances[pico]!, {
    zone: { side: "runner", zone: "heap" },
    faceup: true,
  });
  const choice = decide(state, rest);
  expect(choice.action.payload?.cardImplementationEffectKind).toBe(
    "prepare_next_turn_reserve_trade",
  );
  expect(choice.action.payload?.secondTargetCardId).toBeUndefined();
  expect(choice.next().cardInstances[pico]!.programReserve).toBeDefined();
});

it.each([
  [0, false],
  [1, false],
  [0, true],
  [1, true],
] as const)("reserve setup %i %s", (counter, rezzed) => {
  const { state, b } = position(toll);
  b.withCorpRemoteRoot("r1", 1252, counter, { faceup: rezzed, rezzed })
    .withRezzedCorpIceOnServer("hq", 658)
    .withCorpCredits(1)
    .withRunnerCredits(0)
    .withCorpCardInHq(724);
  const ice = state.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
  state.cardInstances[ice]!.maintenance = true;
  const { action, input, plan, next } = decide(state, toll);
  if (counter && rezzed) {
    const candidate = corpCandidate(input, "repair_card");
    expect(
      input.legalActions.find((a) => a.actionId === candidate.actionId)?.payload
        ?.maintenanceReserveId,
    ).toBeDefined();
    const assessment = assessIceMaintenanceRepair(input, candidate, []);
    expect(assessment?.evidenceCode).toContain("material_path_tax");
    expect(assessment?.signal?.centralPressure).toBe("material");
  }
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(action.type).toBe(
    counter ? (rezzed ? "repair_card" : "rez_card") : "advance_card",
  );
  const reserve = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  let after = next();
  if (!counter && !rezzed) {
    const rez = decide(after, toll);
    expect(rez.action.type).toBe("rez_card");
    after = rez.next();
  }
  if (!counter || !rezzed) {
    const repair = decide(after, toll);
    expect(repair.action.type).toBe("repair_card");
    expect(repair.action.payload?.maintenanceReserveId).toBe(reserve);
    after = repair.next();
  }
  expect(after.cardInstances[ice]!.maintenance).not.toBe(true);
  expect(after.cardInstances[reserve]!.advancementCounters).toBe(0);
  expect(after.corp.credits).toBe(counter);
  expect(after.corp.clicks).toBe(state.corp.clicks - (counter ? 1 : 2));
  const draw = decide(after, toll);
  expect(draw.action.type).toBe("resolve_choice");
  expect(draw.next().corp.hq.length).toBe(state.corp.hq.length + 1);
});

it.each([2, 10])(
  "prepares a trace hub only for a contest the boost can tip (%i credits)",
  (credits) => {
    const { state, b } = position(toll);
    b.withCorpRemoteRoot("r1", 726, 0, { faceup: false, rezzed: false })
      .withRezzedCorpIceOnServer("rd", 658)
      .withRezzedCorpIceOnServer("hq", 729)
      .withCorpCredits(4)
      .withRunnerCredits(credits);
    const { action, input, next } = decide(state, toll);
    if (credits === 10) {
      expect(
        normalMaintenanceSupportSignal(
          input,
          corpCandidate(input, "rez_card"),
          [],
        ),
      ).toBeUndefined();
      expect(action.type).not.toBe("rez_card");
      return;
    }
    expect(
      normalMaintenanceSupportSignal(
        input,
        corpCandidate(input, "rez_card"),
        [],
      )?.phase,
    ).toBe("prepare_maintenance");
    expect(action.type).toBe("rez_card");
    const after = next();
    expect(after.cardInstances[action.source]?.rezzed).toBe(true);
    expect(after.corp.credits).toBe(state.corp.credits - 2);
  },
);

it.each(["no-repair", "no-click", "low-rd"] as const)(
  "avoids speculative development (%s)",
  (mode) => {
    const { state, b } = position(toll);
    b.withCorpRemoteRoot("r1", 1252, 0, { rezzed: true, faceup: true })
      .withRezzedCorpIceOnServer("hq", 658)
      .withCorpCredits(1)
      .withCorpCardInHq(724);
    const ice = state.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
    if (mode !== "no-repair") state.cardInstances[ice]!.maintenance = true;
    if (mode === "no-click") state.corp.clicks = 1;
    if (mode === "low-rd") {
      const rest = state.corp.rd.splice(1);
      for (const id of rest) {
        state.corp.archives.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      }
    }
    const { action, input } = decide(state, toll);
    expect(
      normalMaintenanceSupportSignal(
        input,
        corpCandidate(input, "advance_card"),
        [],
      ),
    ).toBeUndefined();
    expect(action.type).not.toBe("advance_card");
  },
);
it("does not rez a trace hub on income potential alone", () => {
  const { state, b } = position(toll);
  b.withCorpRemoteRoot("r1", 726, 0, { faceup: false, rezzed: false })
    .withRezzedCorpIceOnServer("rd", 729)
    .withCorpCredits(4)
    .withRunnerCredits(2);
  const { input, action } = decide(state, toll);
  expect(
    normalMaintenanceSupportSignal(input, corpCandidate(input, "rez_card"), []),
  ).toBeUndefined();
  expect(action.type).not.toBe("rez_card");
});
it.each([false, true])(
  "compares restored income against an ordinary credit action when the hub is down (Maestro %s)",
  (maestro) => {
    const { state, b } = position(toll);
    b.withCorpRemoteRoot("r1", 726, 0, { faceup: true, rezzed: true })
      .withCorpRemoteRoot("r2", 1252, 1, { faceup: true, rezzed: true })
      .withRezzedCorpIceOnServer("rd", 658)
      .withCorpCredits(0);
    const hub = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
    state.cardInstances[hub]!.maintenance = true;
    const { action, input, next, plan, comparison } = decide(
      state,
      toll,
      maestro,
    );
    if (maestro) {
      const option = comparison!.options.find(
        (o) => o.economyEffect?.kind === "repair",
      )!;
      expect(option.economyEffect).toMatchObject({
        timing: "require_fresh_engine_offer",
        upfront: 0,
      });
      expect(option.outlook!.steps).toHaveLength(0);
    }
    expect(
      input.legalActions.some(
        (a) =>
          a.type === "repair_card" &&
          a.source === hub &&
          a.payload?.maintenanceReserveId,
      ),
    ).toBe(true);
    expect(action.type).toBe("repair_card");
    expect(plan.selectedPlan?.moduleId).toBe("corp.economy");
    expect(next().cardInstances[hub]!.maintenance).not.toBe(true);
  },
);

it.each(["no-breaker", "open", "active-pool"] as const)(
  "does not prepay without uncovered breaker demand (%s)",
  (mode) => {
    const { state, b } = position(rest);
    b.withRunnerCardInGrip(668)
      .withRunnerCardInGrip(1224)
      .withRunnerCardInGrip(1240)
      .withRunnerCardInGrip(1256)
      .withCorpCredits(0)
      .withCorpCardInHq(724);
    if (mode !== "open")
      b.withRezzedCorpIceOnServer("hq", 729).withRezzedCorpIceOnServer(
        "rd",
        703,
      );
    if (mode !== "no-breaker") {
      installRunnerProgramForTest(state, 712);
      installRunnerProgramForTest(state, 710);
    }
    if (mode === "active-pool") {
      const id = installRunnerHardwareForTest(state, 668);
      state.cardInstances[id]!.counters = { bit: 3 };
      const index = state.runner.stack.findIndex(
        (copy) => state.cardInstances[copy]!.definitionId === 668,
      );
      expect(index).toBeGreaterThanOrEqual(0);
      const [second] = state.runner.stack.splice(index, 1);
      state.runner.grip.push(second!);
      state.cardInstances[second!]!.zone = { side: "runner", zone: "grip" };
    }
    const { input, action } = decide(state, rest);
    const offer = input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        state.cardInstances[a.source]?.definitionId === 668,
    );
    expect(offer).toBeDefined();
    expect(action.actionId).not.toBe(offer!.actionId);
  },
);
