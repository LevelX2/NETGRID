import { describe, expect, it } from "vitest";
import { buildPublicAbilitySchemaContext } from "../../mechanics/public-payload-schema";
import { createGame } from "../create-game";
import { buildLegalAction, makeActionId } from "./action-builders";

describe("turn action builders", () => {
  it("builds stable basic main actions without index.ts helpers", () => {
    const state = createGame({
      seed: "arch-2-turn-action-builder",
      setupMode: "completed",
    });

    const before = structuredClone(state);
    expect(
      buildLegalAction(
        state,
        "corp",
        "gain_credit",
        "1 Credit nehmen",
        "basic_action",
        [{ clicks: 1 }],
      ),
    ).toMatchObject({
      actionId: "cb",
      side: "corp",
      type: "gain_credit",
      label: "1 Credit nehmen",
      source: "basic_action",
      timingPoint: state.timingPoint,
      costs: [{ clicks: 1 }],
      targetRequirements: [],
      visibility: "private_to_actor",
      expiresAtStateVersion: state.stateVersion,
    });
    expect(state).toEqual(before);
  });

  it("keeps the exact stable fields from the event schema for both visibilities", () => {
    const state = createGame({
      seed: "action-metadata",
      setupMode: "completed",
    });
    for (const side of ["corp", "runner"] as const) {
      for (const payload of [
        { serverId: "rd", iceInstallIndex: 0 },
        {
          abilityId: "explicit",
          effectKind: "install_card",
          sourceDefinitionId: 589,
        },
        {
          hiddenZoneAction: "look",
          hiddenZoneBarrier: true,
          redactedKind: "card",
        },
        {
          v1919OperationAbility: "move_advancement_counters",
          targetCardDefinitionId: 70,
        },
      ] as const) {
        const action = buildLegalAction(
          state,
          side,
          "install_card",
          "Install",
          "game_rule",
          [],
          payload,
        );
        const visible = side === "runner";
        expect(action.visibility).toBe(visible ? "public" : "private_to_actor");
        const schema = buildPublicAbilitySchemaContext(
          "install_card",
          payload,
          {},
          visible ? "public" : "private_to_side",
        );
        expect(action.payload).toStrictEqual({
          ...payload,
          ...(schema.abilityFamily
            ? { abilityFamily: schema.abilityFamily }
            : {}),
          ...(schema.abilityId ? { abilityId: schema.abilityId } : {}),
          ...(schema.effectKind ? { effectKind: schema.effectKind } : {}),
        });
      }
    }
  });

  it("keeps payload-bearing action IDs stable", () => {
    expect(
      makeActionId(
        "start_run",
        "runner",
        { serverId: "rd", runStartTaxCredits: 2 },
        "basic_action",
      ),
    ).toBe("rs.rd");
  });

  it("distinguishes trace-success resource targets, including side-safe hidden slots", () => {
    const targets = [
      "resource_a",
      "resource_b",
      "hidden_slot_a",
      "hidden_slot_b",
    ];
    const ids = targets.map((target) =>
      makeActionId(
        "play_operation",
        "corp",
        { cardId: "operation", traceSuccessTargetCardId: target },
        "operation",
      ),
    );
    expect(new Set(ids).size).toBe(targets.length);
    expect(
      targets.map((target) =>
        makeActionId(
          "play_operation",
          "corp",
          { cardId: "operation", traceSuccessTargetCardId: target },
          "operation",
        ),
      ),
    ).toEqual(ids);
  });

  it("does not reinterpret legacy primitive ability IDs as canonical action identity", () => {
    expect(
      makeActionId(
        "trigger_ability",
        "runner",
        { cardImplementationAbilityId: "legacy:primitive" },
        "legacy-source",
      ),
    ).toBe("rx.legacy-source");
    expect(
      makeActionId(
        "trigger_ability",
        "runner",
        {
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: "test_card:gain",
        },
        "canonical-source",
      ),
    ).toBe("rx.canonical-source.test_card:gain");
  });

  it("distinguishes a bonus run from a normal run on the same server", () => {
    const normalRun = makeActionId(
      "start_run",
      "runner",
      { serverId: "rd", runStartTaxCredits: 0 },
      "basic_action",
    );
    const bonusRun = makeActionId(
      "start_run",
      "runner",
      {
        serverId: "rd",
        runStartTaxCredits: 0,
        bonusRunNoClick: true,
        bonusRunSource: 335,
      },
      "basic_action",
    );

    expect(normalRun).toBe("rs.rd");
    expect(bonusRun).toBe("rs.rd.bonus_run.335");
    expect(bonusRun).not.toBe(normalRun);
  });

  it("distinguishes side-safe target-server variants", () => {
    const hqTarget = makeActionId(
      "trigger_ability",
      "corp",
      {
        cardId: "source_ice",
        serverId: "rd",
        targetServerId: "hq",
        sourceIceIndex: 0,
        targetIceIndex: 0,
      },
      "source_ice",
    );
    const archivesTarget = makeActionId(
      "trigger_ability",
      "corp",
      {
        cardId: "source_ice",
        serverId: "rd",
        targetServerId: "archives",
        sourceIceIndex: 0,
        targetIceIndex: 0,
      },
      "source_ice",
    );

    expect(hqTarget).not.toBe(archivesTarget);
    expect(hqTarget).toContain(".hq.");
    expect(archivesTarget).toContain(".archives.");
  });

  it("distinguishes side-safe counter and decision variants", () => {
    const traceCounter = makeActionId(
      "trigger_ability",
      "runner",
      {
        cardId: "runner_identity",
        counterType: "trace_tag_counter",
        runnerAbility: "remove_runner_trace_counter",
      },
      "runner_identity",
    );
    const mastiffCounter = makeActionId(
      "trigger_ability",
      "runner",
      {
        cardId: "runner_identity",
        counterType: "mastiff",
        runnerAbility: "remove_runner_trace_counter",
      },
      "runner_identity",
    );
    const pay = makeActionId(
      "continue_run",
      "runner",
      { serverId: "rd", decision: "pay" },
      "game_rule",
    );
    const endRun = makeActionId(
      "continue_run",
      "runner",
      { serverId: "rd", decision: "end_run" },
      "game_rule",
    );

    expect(traceCounter).not.toBe(mastiffCounter);
    expect(pay).not.toBe(endRun);
  });
});
