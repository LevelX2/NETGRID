import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  additionalSubroutinesForIce,
  dynamicSubroutineAttributionFor,
} from "../../ability-engine/additional-subroutine-modifiers";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";

const CRYSTAL_WALL = 444 as CardDefinitionId;
const ENCODER = 532 as CardDefinitionId;
const GALATEA = 81 as CardDefinitionId;
const GATEKEEPER = 82 as CardDefinitionId;
const TUTOR = 486 as CardDefinitionId;

describe("effective ICE run subroutines", () => {
  it("stacks separately attributed run-duration subroutines without mark-copying external modifiers", () => {
    const targetId = "target_ice" as CardInstanceId;
    const externalSourceId = "external_source_ice" as CardInstanceId;
    const definition = CARD_DEFINITIONS_BY_ID[CRYSTAL_WALL]!;
    const state = {
      cardInstances: {
        [targetId]: {
          id: targetId,
          definitionId: CRYSTAL_WALL,
          owner: "corp",
          controller: "corp",
          faceup: true,
          rezzed: true,
          counters: { mark: 1 },
          zone: { side: "corp", zone: "serverIce", serverId: "rd" },
        },
        [externalSourceId]: {
          id: externalSourceId,
          definitionId: CRYSTAL_WALL,
          owner: "corp",
          controller: "corp",
          faceup: true,
          rezzed: true,
          zone: { side: "corp", zone: "serverIce", serverId: "rd" },
        },
      },
      corp: {
        scoreArea: [],
        servers: [
          {
            id: "rd",
            label: "R&D",
            kind: "rd",
            ice: [targetId, externalSourceId],
            root: [],
          },
        ],
      },
      run: {
        attackedServerId: "rd",
        encounteredIceId: targetId,
        runDurationAdditionalSubroutineModifiers: [
          {
            modifierId: "tutor_modifier_1",
            sourceCardInstanceId: externalSourceId,
            sourceDefinitionId: CRYSTAL_WALL,
            subroutineKind: "end_the_run",
            append: "after_existing",
          },
          {
            modifierId: "tutor_modifier_2",
            sourceCardInstanceId: externalSourceId,
            sourceDefinitionId: CRYSTAL_WALL,
            subroutineKind: "end_the_run",
            append: "after_existing",
          },
        ],
        encounterAdditionalSubroutines: [
          {
            sourceCardInstanceId: targetId,
            sourceDefinitionId: CRYSTAL_WALL,
            sourceTitle: definition.title,
            subroutineKind: "trash_installed_program",
            position: "before_existing",
            programTarget: "faceup_runner_controlled_programs",
          },
          {
            sourceCardInstanceId: targetId,
            sourceDefinitionId: CRYSTAL_WALL,
            sourceTitle: definition.title,
            subroutineKind: "end_the_run",
          },
        ],
      },
    } as unknown as GameState;

    const subroutines = effectiveIceRunSubroutines(state, targetId, definition);
    const ids = subroutines.map((subroutine) => subroutine.id);

    expect(ids).toEqual(subroutines.map((_, index) => index.toString(36)));
    expect(
      subroutines.slice(0, 2).map((subroutine) => subroutine.type),
    ).toEqual(["trash_installed_program", "trash_installed_program"]);
    expect(subroutines[0]?.programTarget).toBe(
      "faceup_runner_controlled_programs",
    );
    expect(subroutines[1]?.programTarget).toBe(
      "faceup_runner_controlled_programs",
    );
    expect(subroutines[2]?.provenance?.[0]).toBe("p");
    expect(
      subroutines
        .filter((subroutine) => subroutine.provenance?.[0] === "r")
        .map((subroutine) => dynamicSubroutineAttributionFor(subroutine)),
    ).toEqual([
      expect.objectContaining({ sourceCardInstanceId: externalSourceId }),
      expect.objectContaining({ sourceCardInstanceId: externalSourceId }),
    ]);
    expect(
      subroutines.filter(
        (subroutine) =>
          subroutine.provenance?.[0] === "e" ||
          (subroutine.provenance?.[0] === "m" &&
            subroutine.provenance[1][0] === "e"),
      ),
    ).toHaveLength(4);
    expect(subroutines).toHaveLength(
      (definition.subroutines?.length ?? 0) * 2 + 6,
    );
  });

  it("places Tutor after Gatekeeper's paid subroutines", () => {
    const targetId = "gatekeeper" as CardInstanceId;
    const tutorId = "tutor" as CardInstanceId;
    const definition = CARD_DEFINITIONS_BY_ID[GATEKEEPER]!;
    const state = {
      cardInstances: {
        [targetId]: {
          id: targetId,
          definitionId: GATEKEEPER,
          owner: "corp",
          controller: "corp",
          faceup: true,
          rezzed: true,
          variableIceState: {
            family: "paid_end_the_run_subroutines",
            additionalCostPaid: 4,
            subroutineCount: 2,
          },
          zone: { side: "corp", zone: "serverIce", serverId: "rd" },
        },
        [tutorId]: {
          id: tutorId,
          definitionId: TUTOR,
          owner: "corp",
          controller: "corp",
          faceup: true,
          rezzed: true,
          zone: { side: "corp", zone: "serverIce", serverId: "rd" },
        },
      },
      corp: {
        scoreArea: [],
        servers: [
          {
            id: "rd",
            label: "R&D",
            kind: "rd",
            ice: [targetId, tutorId],
            root: [],
          },
        ],
      },
      run: {
        attackedServerId: "rd",
        encounteredIceId: targetId,
        runDurationAdditionalSubroutineModifiers: [
          {
            modifierId: "tutor_modifier",
            sourceCardInstanceId: tutorId,
            sourceDefinitionId: TUTOR,
            subroutineKind: "end_the_run",
            append: "after_existing",
          },
        ],
      },
    } as unknown as GameState;

    const before = structuredClone(state);
    const subroutines = effectiveIceRunSubroutines(state, targetId, definition);
    expect(subroutines.map((subroutine) => subroutine.id)).toEqual(["0", "1", "2"]);
    expect(subroutines.map((subroutine) => subroutine.type)).toEqual([
      "end_the_run", "end_the_run", "end_the_run",
    ]);
    expect(subroutines.slice(0, 2).some(
      (subroutine) => dynamicSubroutineAttributionFor(subroutine)?.sourceCardInstanceId === tutorId,
    )).toBe(false);
    expect(dynamicSubroutineAttributionFor(subroutines[2]!)).toMatchObject({
      sourceCardInstanceId: tutorId,
      sourceDefinitionId: TUTOR,
    });
    expect(state).toEqual(before);
    // A public access redirect does not move the ICE to another fort.
    state.run!.accessServerOverride = "hq";
    expect(effectiveIceRunSubroutines(state, targetId, definition)).toHaveLength(3);
    const onDifferentFort = structuredClone(state);
    onDifferentFort.cardInstances[targetId]!.zone = { side: "corp", zone: "serverIce", serverId: "hq" };
    onDifferentFort.corp.servers[0]!.ice = [tutorId];
    onDifferentFort.corp.servers.push({ id: "hq", kind: "hq", label: "HQ", ice: [targetId], root: [] });
    expect(effectiveIceRunSubroutines(onDifferentFort, targetId, definition)).toHaveLength(2);
    const temporary = structuredClone(state);
    temporary.cardInstances[targetId]!.zone = { side: "special", zone: "set_aside", visibility: "public" };
    temporary.specialZones = { setAside: [targetId], removedFromGame: [] };
    temporary.corp.servers[0]!.ice = [tutorId];
    expect(effectiveIceRunSubroutines(temporary, targetId, definition)).toHaveLength(2);
    const noRun = structuredClone(state);
    delete noRun.run;
    expect(effectiveIceRunSubroutines(noRun, targetId, definition)).toHaveLength(2);
  });

  it.each([
    ["code_gate", 1],
    ["wall", 0],
  ] as const)(
    "matches Encoder against Galatea's effective %s subtype",
    (selectedSubtype, expectedCount) => {
      const targetId = "galatea" as CardInstanceId;
      const encoderId = "encoder" as CardInstanceId;
      const state = {
        cardInstances: {
          [targetId]: {
            id: targetId,
            definitionId: GALATEA,
            owner: "corp",
            controller: "corp",
            faceup: true,
            rezzed: true,
            variableIceState: {
              family: "alternate_subtype",
              additionalCostPaid: selectedSubtype === "code_gate" ? 1 : 0,
              value: 1,
              selectedSubtypes: [selectedSubtype],
            },
            zone: {
              side: "corp",
              zone: "serverIce",
              serverId: "r1",
            },
          },
          [encoderId]: {
            id: encoderId,
            definitionId: ENCODER,
            owner: "corp",
            controller: "corp",
            faceup: true,
            rezzed: true,
            zone: {
              side: "corp",
              zone: "serverRoot",
              serverId: "r1",
            },
          },
        },
        corp: {
          servers: [
            {
              id: "r1",
              label: "Remote 1",
              kind: "remote",
              ice: [targetId],
              root: [encoderId],
            },
          ],
        },
      } as unknown as GameState;

      expect(additionalSubroutinesForIce(state, targetId)).toHaveLength(
        expectedCount,
      );
    },
  );
});
