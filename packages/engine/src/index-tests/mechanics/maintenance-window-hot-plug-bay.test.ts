import { buildMatchPlayerOffer } from "../../game/player-offer";
import { payMaintenanceEntryCost } from "../../game/state/maintenance-state";
import {
  hotPlugFixture,
  openHotPlug,
} from "../../../../../tests/cards/hot-plug-bay/fixture";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  validateGameState,
  hashState,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import { CARD_DEFINITIONS } from "../../card-definitions";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { moveRunnerCardCopyToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";
import { runnerInstallCreditCost } from "../../game/payment/runner-install-cost";

function install(state: GameState, program: string, hosted?: boolean) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === program &&
      (!hosted || typeof a.payload?.hostOnCardId === "string"),
  );
}
function replay(initial: GameState, current: GameState) {
  const result = replayEvents(
    initial,
    current.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(current));
}
describe("Hot-Plug Bay normal run-window installation", () => {
  it("installs from hand before the same encounter, pays maintenance and normal credits without another action", () => {
    const f = openHotPlug(hotPlugFixture());
    const initial = structuredClone(f.state);
    expect(f.state.runner.grip).toContain(f.program);
    expect(f.state.runner.rig.programs).not.toContain(f.program);
    const after = install(f.state, f.program);
    expect(after.runner.clicks).toBe(f.state.runner.clicks);
    expect(after.runner.credits).toBe(
      f.state.runner.credits -
        Math.max(0, f.programDefinition.installCost! - 3),
    );
    expect(after.cardInstances[f.bay]!.maintenance).toBe(true);
    expect(after.runner.rig.programs).toEqual([...f.state.runner.rig.programs, f.program]);
    expect(after.runner.grip).toEqual(f.state.runner.grip.filter((id) => id !== f.program));
    expect(after.cardInstances[f.program]?.zone).toEqual({ side: "runner", zone: "rig" });
    expect(getPlayerView(after, "runner").own.maxHandSize).toBe(
      getPlayerView(f.state, "runner").own.maxHandSize - 1,
    );
    expect(after.run?.runId).toBe(f.state.run?.runId);
    expect(after.run?.phase).toBe("approach_ice");
    const encounter = apply(
      after,
      "runner",
      (a) => a.payload?.preEncounterInstallContinue === true,
    );
    expect(encounter.run?.phase).toBe("encounter_ice");
    expect(encounter.run?.encounteredIceId).toBe(f.ice);
    expect(encounter.run?.position).toEqual(f.state.run?.position);
    replay(initial, encounter);
  });
  it("uses Rig Doctor's real hand discount in midrun", () => {
    const f = openHotPlug(hotPlugFixture(true));
    const after = install(f.state, f.program);
    expect(after.runner.credits).toBe(
      f.state.runner.credits -
        Math.max(0, f.programDefinition.installCost! - 6),
    );
  });
  it("does not transfer that discount to Stack or Heap", () => {
    const f = hotPlugFixture(true);
    expect(runnerInstallCreditCost(f.state, f.program)).toBe(
      Math.max(0, f.programDefinition.installCost! - 3),
    );
    for (const zone of ["stack", "heap"] as const) {
      const state = structuredClone(f.state);
      state.runner.grip = state.runner.grip.filter((id) => id !== f.program);
      state.runner[zone].push(f.program);
      state.cardInstances[f.program]!.zone = { side: "runner", zone };
      expect(runnerInstallCreditCost(state, f.program)).toBe(
        f.programDefinition.installCost,
      );
      const open = openHotPlug({ ...f, state });
      expect(
        getLegalActions(open.state, "runner").some(
          (a) => a.payload?.cardId === f.program && a.type === "install_card",
        ),
      ).toBe(false);
    }
  });
  it("can decline without paying maintenance or changing the ICE", () => {
    const f = openHotPlug(hotPlugFixture());
    const initial = structuredClone(f.state);
    const after = apply(
      f.state,
      "runner",
      (a) => a.payload?.preEncounterInstallContinue === true,
    );
    expect(after.cardInstances[f.bay]!.maintenance).toBeUndefined();
    expect(after.run?.encounteredIceId).toBe(f.ice);
    replay(initial, after);
  });
  it("rejects stale, wrong-side and unaffordable installations without spending the source", () => {
    const f = openHotPlug(hotPlugFixture(false, "Hunter", false, "Matador"));
    const offered = getLegalActions(f.state, "runner").find(
      (a) => a.payload?.cardId === f.program && a.type === "install_card",
    )!;
    for (const mode of ["stale", "side", "cash"] as const) {
      const state = structuredClone(f.state);
      if (mode === "cash") state.runner.credits = 0;
      const before = hashState(state);
      const result = applyAction(state, {
        matchId: state.matchId,
        side: mode === "side" ? "corp" : "runner",
        actionId: offered.actionId,
        clientKnownStateVersion:
          state.stateVersion - (mode === "stale" ? 1 : 0),
      });
      expect(result.ok).toBe(false);
      expect(hashState(result.state)).toBe(before);
    }
  });
  it("does not reopen the source after its maintenance payment", () => {
    const f = openHotPlug(hotPlugFixture());
    const after = install(f.state, f.program);
    expect(
      getLegalActions(after, "runner").some(
        (a) => a.payload?.preEncounterInstallSourceId === f.bay,
      ),
    ).toBe(false);
  });
});

