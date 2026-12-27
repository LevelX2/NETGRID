import { describe, expect, it } from "vitest";

import {
  chronicleActionTypeBelongsToRunContext,
  chronicleAccessCompletesRun,
  chroniclePaymentSupportBelongsToRunPayload,
  chronicleRunnerAbilityBelongsToRunPayload,
  chronicleResolveChoiceBelongsToRunPayload,
  groupChronicleEntriesForRender,
  orderChronicleEntriesForDisplay,
  type ChronicleGroupableEntry,
} from "./chronicleGrouping";

function entry(
  id: string,
  groupLabel: string,
  groupKind: ChronicleGroupableEntry["groupKind"],
  groupInstanceKey?: string,
): ChronicleGroupableEntry {
  return {
    groupLabel,
    groupKind,
    turn:
      groupKind === "corp"
        ? { key: "turn:corp:1", side: "corp", label: "Zug 1 - Korp" }
        : { key: "turn:runner:2", side: "runner", label: "Zug 2 - Runner" },
    groupInstanceKey:
      groupInstanceKey ??
      (groupKind === "corp" ? "turn:corp:1" : "turn:runner:2"),
    item: { id },
  };
}

function debtEntry(
  id: string,
  actionType: string,
  start?: number,
  actionDebtAdded?: number,
): ChronicleGroupableEntry {
  return {
    groupLabel: "Zug 7 - Korp",
    groupKind: "corp",
    turn: { key: "turn:corp:7", side: "corp", label: "Zug 7 - Korp" },
    groupInstanceKey: "turn:corp:7",
    actionType,
    ...(actionDebtAdded ? { actionDebtAdded } : {}),
    item: {
      id,
      actor: "corp",
      ...(start ? { actionUse: { start, end: start } } : {}),
    },
  };
}

