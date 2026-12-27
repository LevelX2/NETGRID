import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { rankCorpProgramTrashChoiceOptionIds } from "../corp/defense/program-trash-targets";

describe("rankCorpProgramTrashChoiceOptionIds", () => {
  it("includes a publicly converted Corp agenda controlled as a Runner program", () => {
    const { input, action, choice } = fixture();
    const converted = input.playerView.opponent.rig![1]!;
    converted.type = "agenda";
    converted.owner = "corp";
    converted.installedAsRunnerProgram = {
      memoryCost: 2,
      scoreAsAgendaAction: true,
    };
    const selection = rankCorpProgramTrashChoiceOptionIds(
        input,
        action,
        choice,
        choice.options,
        () => [],
      );
    expect(selection).toMatchObject({
      optionIds: [
        choice.options.find((o) => o.value === converted.instanceId)!.id,
      ],
      coverageStatus: "complete",
    });
    delete converted.installedAsRunnerProgram;
    expect(
      rankCorpProgramTrashChoiceOptionIds(
        input,
        action,
        choice,
        choice.options,
        () => [],
      ),
    ).toBeUndefined();
  });
  it("binds the exact public encounter choice and distinguishes a compiled breaker from support", () => {
    const { input, action, choice } = fixture();
    const breaker = input.playerView.opponent.rig!.find(
      (card) =>
        card.definitionId === syntheticCardDefinitionId("breaker_program"),
    )!;

    const selection = rankCorpProgramTrashChoiceOptionIds(
        input,
        action,
        choice,
        choice.options,
        (definitionId) =>
          definitionId === syntheticCardDefinitionId("breaker_program")
            ? ["icebreaker", "universal_breaker"]
            : ["icebreaker_support"],
      );
    expect(selection).toMatchObject({
      optionIds: [
        choice.options.find((o) => o.value === breaker.instanceId)!.id,
      ],
      coverageStatus: "complete",
    });
  });

  it("requires a removal projection even without rezzed ICE coverage", () => {
    const { input, action, choice } = fixture();
    delete choice.options[0]!.runnerProgramTrashQuote;
    expect(() =>
      rankCorpProgramTrashChoiceOptionIds(
        input,
        action,
        choice,
        choice.options,
        () => [],
      ),
    ).toThrow(expect.objectContaining({ code: "missing_action_semantics" }));
  });

  it("rejects a trace-success source that falsely retains an active encounter", () => {
    const { input, action, choice } = fixture();
    choice.source = choice.source.replace(/:encounter$/, ":trace_success");
    expect(
      rankCorpProgramTrashChoiceOptionIds(
        input,
        action,
        choice,
        choice.options,
        () => [],
      ),
    ).toBeUndefined();
  });

  it.each([
    [
      "wrong encountered ICE",
      (input: AiDecisionInput) => {
        input.playerView.run!.encounteredIce!.instanceId = "other_ice";
      },
    ],
    [
      "wrong run",
      (input: AiDecisionInput) => {
        input.playerView.run!.runId = 2;
      },
    ],
    [
      "partial option set",
      (input: AiDecisionInput) => {
        input.playerView.opponent.rig!.push(
          program("unbound_program", syntheticCardDefinitionId("utility")),
        );
      },
    ],
    [
      "hidden choice",
      (input: AiDecisionInput) => {
        input.playerView.pendingChoice!.visibility = "hidden_info_barrier";
      },
    ],
  ])("fails closed for %s", (_label, mutate) => {
    const { input, action } = fixture();
    mutate(input);
    const choice = input.playerView.pendingChoice!;

    expect(
      rankCorpProgramTrashChoiceOptionIds(
        input,
        action,
        choice,
        choice.options,
        () => [],
      ),
    ).toBeUndefined();
  });
});