function fillMemory(f: ReturnType<typeof hotPlugFixture>) {
  let state = f.state;
  state.runner.clicks = 20;
  state.runner.credits = 100;
  const ids = [
    ...new Set(
      Object.values(state.cardInstances)
        .filter((c) => c.owner === "runner" && c.definitionId !== 266)
        .map((c) => c.definitionId),
    ),
  ];
  for (const id of ids) {
    if (id === 650 || id === 647) continue;
    const def = CARD_DEFINITIONS.find((d) => d.id === id)!;
    if (def.type === "program" && (def.memoryCost ?? 0) > 0)
      moveRunnerCardCopyToGrip(state, id);
  }
  for (
    let n = 0;
    state.runner.memoryUsed < runnerMemoryLimit(state) && n < 12;
    n++
  ) {
    const action = getLegalActions(state, "runner").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.cardId !== f.program &&
        a.payload?.hostOnCardId === undefined &&
        a.payload?.runnerProgramTrashBeforeInstall !== true &&
        CARD_DEFINITIONS.find(
          (d) =>
            d.id ===
            state.cardInstances[String(a.payload?.cardId)]?.definitionId,
        )?.type === "program",
    );
    if (!action) throw new Error("valid full-MU fixture cannot be populated");
    state = apply(state, "runner", (a) => a.actionId === action.actionId);
  }
  if (state.runner.memoryUsed !== runnerMemoryLimit(state))
    throw new Error("MU fixture is not full");
  return { ...f, state };
}
it("counts the window's discount before it opens the MU replacement choice", () => {
  const f = openHotPlug(
    fillMemory(hotPlugFixture(false, "Hunter", false, "Matador")),
  );
  f.state.runner.credits = Math.max(0, f.programDefinition.installCost! - 3);
  const opened = apply(
    f.state,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === f.program &&
      a.payload?.runnerProgramTrashBeforeInstall === true,
  );
  expect(opened.pendingChoice).toBeDefined();
});
it("uses the ordinary MU replacement choice midrun even with zero remaining actions", () => {
  const f = openHotPlug(fillMemory(hotPlugFixture()));
  f.state.runner.clicks = 0;
  const initial = structuredClone(f.state);
  const opened = apply(
    f.state,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === f.program &&
      a.payload?.runnerProgramTrashBeforeInstall === true,
  );
  expect(opened.cardInstances[f.bay]!.maintenance).toBe(true);
  expect(opened.pendingChoice?.continuation?.family).toBe(
    "runner_program_trash_before_install",
  );
  expect(opened.pendingChoice?.continuation).toHaveProperty("preEncounterInstallOriginActionId");
  const cause = getPlayerView(opened, "runner").pendingChoice?.continuation;
  expect(cause).toMatchObject({ family: "runner_program_trash_before_install" });
  expect(cause).not.toHaveProperty("preEncounterInstallOriginActionId");
  expect(cause).not.toHaveProperty("programSwapOriginActionId");
  const option = opened.pendingChoice!.options.find((o) => {
    const id = String(o.value);
    return (
      opened.runner.rig.programs.includes(id) &&
      CARD_DEFINITIONS.find(
        (d) => d.id === opened.cardInstances[id]!.definitionId,
      )!.memoryCost! >= 1
    );
  })!;
  const installed = applyChoice(opened, "runner", option.id);
  expect(installed.runner.rig.programs).toContain(f.program);
  expect(installed.runner.clicks).toBe(0);
  expect(
    installed.run?.preEncounterInstallWindow?.installation,
  ).toBeUndefined();
  replay(initial, installed);
});
it("can normally host the program on an installed daemon instead of spending more MU", () => {
  let f = hotPlugFixture();
  const host = moveRunnerCardCopyToGrip(f.state, 245);
  f = {
    ...f,
    state: apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === host,
    ),
  };
  const opened = openHotPlug(f),
    initial = structuredClone(opened.state);
  const installed = apply(
    opened.state,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === f.program &&
      a.payload?.hostOnCardId === host,
  );
  expect(installed.cardInstances[f.program]!.hostedOn).toBe(host);
  expect(installed.runner.memoryUsed).toBe(opened.state.runner.memoryUsed);
  replay(initial, installed);
});
it("installs a duplicate Unique Bay and can keep the existing copy in maintenance", () => {
  const f = hotPlugFixture();
  f.state.cardInstances[f.bay]!.maintenance = true;
  const duplicate = moveRunnerCardCopyToGrip(f.state, 650);
  expect(
    getLegalActions(f.state, "runner").some(
      (a) => a.type === "install_card" && a.payload?.cardId === duplicate,
    ),
  ).toBe(true);
  const installed = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.payload?.cardId === duplicate,
  );
  expect(installed.pendingChoice?.source).toBe("rules.unique_cleanup");
  const result = applyAction(installed, {
    matchId: installed.matchId,
    side: "runner",
    actionId: getLegalActions(installed, "runner").find(
      (a) => a.type === "resolve_choice",
    )!.actionId,
    clientKnownStateVersion: installed.stateVersion,
    selectedChoices: {
      choiceId: installed.pendingChoice!.choiceId,
      selectedOptionIds: [`keep_${f.bay}`],
    },
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.rig.hardware).toContain(f.bay);
  expect(result.state.runner.heap).toContain(duplicate);
  expect(result.state.cardInstances[f.bay]!.maintenance).toBe(true);
  replay(f.state, result.state);
});
it("opens for an already rezzed ICE and does not repeat the run-start lifecycle", () => {
  const f = hotPlugFixture();
  f.state.cardInstances[f.ice]!.rezzed = true;
  f.state.cardInstances[f.ice]!.faceup = true;
  const opened = openHotPlug(f),
    attempts = opened.state.runnerTurnFlags!.runAttemptsThisGame;
  const installed = install(opened.state, f.program);
  const encounter = apply(
    installed,
    "runner",
    (a) => a.payload?.preEncounterInstallContinue === true,
  );
  expect(encounter.runnerTurnFlags!.runAttemptsThisGame).toBe(attempts);
  expect(encounter.run?.encounteredIceId).toBe(f.ice);
});
it("does not create this window for an unrezzed ICE that the Corp passes", () => {
  const f = hotPlugFixture();
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = apply(state, "corp", (a) => a.type === "decline_rez");
  expect(state.run?.preEncounterInstallWindow).toBeUndefined();
  expect(state.cardInstances[f.bay]!.maintenance).toBeUndefined();
});
it("has no ability outside the pre-encounter window, and repair is own-main only", () => {
  const f = openHotPlug(hotPlugFixture());
  expect(
    getLegalActions(f.state, "runner").some((a) => a.type === "repair_card"),
  ).toBe(false);
  const installed = install(f.state, f.program);
  const encounter = apply(
    installed,
    "runner",
    (a) => a.payload?.preEncounterInstallContinue === true,
  );
  expect(
    getLegalActions(encounter, "runner").some(
      (a) => a.payload?.preEncounterInstallSourceId !== undefined,
    ),
  ).toBe(false);
});
it("cannot accept a changed program/source/ICE or private hand target using a stale binding", () => {
  const f = openHotPlug(hotPlugFixture());
  const action = getLegalActions(f.state, "runner").find(
    (a) => a.type === "install_card" && a.payload?.cardId === f.program,
  )!;
  for (const change of ["program", "source", "ice"] as const) {
    const state = structuredClone(f.state);
    if (change === "program") {
      state.runner.grip = state.runner.grip.filter((id) => id !== f.program);
      state.runner.heap.push(f.program);
      state.cardInstances[f.program]!.zone = { side: "runner", zone: "heap" };
    }
    if (change === "source") state.cardInstances[f.bay]!.maintenance = true;
    if (change === "ice") state.cardInstances[f.ice]!.rezzed = false;
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(result.state).toBe(state);
  }
});
it("does not inspect or expose the Corp's hidden hand or the other Runner hand cards", () => {
  const f = openHotPlug(hotPlugFixture());
  const alternate = structuredClone(f.state);
  const [one, two] = alternate.corp.hq;
  if (!one || !two) throw new Error("missing hidden-hand contrast");
  const firstDefinition = alternate.cardInstances[one]!.definitionId;
  alternate.cardInstances[one]!.definitionId =
    alternate.cardInstances[two]!.definitionId;
  alternate.cardInstances[two]!.definitionId = firstDefinition;
  expect(getPlayerView(f.state, "runner")).toEqual(
    getPlayerView(alternate, "runner"),
  );
  expect(getLegalActions(f.state, "runner")).toEqual(
    getLegalActions(alternate, "runner"),
  );
  const after = install(f.state, f.program),
    event = after.eventLog.at(-1)!;
  const publicText = JSON.stringify(event.publicPayload);
  for (const id of f.state.runner.grip.filter((id) => id !== f.program))
    expect(publicText).not.toContain(id);
});