describe("groupChronicleEntriesForRender", () => {
  it("keeps the group anchor when a newer action is prepended", () => {
    const label = "Zug 2 - Runner";
    const older = [entry("score", label, "runner")];
    const updated = [entry("gain-credit", label, "runner"), ...older];
    expect(groupChronicleEntriesForRender(older)[0]?.oldestItemId).toBe(
      "score",
    );
    expect(groupChronicleEntriesForRender(updated)[0]?.oldestItemId).toBe(
      "score",
    );
  });

  it("keeps a multi-access run open until its final access", () => {
    expect(
      chronicleAccessCompletesRun({
        accessIndex: 0,
        serverCardOrigin: "rd", currentAccessGroup: "server_cards",
        serverCardsAccessed: 1, serverCardsTotal: 4,
        installedUpgradesAccessed: 0, installedUpgradesTotal: 0,
        effectiveAccessCount: 4,
      }),
    ).toBe(false);
    expect(
      chronicleAccessCompletesRun({
        accessIndex: 3,
        serverCardOrigin: "rd", currentAccessGroup: "server_cards",
        serverCardsAccessed: 4, serverCardsTotal: 4,
        installedUpgradesAccessed: 0, installedUpgradesTotal: 0,
        effectiveAccessCount: 4,
      }),
    ).toBe(true);
    // Synthetic remote queue with two skipped roots before the current access.
    expect(chronicleAccessCompletesRun({
      accessIndex: 5, effectiveAccessCount: 5,
      serverCardOrigin: "remote_root", currentAccessGroup: "server_cards",
      serverCardsAccessed: 4, serverCardsTotal: 5,
      installedUpgradesAccessed: 0, installedUpgradesTotal: 0,
    })).toBe(false);
    expect(chronicleAccessCompletesRun({})).toBe(true);
  });

  it("keeps root-card rez actions inside the active run group", () => {
    expect(chronicleActionTypeBelongsToRunContext("rez_card")).toBe(true);
    expect(chronicleActionTypeBelongsToRunContext("install_card")).toBe(false);
  });

  it("keeps MU-checkpoint cleanup inside the completed access run", () => {
    expect(
      chronicleResolveChoiceBelongsToRunPayload({
        runnerMemoryCheckpointResolved: true,
        trashedProgramCount: 1,
        trashedCardDefinitionIds: 591,
      }),
    ).toBe(true);
  });

  it("keeps the Schematics review finish inside its active HQ run", () => {
    expect(
      chronicleResolveChoiceBelongsToRunPayload({
        hiddenZoneAction:
          "schematics_search_engine_expose_installed_cards_finish",
        breachId: "run_1.breach",
        serverId: "hq",
      }),
    ).toBe(true);
  });

  it("keeps Fall Guy tag avoidance eligible for the active run group", () => {
    expect(
      chronicleResolveChoiceBelongsToRunPayload({
        eventModificationKind: "avoid",
        eventModificationDecision: "apply",
        eventModificationOutcome: "avoided",
        imminentEventType: "add_tag",
        sourceDefinitionId: 373,
      }),
    ).toBe(true);
  });

  it("keeps Hidden-Bank payment support in the active run group", () => {
    expect(
      chroniclePaymentSupportBelongsToRunPayload({
        cardImplementationAbility: "activated",
        cardImplementationAbilityTiming: "runner_cost_penalty_support",
      }),
    ).toBe(true);
    expect(
      chroniclePaymentSupportBelongsToRunPayload({
        cardImplementationAbility: "activated",
        cardImplementationAbilityTiming: "runner_main",
      }),
    ).toBe(false);
  });

  it("keeps runner run-strength abilities in the active run group", () => {
    expect(
      chronicleRunnerAbilityBelongsToRunPayload({
        runnerAbility: "boost_icebreaker_for_run",
      }),
    ).toBe(true);
    expect(chronicleRunnerAbilityBelongsToRunPayload({})).toBe(false);
  });

  it("keeps consecutive runs on the same target as separate render groups", () => {
    const groups = groupChronicleEntriesForRender([
      entry("evt_run_2_end", "Run auf HQ", "run", "run:evt_run_2_start"),
      entry("evt_run_2_start", "Run auf HQ", "run", "run:evt_run_2_start"),
      entry("evt_run_1_end", "Run auf HQ", "run", "run:evt_run_1_start"),
      entry("evt_run_1_start", "Run auf HQ", "run", "run:evt_run_1_start"),
    ]);

    expect(groups.map((group) => group.label)).toEqual([
      "Run auf HQ",
      "Run auf HQ",
    ]);
    expect(
      groups.map((group) =>
        group.entries.map((groupEntry) => groupEntry.item?.id),
      ),
    ).toEqual([
      ["evt_run_2_end", "evt_run_2_start"],
      ["evt_run_1_end", "evt_run_1_start"],
    ]);
  });

  it("merges adjacent entries of one turn despite different labels", () => {
    const groups = groupChronicleEntriesForRender([
      entry("evt_gain_1", "Zug 1 - Korp", "corp"),
      entry("evt_gain_2", "Tour 1 - Corpo", "corp"),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.entries.map((groupEntry) => groupEntry.item?.id)).toEqual(
      ["evt_gain_1", "evt_gain_2"],
    );
  });

  it("keeps Runner-virus purge first when reading the newest-first display bottom-up", () => {
    const ordered = orderChronicleEntriesForDisplay([
      debtEntry("evt_end_turn", "end_turn"),
      debtEntry("evt_forgo_3", "forgo_action", 3),
      debtEntry("evt_forgo_2", "forgo_action", 2),
      debtEntry("evt_purge", "purge_runner_virus_counters", undefined, 3),
      debtEntry("evt_forgo_1", "forgo_action", 1),
      debtEntry("evt_gain", "gain_credit", 4),
    ]);

    expect(ordered.map((item) => item.item?.id)).toEqual([
      "evt_end_turn",
      "evt_forgo_3",
      "evt_forgo_2",
      "evt_forgo_1",
      "evt_purge",
      "evt_gain",
    ]);
  });
});