function fixture(): {
  input: AiDecisionInput;
  action: LegalAction;
  choice: NonNullable<AiDecisionInput["playerView"]["pendingChoice"]>;
} {
  const source = [
    "card_implementation.trash_installed_program",
    "1",
    "colonel_1",
    "0",
    "73",
    "trash_program",
    "trash_installed_program",
    "encounter",
  ].join(":");
  const input = {
    side: "corp",
    seed: "corp-program-trash-choice",
    decisionId: "corp-program-trash-choice:7",
    profileId: "corp-program-trash-choice",
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      stateVersion: 7,
      timingPoint: "run.encounter_ice",
      winner: null,
      own: { credits: 5, gripOrHq: [], scoreArea: [] },
      opponent: {
        credits: 5,
        rig: [
          program(
            "breaker_1",
            syntheticCardDefinitionId("breaker_program"),
            2,
            1,
          ),
          program(
            "utility_1",
            syntheticCardDefinitionId("utility_program"),
            8,
            2,
          ),
        ],
      },
      servers: [
        {
          id: "rd",
          label: "R&D",
          root: [],
          ice: [
            {
              instanceId: "colonel_1",
              definitionId: 73,
              known: true,
              effectiveRunQuote: {
                iceInstanceId: "colonel_1",
                iceDefinitionId: 73,
                effectiveStrength: 4,
                subroutines: [
                  { id: "trash_program", type: "trash_installed_program" },
                ],
              },
            },
          ],
        },
      ],
      run: {
        runId: 1,
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        encounteredIce: {
          instanceId: "colonel_1",
          definitionId: 73,
          known: true,
          effectiveRunQuote: {
            iceInstanceId: "colonel_1",
            iceDefinitionId: 73,
            effectiveStrength: 4,
            subroutines: [
              { id: "trash_program", type: "trash_installed_program" },
            ],
          },
        },
      },
      pendingChoice: {
        choiceId: "trash_installed_program_7",
        side: "corp",
        source,
        prompt: "Choose a program",
        kind: "select_cards",
        options: [
          { id: "card_breaker_1", label: "Breaker", value: "breaker_1" },
          { id: "card_utility_1", label: "Utility", value: "utility_1" },
        ],
        minSelections: 1,
        maxSelections: 1,
        stateVersion: 7,
        visibility: "public",
      },
      legalActions: [],
    },
    legalActions: [],
  } as unknown as AiDecisionInput;
  const choice = input.playerView.pendingChoice!;
  const rig = input.playerView.opponent.rig!;
  for (const option of choice.options) {
    const target = rig.find((card) => card.instanceId === option.value);
    if (!target) throw new Error("Unbound program in choice fixture");
    // No rezzed ICE contributes to coverage here. Each removal still has
    // a distinct projected rig, even when both coverage losses are zero.
    option.runnerProgramTrashQuote = {
      schemaVersion: 1,
      context: "after_program_removal_before_followup",
      choiceId: choice.choiceId,
      choiceSource: choice.source,
      stateVersion: input.playerView.stateVersion,
      optionId: option.id,
      targetProgramInstanceId: target.instanceId,
      status: "complete",
      runnerRig: rig.filter((card) => card !== target),
      servers: input.playerView.servers.map(({ id }) => ({
        id,
        root: [],
        ice: [],
      })),
    };
  }
  const action = {
    actionId: "cn",
    side: "corp",
    type: "resolve_choice",
    label: "Resolve choice",
    source: "game_rule",
    timingPoint: "run.encounter_ice",
    expiresAtStateVersion: 7,
    costs: [],
    targetRequirements: [],
    visibility: "public",
    choiceRequirements: [
      {
        choiceId: choice.choiceId,
        minSelections: 1,
        maxSelections: 1,
        optionIds: choice.options.map((option) => option.id),
      },
    ],
  } as unknown as LegalAction;
  input.legalActions = [action];
  input.playerView.legalActions = [action];
  return { input, action, choice };
}

function program(
  instanceId: string,
  definitionId: number,
  installCost = 1,
  memoryCost = 1,
): VisibleCard {
  return {
    instanceId,
    definitionId,
    known: true,
    owner: "runner",
    controller: "runner",
    type: "program",
    installCost,
    memoryCost,
  };
}