it("pays normal restricted install credits in the same run window", () => {
  const f = hotPlugFixture(false, "Hunter", false, "Matador");
  const installer = moveRunnerCardCopyToGrip(f.state, 287);
  f.state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.payload?.cardId === installer,
  );
  const opened = openHotPlug(f);
  opened.state.runner.credits = 0;
  const before = opened.state.cardInstances[installer]!.counters?.bit;
  if (typeof before !== "number")
    throw new Error("Installer bit pool missing from valid fixture");
  const paid = apply(
    opened.state,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === f.program &&
      a.payload?.runnerInstallPaymentHostedCredits === 1,
  );
  expect(paid.runner.credits).toBe(0);
  expect(paid.cardInstances[installer]!.counters?.bit).toBe(before - 1);
  expect(paid.cardInstances[f.bay]!.maintenance).toBe(true);
});
it("repairs the actual Bay in own main for exactly one action and credit, with a private current hand-limit receipt", () => {
  const f = hotPlugFixture();
  payMaintenanceEntryCost(f.state, f.bay);
  const action = getLegalActions(f.state, "runner").find(
    (a) => a.type === "repair_card" && a.source === f.bay,
  )!;
  expect(action.runnerMaintenanceHandRepairQuote).toMatchObject({
    cost: { clicks: 1, credits: 1 },
    handLimitBefore: 5,
    handLimitAfter: 6,
  });
  const offer = buildMatchPlayerOffer(getPlayerView(f.state, "runner"));
  expect(
    offer.legalActions.some((a) =>
      Reflect.has(a, "runnerMaintenanceHandRepairQuote"),
    ),
  ).toBe(false);
  const repaired = apply(
    f.state,
    "runner",
    (a) => a.actionId === action.actionId,
  );
  expect(repaired.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(repaired.runner.credits).toBe(f.state.runner.credits - 1);
  expect(repaired.cardInstances[f.bay]!.maintenance).toBeUndefined();
  replay(f.state, repaired);
});

it("does not reopen a declined install window when the actual encounter-entry payment resumes after bank support", () => {
  const f = openHotPlug(hotPlugFixture(false, "Hunter", true));
  // Valid controlled state with the already resolved public Ball-and-Chain marker.
  f.state.run!.encounterTaxForFutureIce = 2;
  f.state.run!.encounterTaxSourceDefinitionId = CARD_DEFINITIONS.find(
    (d) => d.title === "Ball and Chain",
  )!.id;
  f.state.runner.credits = 0;
  expect(validateGameState(f.state).ok).toBe(true);
  const initial = structuredClone(f.state);
  let state = apply(
    f.state,
    "runner",
    (a) => a.payload?.preEncounterInstallContinue === true,
  );
  expect(state.run?.pendingEncounterEntryIceId).toBe(f.ice);
  expect(state.run?.preEncounterInstallWindow).toBeUndefined();
  expect(state.runnerCostPenaltySupportWindow).toBeDefined();
  state = apply(
    state,
    "runner",
    (a) => a.type === "activated_card_ability" && a.source === f.bank,
  );
  expect(state.runner.credits).toBe(2);
  state = apply(
    state,
    "runner",
    (a) => a.payload?.runnerCostPenaltySupportContinuation === true,
  );
  expect(state.run?.phase).toBe("encounter_ice");
  expect(state.run?.encounteredIceId).toBe(f.ice);
  expect(state.run?.preEncounterInstallWindow).toBeUndefined();
  expect(state.runner.credits).toBe(0);
  expect(state.cardInstances[f.bay]!.maintenance).toBeUndefined();
  replay(initial, state);
});
