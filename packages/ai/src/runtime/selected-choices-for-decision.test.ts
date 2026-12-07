import { instantiatePlanProposal } from "../plans/plan-instance";
import type { PlanInstance, PlanModuleId } from "../plans/plan-kernel-types";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import type {
  AiDecisionInput,
  CanonicalCapabilityId,
  CardDefinitionId,
  CorpOptionalRezChoiceQuote,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import {
  CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND,
  CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION,
} from "@netgrid/shared";
import { beforeEach, describe, expect, it } from "vitest";

import {
  rememberResidentPlanPortfolio,
  resetResidentPlanPortfolioMemory,
} from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../input-dto";
import {
  corpScoredAgendaHqShuffleProfile,
  corpScoredAgendaFreeRezProfile,
  corpScoredAgendaIceMarkProfile,
} from "./corp-canonical-card-facts";
import { selectedChoicesForDecision } from "./selected-choices-for-decision";

describe("selectedChoicesForDecision", () => {
  beforeEach(() => {
    resetResidentPlanPortfolioMemory();
  });

  it("orders two identical AI Boon run-start strength sources without changing the action", () => {
    const firstId = "c1bl";
    const secondId = "c1bm";
    const input = inputWithChoice(
      {
        choiceId: "runner_run_start_order_7",
        kind: "select_cards",
        source: "runner_run_start.order:7",
        minSelections: 1,
        maxSelections: 1,
        options: [secondId, firstId].map((instanceId) => ({
          id: `source_random_strength:${instanceId}`,
          label: "AI Boon",
          value: `random_strength:${instanceId}`,
        })),
      },
      {
        side: "runner",
        rig: [firstId, secondId].map((instanceId) => ({
          instanceId,
          definitionId: 214,
          known: true,
          type: "program",
        })) as never,
      },
    );
    input.playerView.timingPoint = "runner_action.main";
    const action = resolveChoiceActionForInput(input);
    const actionBefore = structuredClone(action);

    expect(
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toEqual({
      choiceId: "runner_run_start_order_7",
      selectedOptionIds: [`source_random_strength:${firstId}`],
    });
    expect(action).toEqual(actionBefore);
  });

  it("orders two identical Employee Empowerment sources without deciding the later draws", () => {
    const firstId = "c2jh";
    const secondId = "c2ji";
    const input = inputWithChoice(
      {
        choiceId: "corp_start_order_7",
        kind: "select_cards",
        source: "corp_start.order:7",
        minSelections: 1,
        maxSelections: 1,
        options: [secondId, firstId].map((instanceId) => ({
          id: `source_${instanceId}`,
          label: "Employee Empowerment",
          value: instanceId,
        })),
      },
      {
        side: "corp",
        scoreArea: [firstId, secondId].map((instanceId) => ({
          instanceId,
          definitionId: 411,
          known: true,
          type: "agenda",
        })) as never,
      },
    );
    input.playerView.timingPoint = "corp_draw.mandatory_draw";
    const action = resolveChoiceActionForInput(input);
    const actionBefore = structuredClone(action);

    expect(
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toEqual({
      choiceId: "corp_start_order_7",
      selectedOptionIds: [`source_${firstId}`],
    });
    expect(action).toEqual(actionBefore);
  });

  it("preserves current damage in an exactly bound PDCA replacement window", () => {
    const sourceCardId = "corp_pdca_1";
    const input = inputWithChoice(
      {
        kind: "select_option",
        source: `damage_replacement:${sourceCardId}:imminent_damage_7_run_1`,
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: `replace_${sourceCardId}_0`,
            label: "Keinen Damage ersetzen",
            value: "0",
          },
          {
            id: `replace_${sourceCardId}_1`,
            label: "1 Damage ersetzen",
            value: "1",
          },
          {
            id: `replace_${sourceCardId}_2`,
            label: "2 Damage ersetzen",
            value: "2",
          },
        ],
      },
      {
        scoreArea: [
          {
            instanceId: sourceCardId,
            definitionId: 64,
            known: true,
            type: "agenda",
          },
        ] as never,
      },
    );
    input.playerView.pendingChoice!.visibility = "public";
    const action = resolveChoiceActionForInput(input);

    expect(
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toEqual({
      choiceId: input.playerView.pendingChoice?.choiceId,
      selectedOptionIds: [`replace_${sourceCardId}_0`],
    });
  });

  it("fails closed when a PDCA replacement amount set is incomplete", () => {
    const sourceCardId = "corp_pdca_1";
    const input = inputWithChoice(
      {
        kind: "select_option",
        source: `damage_replacement:${sourceCardId}:imminent_damage_7_run_1`,
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: `replace_${sourceCardId}_0`,
            label: "Keinen Damage ersetzen",
            value: "0",
          },
          {
            id: `replace_${sourceCardId}_2`,
            label: "2 Damage ersetzen",
            value: "2",
          },
        ],
      },
      {
        scoreArea: [
          {
            instanceId: sourceCardId,
            definitionId: 64,
            known: true,
            type: "agenda",
          },
        ] as never,
      },
    );
    input.playerView.pendingChoice!.visibility = "public";
    const action = resolveChoiceActionForInput(input);

    expect(() =>
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toThrow("window_origin_missing");
  });

  it("materializes a program-trash install only from the plan-bound sacrifice set", () => {
    const sourceCardInstanceId = "runner_smc_1";
    const input = inputWithChoice(
      {
        kind: "select_cards",
        source: `runner_program_trash_before_install:${sourceCardInstanceId}:7:payment=ids=runner_installer_1;amounts=0`,
        continuation: {
          family: "runner_program_trash_before_install",
          originActionId: `rc.${sourceCardInstanceId}.${sourceCardInstanceId}.runner_program_trash_before_install.runner_installer_1.0`,
          sourceCardInstanceId,
          sourceCardDefinitionId: 271,
          createdAtStateVersion: 7,
        },
        minSelections: 0,
        maxSelections: 3,
        options: [
          { id: "card_snowball", label: "Snowball", value: "snowball" },
          { id: "card_dwarf", label: "Dwarf", value: "dwarf" },
          { id: "card_bartmoss", label: "Bartmoss", value: "bartmoss" },
        ],
      },
      {
        side: "runner",
        rig: [
          { instanceId: "snowball", known: true, type: "program" },
          { instanceId: "dwarf", known: true, type: "program" },
          { instanceId: "bartmoss", known: true, type: "program" },
        ] as never,
      },
    );
    const action = resolveChoiceActionForInput(input);
    const portfolio = {
      schemaVersion: "resident-plan-portfolio-v2",
      side: "runner",
      stateVersion: 6,
      rootForegroundInstanceId: "p66rnks1vkgcw2d11pnxw6kb2w",
      executorInstanceId: "p66rnks1vkgcw2d11pnxw6kb2w",
      selectedActionOrigin: {
        rootPlanInstanceId: "p66rnks1vkgcw2d11pnxw6kb2w",
        executorInstanceId: "p66rnks1vkgcw2d11pnxw6kb2w",
        selectedActionId: `rc.${sourceCardInstanceId}.${sourceCardInstanceId}.runner_program_trash_before_install.runner_installer_1.0`,
        selectedAtStateVersion: 6,
        immediateChoicePolicy: "resolve_runner_program_trash_before_install",
        sourceCardInstanceId,
        requiredMemoryToFree: 2,
        selectedCards: [
          { cardInstanceId: "bartmoss", memoryCost: 1 },
          { cardInstanceId: "snowball", memoryCost: 1 },
        ],
      },
      instances: [
        {
          ...choicePlanFixture(
            "runner.rig_and_coverage",
            "breaker_code_gate",
            6,
          ),
          instanceId: "p66rnks1vkgcw2d11pnxw6kb2w",
          moduleId: "runner.rig_and_coverage",
          executionState: "executor",
          moduleState: {
            kind: "coverage",
          },
        },
      ],
      completionHistory: [],
      transitions: [],
    } as never;

    expect(
      selectedChoicesForDecision(
        input,
        action,
        {
          ...unusedDependencies(),
          selectedRunnerProgramInstallTrashOptionIds: () => {
            throw new Error("strategy resolver must not run");
          },
        },
        portfolio,
      ),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["card_bartmoss", "card_snowball"],
    });

    const agendaProgram = input.playerView.own.rig!.find(
      (card) => card.instanceId === "bartmoss",
    )!;
    agendaProgram.type = "agenda";
    agendaProgram.installedAsRunnerProgram = {
      memoryCost: 1,
      scoreAsAgendaAction: true,
      removeFromGameOnLeavePlay: true,
      originalType: "agenda",
    };
    expect(
      selectedChoicesForDecision(
        input,
        action,
        unusedDependencies(),
        portfolio,
      ),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["card_bartmoss", "card_snowball"],
    });
    delete agendaProgram.installedAsRunnerProgram;
    expect(() =>
      selectedChoicesForDecision(
        input,
        action,
        unusedDependencies(),
        portfolio,
      ),
    ).toThrowError("window_origin_missing");
    input.playerView.pendingChoice!.source = `runner_program_trash_before_install:${sourceCardInstanceId}:7:unknown_suffix`;
    expect(() =>
      selectedChoicesForDecision(
        input,
        action,
        unusedDependencies(),
        portfolio,
      ),
    ).toThrowError("window_origin_missing");
  });

  it("fails closed when a program-trash install has no plan binding", () => {
    const input = inputWithChoice(
      {
        kind: "select_cards",
        source: "runner_program_trash_before_install:runner_smc_1:7",
        minSelections: 0,
        maxSelections: 1,
        options: [{ id: "card_program", label: "Program", value: "program" }],
      },
      {
        side: "runner",
        rig: [{ instanceId: "program", known: true, type: "program" }] as never,
      },
    );

    expect(() =>
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it("accepts an Engine-offered installed agenda that occupies a Runner program slot", () => {
    const installedAgendaProgramId = "installed-theorem-proof";
    const targetAgendaId = "accessed-theorem-proof";
    const retainedProgramId = "runner-program";
    const input = inputWithChoice(
      {
        kind: "select_cards",
        source: [
          "runner.program_install_memory",
          "access",
          targetAgendaId,
          "0",
          encodeURIComponent(`rt.${targetAgendaId}.${targetAgendaId}`),
          encodeURIComponent(
            `access.agenda_install_as_runner_program:${targetAgendaId}:2`,
          ),
        ].join(":"),
        minSelections: 1,
        maxSelections: 2,
        options: [
          {
            id: `card_${retainedProgramId}`,
            label: "Runner program",
            value: retainedProgramId,
          },
          {
            id: `card_${installedAgendaProgramId}`,
            label: "Installed Theorem Proof",
            value: installedAgendaProgramId,
          },
        ],
      },
      {
        side: "runner",
        rig: [
          {
            instanceId: retainedProgramId,
            definitionId: syntheticCardDefinitionId(
              "runner-program-definition",
            ),
            known: true,
            type: "program",
            controller: "runner",
          },
          {
            instanceId: installedAgendaProgramId,
            definitionId: 8,
            known: true,
            type: "agenda",
            controller: "runner",
          },
        ] as never,
      },
    );
    const dependencies = {
      ...unusedDependencies(),
      selectedRunnerProgramInstallTrashOptionIds: () => [
        `card_${retainedProgramId}`,
      ],
    };

    expect(
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        dependencies,
      ),
    ).toEqual({
      choiceId: input.playerView.pendingChoice?.choiceId,
      selectedOptionIds: [`card_${retainedProgramId}`],
    });
  });

  it("materializes delegated hidden-search memory only for the exact parent need", () => {
    const rootId = "p1p4x83h7yolw2hjtvi0ud06dm";
    const executorId = "p5s1qdgqrafrs3n2kss1t9ct7m";
    const needId = "coverage:breaker_code_gate";
    const searchActionId = "rh.sneak_3.sneak_3.install_program";
    const targetCardId = "rent_i_con_3";
    const sacrificeCardId = "invisibility_1";
    const sourceCardId = "sneak_3";
    const sourceDefinitionId = 322;
    const input = inputWithChoice(
      {
        kind: "select_cards",
        source:
          `runner.program_install_memory:hidden_search:${targetCardId}:0:install_6:` +
          `p3_38.stack_or_trash_program_install%3A${sourceCardId}%3A${sourceDefinitionId}%3Aheap%3A6`,
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: `card_${sacrificeCardId}`,
            label: "Invisibility",
            value: sacrificeCardId,
          },
        ],
      },
      {
        side: "runner",
        rig: [
          {
            instanceId: sacrificeCardId,
            definitionId: 247,
            known: true,
            type: "program",
            memoryCost: 1,
          },
        ] as never,
      },
    );
    input.playerView.own.memoryUsed = 4;
    input.playerView.own.memoryLimit = 4;
    input.playerView.own.heapOrArchives = [
      {
        instanceId: targetCardId,
        definitionId: 35,
        known: true,
        type: "program",
        memoryCost: 1,
      },
    ] as never;
    const portfolio = {
      schemaVersion: "resident-plan-portfolio-v2",
      side: "runner",
      stateVersion: 6,
      rootForegroundInstanceId: rootId,
      executorInstanceId: executorId,
      instances: [
        {
          ...choicePlanFixture("runner.contest_remote", "remote:r2", 6),
          instanceId: rootId,
          moduleId: "runner.contest_remote",
          portfolioRole: "foreground",
          executionState: "idle",
          openNeedIds: [needId],
        },
        {
          ...choicePlanFixture(
            "runner.rig_and_coverage",
            "coverage:breaker_code_gate",
            6,
          ),
          instanceId: executorId,
          moduleId: "runner.rig_and_coverage",
          portfolioRole: "background",
          executionState: "executor",
          parentInstanceId: rootId,
          parentNeedId: needId,
          moduleState: {
            kind: "coverage",
            phase: "search_answer",
            selectedSearchActionId: searchActionId,
            selectedSearchStateVersion: 6,
            gap: {
              requesterPlanInstanceId: rootId,
              requesterNeedId: needId,
              directSearchChoiceBindings: [
                {
                  actionId: searchActionId,
                  sourceCardInstanceId: sourceCardId,
                  sourceDefinitionId,
                  targetCardInstanceId: targetCardId,
                  targetDefinitionId: 35,
                  installMemorySacrificeBinding: {
                    targetCardInstanceId: targetCardId,
                    targetMemoryCost: 1,
                    requiredMemoryToFree: 1,
                    selectedCards: [
                      { cardInstanceId: sacrificeCardId, memoryCost: 1 },
                    ],
                  },
                },
              ],
            },
          },
        },
      ],
      completionHistory: [],
      transitions: [],
    } as never;

    expect(
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
        portfolio,
      ),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: [`card_${sacrificeCardId}`],
    });

    (
      portfolio as {
        instances: Array<{
          moduleState?: { gap?: { requesterNeedId?: string } };
        }>;
      }
    ).instances[1]!.moduleState!.gap!.requesterNeedId = "coverage:wrong";
    expect(() =>
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
        portfolio,
      ),
    ).toThrowError("window_origin_missing");
  });

  it("routes checkpoint memory cleanup to the dedicated minimal selector", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_cards",
          source: "runner.checkpoint_memory_cleanup:1:318",
          minSelections: 1,
          maxSelections: 4,
          options: [
            { id: "program_a", label: "Program A", value: "program_a" },
            { id: "program_b", label: "Program B", value: "program_b" },
          ],
        },
        { side: "runner" },
      ),
      {
        ...unusedDependencies(),
        selectedRunnerMemoryCheckpointTrashOptionIds: () => ["program_b"],
      },
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["program_b"],
    });
  });

  it("routes a Shell Traders MU choice through the qualitative program replacement selector", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_cards",
          source:
            "v1912.delayed_install_memory:shell-1:prepared-program:paid:17",
          minSelections: 1,
          maxSelections: 2,
          options: [
            { id: "card_unique", label: "Unique breaker", value: "unique" },
            {
              id: "card_redundant",
              label: "Redundant program",
              value: "redundant",
            },
          ],
        },
        { side: "runner" },
      ),
      {
        ...unusedDependencies(),
        selectedRunnerProgramInstallTrashOptionIds: () => ["card_redundant"],
      },
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["card_redundant"],
    });
  });

  it("spends a useful Priority Wreck amount while keeping a small reserve", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_option",
          source: "successful_run.credit_loss_spend:85:85",
          minSelections: 1,
          maxSelections: 1,
          options: Array.from({ length: 8 }, (_, amount) => ({
            id: `pay_${amount}`,
            label: `${amount} Credits zahlen`,
            value: amount,
          })),
        },
        { side: "runner", credits: 7, opponentCredits: 7 },
      ),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["pay_4"],
    });
  });

  it("does not spend more on Priority Wreck than the Corp can lose", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_option",
          source: "successful_run.credit_loss_spend:129:129",
          minSelections: 1,
          maxSelections: 1,
          options: Array.from({ length: 18 }, (_, amount) => ({
            id: `pay_${amount}`,
            label: `${amount} Credits zahlen`,
            value: amount,
          })),
        },
        { side: "runner", credits: 17, opponentCredits: 12 },
      ),
      unusedDependencies(),
    );

    expect(decision?.selectedOptionIds).toEqual(["pay_12"]);
  });

  it("pays the current City Surveillance draw tax when the option is legal", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_option",
          source: "runner_draw.draw_tax:12:city_1:0",
          minSelections: 1,
          maxSelections: 1,
          options: [
            { id: "pay_credit", label: "1 Credit zahlen" },
            { id: "take_tag", label: "1 Tag nehmen" },
          ],
        },
        { side: "runner" },
      ),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["pay_credit"],
    });
  });

  it("takes the City Surveillance tag when no payment option is legal", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_option",
          source: "runner_draw.draw_tax:12:city_1:0",
          minSelections: 1,
          maxSelections: 1,
          options: [{ id: "take_tag", label: "1 Tag nehmen" }],
        },
        { side: "runner", credits: 0 },
      ),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["take_tag"],
    });
  });

  it("uses Satellite Monitors from its exact cost-free Corp start window", () => {
    const input = satelliteMonitorsChoiceInput();

    const decision = selectedChoicesForDecision(
      input,
      resolveChoiceActionForInput(input),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["use"],
    });
  });

  it("fails closed when the Satellite Monitors source is not the exact rezzed card", () => {
    const input = satelliteMonitorsChoiceInput();
    input.playerView.servers[0]!.root[0]!.definitionId =
      syntheticCardDefinitionId("wrong-satellite-monitors-card");

    expect(() =>
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "window_origin_missing",
      }),
    );
  });

  it("rejects a Corp rez-or-trash ICE payload without its defense executor binding", () => {
    expect(() =>
      resolveFixtureChoice(
        inputWithChoice(
          {
            kind: "select_option",
            source:
              "card_implementation.corp_choice_rez_or_trash_ice_decision:ice_2:7",
            minSelections: 1,
            maxSelections: 1,
            options: [
              { id: "rez_ice", label: "Rez ICE", value: "rez_ice" },
              { id: "trash_ice", label: "Trash ICE", value: "trash_ice" },
            ],
          },
          { side: "corp" },
        ),
        unusedDependencies(),
      ),
    ).toThrowError(expect.objectContaining({ code: "window_origin_missing" }));
  });

  it("requires a plan binding for the real Engine access-payment choice", () => {
    let state = createGameAfterSetup({
      seed: "ai-real-access-payment-choice",
    });
    state = applyRealAction(
      state,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    const excessHqCardId = state.corp.hq.pop();
    if (!excessHqCardId) throw new Error("Missing Corp HQ fixture card.");
    state.corp.rd.push(excessHqCardId);
    state.cardInstances[excessHqCardId] = {
      ...state.cardInstances[excessHqCardId]!,
      zone: { side: "corp", zone: "rd" },
    };
    state = applyRealAction(
      state,
      "corp",
      (action) => action.type === "end_turn",
    );
    const accessedCardId = state.corp.rd[0];
    if (!accessedCardId) throw new Error("Missing R&D access fixture card.");
    state.cardInstances[accessedCardId] = {
      ...state.cardInstances[accessedCardId]!,
      definitionId: 557,
    };
    state.corp.credits = 10;
    state = applyRealAction(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = applyRealAction(
      state,
      "runner",
      (action) => action.type === "access_card",
    );

    const playerView = getPlayerView(state, "corp");
    const legalActions = getLegalActions(state, "corp");
    const resolve = legalActions.find(
      (action) => action.type === "resolve_choice",
    );
    if (!resolve) throw new Error("Missing real Corp access choice action.");
    const input = buildAiDecisionInputDto({
      side: "corp",
      playerView,
      legalActions,
      eventTail: playerView.publicEvents,
      difficulty: "normal",
      seed: state.seed,
      decisionId: "real-access-payment-choice",
      actionNumber: state.stateVersion,
      profileId: "real-access-payment-choice",
    });

    expect(playerView.pendingChoice).toMatchObject({
      choiceId: `p3_35_access_payment_${state.stateVersion}`,
      side: "corp",
      kind: "select_option",
      stateVersion: state.stateVersion,
      visibility: "hidden_info_barrier",
      options: [
        {
          id: "pay",
          value: "pay",
          metadata: { creditCost: 4 },
        },
        { id: "decline", value: "decline" },
      ],
    });
    expect(playerView.pendingChoice?.source).toBe(
      `p3_35.access_payment:${accessedCardId}:0:rd:${state.stateVersion}`,
    );
    expect(playerView.publicEvents.at(-1)?.publicPayload).toMatchObject({
      actionType: "access_card",
      ambushPaymentChoiceOpened: true,
      ambushPaymentAmount: 4,
    });
    expect(input.playerView.pendingChoice?.options[0]?.metadata).toEqual({
      creditCost: 4,
      accessPaymentNoOpCertified: false,
    });
    expect(input.eventTail.at(-1)?.publicPayload).toMatchObject({
      actionType: "access_card",
      ambushPaymentChoiceOpened: true,
      ambushPaymentAmount: 4,
    });

    expect(() =>
      selectedChoicesForDecision(input, resolve, unusedDependencies()),
    ).toThrow(expect.objectContaining({ code: "window_origin_missing" }));
    // The Engine still permits the human player's explicit payment.
    const selectedChoices = {
      choiceId: playerView.pendingChoice!.choiceId,
      selectedOptionIds: ["pay"],
    };

    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: resolve.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices,
      idempotencyKey: `corp:${state.stateVersion}:${resolve.actionId}`,
    });
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.corp.credits).toBe(6);
    expect(result.state.runner.tags).toBe(1);
  });

  it("keeps an access-payment choice without an Engine cost quote fail-closed", () => {
    const input = inputWithChoice(
      {
        kind: "select_option",
        source: "p3_35.access_payment:trap-1:0:rd:12",
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: "pay", label: "Pay", value: "pay" },
          { id: "decline", label: "Decline", value: "decline" },
        ],
      },
      { side: "corp" },
    );
    input.playerView.stateVersion = 12;
    input.playerView.timingPoint = "access.resolve_card";
    input.playerView.run = {
      attackedServerId: "rd",
      phase: "access",
      accessedCard: {
        instanceId: "trap-1",
        known: true,
      },
      successful: true,
    };
    input.eventTail = [
      {
        eventId: 13,
        type: "action_applied",
        stateVersionBefore: 11,
        stateVersionAfter: 12,
        stateHashAfter: "sha256:test",
        publicPayload: {
          actionType: "access_card",
          ambushPaymentChoiceOpened: true,
          ambushPaymentAmount: 4,
        },
      },
    ];

    expect(() =>
      resolveFixtureChoice(input, unusedDependencies()),
    ).toThrowError(
      expect.objectContaining({
        code: "window_origin_missing",
      }),
    );
  });

  it("keeps an access-payment choice with an unsafe effect index fail-closed", () => {
    const input = inputWithChoice(
      {
        choiceId: "p3_35_access_payment_12",
        kind: "select_option",
        source: "p3_35.access_payment:trap-1:9007199254740992:rd:12",
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: "pay",
            label: "Pay",
            value: "pay",
          },
          { id: "decline", label: "Decline", value: "decline" },
        ],
      },
      { side: "corp" },
    );
    input.playerView.stateVersion = 12;
    input.playerView.timingPoint = "access.resolve_card";
    input.playerView.run = {
      attackedServerId: "rd",
      phase: "access",
      accessedCard: { instanceId: "actual-card", known: true },
      successful: true,
    };
    input.eventTail = [
      {
        eventId: 13,
        type: "action_applied",
        stateVersionBefore: 11,
        stateVersionAfter: 12,
        stateHashAfter: "sha256:test",
        publicPayload: {
          actionType: "access_card",
          ambushPaymentChoiceOpened: true,
          ambushPaymentAmount: 4,
        },
      },
    ];

    expect(() =>
      resolveFixtureChoice(input, unusedDependencies()),
    ).toThrowError(expect.objectContaining({ code: "window_origin_missing" }));
  });

  it("rezes an affordable City Surveillance before passing the draw window", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice({
        kind: "select_option",
        source: "runner_draw.draw_tax_rez:12",
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: "rez_city_1", label: "City Surveillance rezzen" },
          { id: "pass", label: "Passen" },
        ],
      }),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["rez_city_1"],
    });
  });

  it("uses a legal Runner tag-avoidance source instead of passing", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_option",
          source: "v120.event_modification.avoid",
          minSelections: 1,
          maxSelections: 1,
          options: [
            { id: "pass", label: "Tag nicht vermeiden" },
            {
              id: "card_implementation_avoid_tag_runner_resource_1_0",
              label: "Installierte Ressource: 1 Tag vermeiden",
            },
          ],
        },
        { side: "runner" },
      ),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["card_implementation_avoid_tag_runner_resource_1_0"],
    });
  });

  it("keeps pass when no legal Runner tag-avoidance source is selectable", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_option",
          source: "v120.event_modification.avoid",
          minSelections: 1,
          maxSelections: 1,
          options: [{ id: "pass", label: "Tag nicht vermeiden" }],
        },
        { side: "runner" },
      ),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["pass"],
    });
  });

  it("keeps pass in a damage window without a legal prevention source", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_option",
          source: "v120.event_modification.prevent",
          minSelections: 1,
          maxSelections: 1,
          options: [{ id: "pass", label: "Nicht verhindern" }],
        },
        { side: "runner" },
      ),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["pass"],
    });
  });

  it("fails closed when an intentional damage-window pass has no Engine pass option", () => {
    expect(() =>
      resolveFixtureChoice(
        inputWithChoice(
          {
            kind: "select_option",
            source: "v120.event_modification.prevent",
            minSelections: 1,
            maxSelections: 1,
            options: [
              {
                id: "unknown_prevention_source",
                label: "Unklassifizierte Schadensverhinderung",
              },
            ],
          },
          {
            side: "runner",
            gripOrHq: Array.from({ length: 4 }, (_, index) => ({
              instanceId: `grip-buffer-${index}`,
              known: true,
              type: "event",
            })),
          },
        ),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it("uses the first legal Runner damage-prevention source instead of passing", () => {
    const forceShield = {
      instanceId: "runner_force_shield_1",
      definitionId: 240,
      known: true,
      type: "program",
    } as AiDecisionInput["playerView"]["own"]["gripOrHq"][number];
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_option",
          source: "v120.event_modification.prevent",
          minSelections: 1,
          maxSelections: 1,
          options: [
            { id: "pass", label: "Nicht verhindern" },
            {
              id: "card_implementation_damage_prevent_runner_force_shield_1_0_1",
              label: "Force Shield: 1 Schaden verhindern",
              metadata: { optionKind: "prevent_damage", amount: 1 },
            },
          ],
        },
        {
          side: "runner",
          gripOrHq: [
            { ...forceShield, instanceId: "grip-buffer-1" },
            { ...forceShield, instanceId: "grip-buffer-2" },
            { ...forceShield, instanceId: "grip-buffer-3" },
          ],
          rig: [forceShield],
        },
      ),
      {
        ...unusedDependencies(),
        rolesForCardId: () => [],
      },
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: [
        "card_implementation_damage_prevent_runner_force_shield_1_0_1",
      ],
    });
  });

  it("does not treat legacy prevention roles as a structured prevention fact", () => {
    const oneShot = {
      instanceId: "runner_one_shot_1",
      definitionId: syntheticCardDefinitionId("runner_one_shot"),
      known: true,
      type: "program",
    } as AiDecisionInput["playerView"]["own"]["gripOrHq"][number];
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_option",
          source: "v120.event_modification.prevent",
          minSelections: 1,
          maxSelections: 1,
          options: [
            { id: "pass", label: "Nicht verhindern" },
            {
              id: "card_implementation_damage_prevent_runner_one_shot_1_0_1",
              label: "Einmalige Quelle: 1 Schaden verhindern",
            },
          ],
        },
        {
          side: "runner",
          gripOrHq: [
            { ...oneShot, instanceId: "grip-buffer-1" },
            { ...oneShot, instanceId: "grip-buffer-2" },
            { ...oneShot, instanceId: "grip-buffer-3" },
            { ...oneShot, instanceId: "grip-buffer-4" },
          ],
          rig: [oneShot],
        },
      ),
      {
        ...unusedDependencies(),
        rolesForCardId: () => ["damage_prevention", "rig_defense"],
      },
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["pass"],
    });
  });

  it("fails closed for an ambiguous mandatory choice without a resolver", () => {
    expect(() =>
      resolveFixtureChoice(
        inputWithChoice({
          kind: "select_option",
          minSelections: 2,
          maxSelections: 2,
        }),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it("completes only the Classic Deflector option bound by corp.defend_servers", () => {
    const sourceDefinitionId = syntheticCardDefinitionId("generic_deflector");
    const input = inputWithChoice({
      kind: "select_option",
      source: `card_implementation.classic_deflector:8:deflector_ice:0:${sourceDefinitionId}:generic_deflector.subroutine.1.deflect_run:any_data_fort:2:0`,
      minSelections: 1,
      maxSelections: 1,
      options: [
        { id: "decline", label: "Nicht zahlen", value: "decline" },
        { id: "server_hq", label: "HQ", value: "hq" },
        { id: "server_rd", label: "R&D", value: "rd" },
        { id: "server_archives", label: "Archives", value: "archives" },
      ],
    });
    input.playerView.pendingChoice!.visibility = "public";
    rememberClassicDeflectorDefenseChoice(input, sourceDefinitionId, {
      selectedOptionId: "server_archives",
      selectedServerId: "archives",
      disposition: "redirect",
    });

    expect(
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["server_archives"],
    });
  });

  it("materializes the exact positively quoted installed-card liquidation", () => {
    const sourceResourceInstanceId = "liquidation-source";
    const sourceResourceDefinitionId = syntheticCardDefinitionId(
      "generic-liquidation-resource",
    );
    const targetInstanceId = "installed-target";
    const input = inputWithChoice(
      {
        kind: "select_option",
        source: `runner.installed_resource_trash_for_credits:${sourceResourceInstanceId}:2:7`,
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: "pass", label: "No" },
          {
            id: `card_${targetInstanceId}`,
            label: "Target",
            value: targetInstanceId,
          },
        ],
      },
      {
        side: "runner",
        rig: [
          {
            instanceId: sourceResourceInstanceId,
            definitionId: sourceResourceDefinitionId,
            known: true,
            type: "resource",
          },
          {
            instanceId: targetInstanceId,
            definitionId: syntheticCardDefinitionId("generic-installed-target"),
            known: true,
            type: "hardware",
          },
        ],
      },
    );
    input.playerView.pendingChoice!.visibility = "public";
    rememberRunnerInstalledCardLiquidationChoice(input, {
      sourceResourceInstanceId,
      sourceResourceDefinitionId,
      selectedOptionId: `card_${targetInstanceId}`,
      selectedCardInstanceId: targetInstanceId,
      disposition: "liquidate_proven_expendable",
      quote: {
        gainCredits: 2,
        retainedCardValue: 1,
        netLiquidationValue: 1,
        expendability: "proven_redundant",
      },
    });

    expect(
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: [`card_${targetInstanceId}`],
    });
  });

  it.each([
    { highestSelectable: true, expected: "4" },
    { highestSelectable: false, expected: "3" },
  ])(
    "ranks selectable random-dice splits when the highest is selectable=$highestSelectable",
    ({ highestSelectable, expected }) => {
      const input = inputWithChoice(
        {
          kind: "select_option",
          source:
            "card_implementation.random_dice_split:generic-source:3:0:1:0:7",
          minSelections: 1,
          maxSelections: 1,
          options: [0, 1, 2, 3].map((gainedCredits) => ({
            id: String(gainedCredits + 1),
            label: `${gainedCredits} credits`,
            value: gainedCredits,
            ...(gainedCredits === 3 ? { selectable: highestSelectable } : {}),
          })),
        },
        { side: "runner" },
      );
      input.playerView.pendingChoice!.visibility = "public";

      expect(
        selectedChoicesForDecision(
          input,
          resolveChoiceActionForInput(input),
          unusedDependencies(),
        ),
      ).toEqual({
        choiceId: "choice_multi",
        selectedOptionIds: [expected],
      });
    },
  );

  it("assigns each Security Purge ICE to one visible server", () => {
    const input = inputWithChoice(
      {
        kind: "select_option",
        source:
          "card_implementation.agenda_purge_install_targets:security_purge:ice_a,operation_a,ice_b:7",
        minSelections: 2,
        maxSelections: 2,
        options: [
          {
            id: "agenda_purge_revealed_ice_a",
            label: "ICE A",
            value: "ice_a",
            selectable: false,
          },
          {
            id: "agenda_purge_revealed_operation_a",
            label: "Operation A",
            value: "operation_a",
            selectable: false,
          },
          {
            id: "agenda_purge_revealed_ice_b",
            label: "ICE B",
            value: "ice_b",
            selectable: false,
          },
          ...["hq", "rd", "archives", "new_remote"].flatMap((serverId) => [
            {
              id: `agenda_purge_ice_a_${serverId}_alternate_subtype:base`,
              label: `ICE A: ${serverId} as wall`,
              value: `ice_a|${serverId}|alternate_subtype:base`,
            },
            {
              id: `agenda_purge_ice_a_${serverId}_alternate_subtype:alternate`,
              label: `ICE A: ${serverId} as code gate`,
              value: `ice_a|${serverId}|alternate_subtype:alternate`,
            },
            {
              id: `agenda_purge_ice_b_${serverId}_fixed`,
              label: `ICE B: ${serverId}`,
              value: `ice_b|${serverId}|fixed`,
            },
          ]),
        ],
      },
      {
        scoreArea: [visibleCard("security_purge", "agenda")],
        servers: [
          { id: "hq", label: "HQ", ice: [], root: [] },
          { id: "rd", label: "R&D", ice: [], root: [] },
          { id: "archives", label: "Archive", ice: [], root: [] },
        ],
      },
    );
    rememberAgendaPurgeDefenseChoice(input, [
      {
        cardId: "ice_a",
        serverId: "hq",
        optionId: "agenda_purge_ice_a_hq_alternate_subtype:base",
      },
      {
        cardId: "ice_b",
        serverId: "rd",
        optionId: "agenda_purge_ice_b_rd_fixed",
      },
    ]);

    expect(
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: [
        "agenda_purge_ice_a_hq_alternate_subtype:base",
        "agenda_purge_ice_b_rd_fixed",
      ],
    });
  });

  it("keeps a malformed Security Purge target matrix fail-closed", () => {
    const input = inputWithChoice(
      {
        kind: "select_option",
        source:
          "card_implementation.agenda_purge_install_targets:security_purge:ice_a,ice_b:7",
        minSelections: 2,
        maxSelections: 2,
        options: [
          {
            id: "agenda_purge_revealed_ice_a",
            label: "ICE A",
            value: "ice_a",
            selectable: false,
          },
          {
            id: "agenda_purge_revealed_ice_b",
            label: "ICE B",
            value: "ice_b",
            selectable: false,
          },
          {
            id: "agenda_purge_ice_a_hq_fixed",
            label: "ICE A: HQ",
            value: "ice_a|hq|fixed",
          },
          {
            id: "agenda_purge_ice_a_new_remote_fixed",
            label: "ICE A: neues Remote",
            value: "ice_a|new_remote|fixed",
          },
        ],
      },
      {
        scoreArea: [visibleCard("security_purge", "agenda")],
        servers: [{ id: "hq", label: "HQ", ice: [], root: [] }],
      },
    );

    expect(() =>
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it("fails closed for an optional unknown choice instead of picking first", () => {
    expect(() =>
      resolveFixtureChoice(
        inputWithChoice({
          kind: "select_option",
          minSelections: 0,
          maxSelections: 1,
          options: [{ id: "only_option", label: "Only option" }],
        }),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it("resolves an unknown mandatory choice when exactly one option is selectable", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice({
        kind: "select_option",
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: "forced", label: "Forced" },
          { id: "unavailable", label: "Unavailable", selectable: false },
        ],
      }),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["forced"],
    });
  });

  it("resolves a mandatory choice only when every selectable option is forced", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice({
        kind: "select_option",
        minSelections: 2,
        maxSelections: 3,
        options: [
          { id: "ice_a_hq", label: "ICE A HQ", value: "ice_a|hq" },
          { id: "ice_b_hq", label: "ICE B HQ", value: "ice_b|hq" },
        ],
      }),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["ice_a_hq", "ice_b_hq"],
    });
  });

  it("rejects an invalid selection returned by a registered resolver", () => {
    expect(() =>
      resolveFixtureChoice(
        inputWithChoice(
          {
            kind: "select_cards",
            source: "runner.checkpoint_memory_cleanup:1:318",
            minSelections: 1,
            maxSelections: 1,
            options: [
              { id: "program_a", label: "Program A", value: "program_a" },
            ],
          },
          { side: "runner" },
        ),
        {
          ...unusedDependencies(),
          selectedRunnerMemoryCheckpointTrashOptionIds: () => [
            "not_selectable",
          ],
        },
      ),
    ).toThrowError("window_origin_missing");
  });

  it("selects Corporate Negotiating Center HQ agenda options when revealing agendas", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice({
        kind: "select_cards",
        source: "v1917.corp_hq_agenda_reveal:cnc_source:8",
        minSelections: 0,
        maxSelections: 2,
        options: [
          { id: "card_hq_agenda_1", label: "HQ-Agenda", value: "hq_agenda_1" },
          { id: "card_hq_agenda_2", label: "HQ-Agenda", value: "hq_agenda_2" },
        ],
      }),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["card_hq_agenda_1", "card_hq_agenda_2"],
    });
  });

  it("continues an exact scored-agenda HQ cleanup through its resident score parent", () => {
    const input = inputWithChoice(
      {
        kind: "select_cards",
        source: "scored_agenda.hq_agenda_shuffle_credits:downsizing_source:2:7",
        continuation: {
          family: "corp_scored_agenda_hq_shuffle",
          originActionId: "corp.score-conversion",
          agendaInstanceId: "downsizing_source",
          creditPerAgendaPoint: 2,
          createdAtStateVersion: 7,
        },
        minSelections: 0,
        maxSelections: 2,
        options: [
          {
            id: "card_hq_agenda_1",
            label: "HQ-Agenda",
            value: "hq_agenda_1",
          },
          {
            id: "card_hq_agenda_2",
            label: "HQ-Agenda",
            value: "hq_agenda_2",
          },
        ],
      },
      {
        gripOrHq: [
          visibleCard("hq_agenda_1", "agenda"),
          visibleCard("hq_agenda_2", "agenda"),
        ],
        scoreArea: [
          {
            ...visibleCard("downsizing_source", "agenda"),
            definitionId: 406,
          },
        ],
      },
    );
    rememberResidentScoreChoiceContinuation(
      input,
      "downsizing_source",
      "corp_scored_agenda_on_score",
      undefined,
      undefined,
      undefined,
      downsizingChoiceBinding(["hq_agenda_1"]),
    );

    expect(
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["card_hq_agenda_1"],
    });
  });

  it("reveals every Engine-quoted subtype target through the resident score parent", () => {
    const sourceAgendaId = "encryption-breakthrough";
    const input = inputWithChoice(
      {
        choiceId: "scored_agenda_subtype_reveal_code_gate_7",
        kind: "select_cards",
        source: `scored_agenda.subtype_reveal:${sourceAgendaId}:code_gate:1:7`,
        minSelections: 0,
        maxSelections: 2,
        options: [
          {
            id: "card_code-gate-1",
            label: "Code Gate 1",
            value: "code-gate-1",
          },
          {
            id: "card_code-gate-2",
            label: "Code Gate 2",
            value: "code-gate-2",
          },
        ],
      },
      {
        scoreArea: [visibleCard(sourceAgendaId, "agenda")],
        servers: [
          {
            id: "r1",
            label: "Remote 1",
            ice: [
              { ...visibleCard("code-gate-1", "ice"), rezzed: false },
              { ...visibleCard("code-gate-2", "ice"), rezzed: false },
            ],
            root: [],
          },
        ] as never,
      },
    );
    rememberResidentScoreChoiceContinuation(
      input,
      sourceAgendaId,
      "corp_scored_agenda_on_score",
    );

    expect(
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toEqual({
      choiceId: "scored_agenda_subtype_reveal_code_gate_7",
      selectedOptionIds: ["card_code-gate-1", "card_code-gate-2"],
    });
  });

  it("completes a scored-agenda free-rez payload only for the exact ICE variant prebound by the resident score plan", () => {
    const sourceAgendaId = "priority-requisition";
    const targetCardId = "credit-blocks";
    const targetDefinitionId = 75;
    const sourceProfile = corpScoredAgendaFreeRezProfile(424)!;
    const input = inputWithChoice(
      {
        choiceId: "v162_scored_agenda_free_rez_7",
        kind: "select_option",
        source: `card_implementation.scored_agenda_free_rez:${sourceAgendaId}:7`,
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: "rez_credit-blocks_alternate_subtype:base",
            label: "Credit Blocks as sentry",
            value: `${targetCardId}|alternate_subtype:base`,
          },
          {
            id: "rez_credit-blocks_alternate_subtype:alternate",
            label: "Credit Blocks as wall",
            value: `${targetCardId}|alternate_subtype:alternate`,
          },
          {
            id: "rez_cheaper_fixed",
            label: "Cheaper ICE",
            value: "cheaper-ice|fixed",
          },
          { id: "skip", label: "Skip" },
        ],
      },
      {
        scoreArea: [
          {
            ...visibleCard(sourceAgendaId, "agenda"),
            definitionId: 424,
          },
        ],
        servers: [
          {
            id: "hq",
            label: "HQ",
            ice: [
              {
                ...visibleCard(targetCardId, "ice"),
                definitionId: targetDefinitionId,
                rezzed: false,
                rezCost: 6,
              },
              {
                ...visibleCard("cheaper-ice", "ice"),
                definitionId: 491,
                rezzed: false,
                rezCost: 5,
              },
            ],
            root: [],
          },
        ] as never,
      },
    );
    rememberResidentScoreChoiceContinuation(
      input,
      sourceAgendaId,
      "corp_scored_agenda_on_score",
      undefined,
      {
        sourceCapabilityId: sourceProfile.sourceCapabilityId,
        targetPurpose: sourceProfile.targetPurpose,
        targetCardId,
        targetDefinitionId,
        selectedVariantId: "alternate_subtype:base",
        selectedOptionId: "rez_credit-blocks_alternate_subtype:base",
      },
    );

    expect(
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toEqual({
      choiceId: "v162_scored_agenda_free_rez_7",
      selectedOptionIds: ["rez_credit-blocks_alternate_subtype:base"],
    });
  });

  it("completes a scored-agenda ICE-mark payload only for the exact Defense target prebound by the resident score plan", () => {
    const sourceAgendaId = "ice-transmutation";
    const sourceDefinitionId = 416;
    const targetCardId = "hq-data-wall";
    const targetDefinitionId = 450;
    const sourceProfile = corpScoredAgendaIceMarkProfile(sourceDefinitionId)!;
    const input = inputWithChoice(
      {
        choiceId:
          "choice_card_implementation_select_rezzed_ice_mark_modifier_7",
        kind: "select_cards",
        source: `card_implementation_primitive.select_rezzed_ice_mark_modifier:${sourceAgendaId}:7`,
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: `card_${targetCardId}`,
            label: "Data Wall 2.0",
            value: targetCardId,
          },
          {
            id: "card_empty-remote-wall",
            label: "Wall of Static",
            value: "empty-remote-wall",
          },
        ],
      },
      {
        scoreArea: [
          {
            ...visibleCard(sourceAgendaId, "agenda"),
            definitionId: sourceDefinitionId,
          },
        ],
        servers: [
          {
            id: "hq",
            label: "HQ",
            ice: [
              {
                ...visibleCard(targetCardId, "ice"),
                definitionId: targetDefinitionId,
                rezzed: true,
              },
            ],
            root: [],
          },
          {
            id: "r1",
            label: "Remote 1",
            ice: [
              {
                ...visibleCard("empty-remote-wall", "ice"),
                definitionId: 491,
                rezzed: true,
              },
            ],
            root: [],
          },
        ] as never,
      },
    );
    input.playerView.pendingChoice!.visibility = "public";
    input.playerView.pendingChoice!.sourceCardInstanceId = sourceAgendaId;
    input.playerView.pendingChoice!.sourceCardDefinitionId = sourceDefinitionId;
    rememberResidentScoreChoiceContinuation(
      input,
      sourceAgendaId,
      "corp_scored_agenda_on_score",
      undefined,
      undefined,
      {
        sourceCapabilityId: sourceProfile.sourceCapabilityId,
        targetPurpose: sourceProfile.targetPurpose,
        targetCardId,
        targetDefinitionId,
      },
    );

    expect(
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toEqual({
      choiceId: "choice_card_implementation_select_rezzed_ice_mark_modifier_7",
      selectedOptionIds: [`card_${targetCardId}`],
    });

    input.playerView.pendingChoice!.sourceCardInstanceId = "wrong-agenda";
    expect(() =>
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it("keeps a scored-agenda HQ cleanup without its exact score parent fail-closed", () => {
    const input = inputWithChoice(
      {
        kind: "select_cards",
        source: "scored_agenda.hq_agenda_shuffle_credits:downsizing_source:2:7",
        minSelections: 0,
        maxSelections: 1,
        options: [
          {
            id: "card_hq_agenda_1",
            label: "HQ-Agenda",
            value: "hq_agenda_1",
          },
        ],
      },
      {
        gripOrHq: [visibleCard("hq_agenda_1", "agenda")],
        scoreArea: [visibleCard("downsizing_source", "agenda")],
      },
    );

    expect(() =>
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it.each([
    ["executes the Hand owner's bound draw", 8, "draw"],
    ["executes the Hand owner's bound skip", 1, "skip"],
    ["skips when R&D is already empty", 0, "skip"],
  ] as const)("%s", (_label, rdCount, expectedOptionId) => {
    const input = inputWithChoice(
      {
        kind: "select_option",
        source: "scored_agenda.start_draw_choice:employee:7",
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: "draw", label: "Zusätzliche Karte ziehen", value: "draw" },
          { id: "skip", label: "Überspringen", value: "skip" },
        ],
      },
      {
        scoreArea: [
          {
            ...visibleCard("employee", "agenda"),
            definitionId: 411,
          },
        ],
      },
    );
    input.playerView.timingPoint = "corp_draw.mandatory_draw";
    input.playerView.pendingChoice!.visibility = "public";
    input.playerView.own.stackOrRdCount = rdCount;
    const action = resolveChoiceActionForInput(input);
    const instanceId = "p8ljpo2dae6w0g0kk0949fplay";
    rememberResidentPlanPortfolio(input, {
      schemaVersion: "resident-plan-portfolio-v2",
      side: "corp",
      stateVersion: input.playerView.stateVersion,
      rootForegroundInstanceId: instanceId,
      executorInstanceId: instanceId,
      instances: [
        {
          ...choicePlanFixture(
            "corp.hand_and_agenda_management",
            "test:hand-start-draw",
            input.playerView.stateVersion,
          ),
          instanceId,
          moduleId: "corp.hand_and_agenda_management",
          executionState: "executor",
          moduleState: {
            kind: "hand",
            signal: {
              phase: "optional_start_draw_window",
              optionalStartDrawChoiceBinding: {
                actionId: action.actionId,
                choiceId: "choice_multi",
                observedAtStateVersion: input.playerView.stateVersion,
                selectedOptionId: expectedOptionId,
              },
            },
          },
        },
      ],
      completionHistory: [],
      transitions: [],
    } as never);

    expect(
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: [expectedOptionId],
    });
    resetResidentPlanPortfolioMemory();
    expect(() =>
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toThrowError("window_origin_missing");
  });

  it("keeps an unbound scored-agenda start draw fail-closed", () => {
    const input = inputWithChoice({
      kind: "select_option",
      source: "scored_agenda.start_draw_choice:missing-employee:7",
      minSelections: 1,
      maxSelections: 1,
      options: [
        { id: "draw", label: "Zusätzliche Karte ziehen", value: "draw" },
        { id: "skip", label: "Überspringen", value: "skip" },
      ],
    });
    input.playerView.timingPoint = "corp_draw.mandatory_draw";
    input.playerView.pendingChoice!.visibility = "public";
    input.playerView.own.stackOrRdCount = 8;

    expect(() =>
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it("keeps a stale scored-agenda start draw fail-closed", () => {
    const input = inputWithChoice(
      {
        kind: "select_option",
        source: "scored_agenda.start_draw_choice:employee:7",
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: "draw", label: "Zusätzliche Karte ziehen", value: "draw" },
          { id: "skip", label: "Überspringen", value: "skip" },
        ],
      },
      { scoreArea: [visibleCard("employee", "agenda")] },
    );
    input.playerView.timingPoint = "corp_draw.mandatory_draw";
    input.playerView.pendingChoice!.visibility = "public";
    input.playerView.pendingChoice!.stateVersion = 6;
    input.playerView.own.stackOrRdCount = 8;

    expect(() =>
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it.each([
    [
      "different scored agenda",
      (input: AiDecisionInput) => {
        input.playerView.pendingChoice!.continuation = {
          family: "corp_scored_agenda_hq_shuffle",
          originActionId: "corp.score-conversion",
          agendaInstanceId: "different_source",
          creditPerAgendaPoint: 2,
          createdAtStateVersion: 7,
        };
      },
    ],
    [
      "stale source state",
      (input: AiDecisionInput) => {
        input.playerView.pendingChoice!.continuation = {
          family: "corp_scored_agenda_hq_shuffle",
          originActionId: "corp.score-conversion",
          agendaInstanceId: "downsizing_source",
          creditPerAgendaPoint: 2,
          createdAtStateVersion: 6,
        };
      },
    ],
    [
      "different origin action",
      (input: AiDecisionInput) => {
        input.playerView.pendingChoice!.continuation = {
          family: "corp_scored_agenda_hq_shuffle",
          originActionId: "other-score-action",
          agendaInstanceId: "downsizing_source",
          creditPerAgendaPoint: 2,
          createdAtStateVersion: 7,
        };
      },
    ],
    [
      "public visibility",
      (input: AiDecisionInput) => {
        input.playerView.pendingChoice!.visibility = "public";
      },
    ],
    [
      "incomplete HQ-agenda option set",
      (input: AiDecisionInput) => {
        input.playerView.own.gripOrHq.push(
          visibleCard("hq_agenda_2", "agenda"),
        );
      },
    ],
  ])("rejects a scored-agenda HQ cleanup with %s", (_label, mutate) => {
    const input = scoredAgendaCleanupInput();
    mutate(input);
    rememberResidentScoreChoiceContinuation(
      input,
      "downsizing_source",
      "corp_scored_agenda_on_score",
      undefined,
      undefined,
      undefined,
      downsizingChoiceBinding(["hq_agenda_1"]),
    );

    expect(() =>
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it("rejects a scored-agenda HQ cleanup with a mismatched LegalAction choice contract", () => {
    const input = scoredAgendaCleanupInput();
    rememberResidentScoreChoiceContinuation(
      input,
      "downsizing_source",
      "corp_scored_agenda_on_score",
      undefined,
      undefined,
      undefined,
      downsizingChoiceBinding(["hq_agenda_1"]),
    );
    const action = resolveChoiceActionForInput(input);
    action.choiceRequirements![0]!.optionIds = ["different_option"];

    expect(() =>
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toThrowError("window_origin_missing");
  });

  it("builds a valid Data Fort Reclamation selection instead of taking every HQ option", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_cards",
          source:
            "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez:data_fort_agenda:12",
          minSelections: 0,
          maxSelections: 4,
          options: [
            { id: "card_agenda_1", label: "Agenda", value: "agenda_1" },
            { id: "card_asset_1", label: "Asset", value: "asset_1" },
            { id: "card_ice_1", label: "ICE", value: "ice_1" },
            { id: "card_asset_2", label: "Second Asset", value: "asset_2" },
            { id: "card_upgrade_1", label: "Upgrade", value: "upgrade_1" },
          ],
        },
        {
          gripOrHq: [
            visibleCard("agenda_1", "agenda"),
            visibleCard("asset_1", "asset"),
            visibleCard("ice_1", "ice"),
            visibleCard("asset_2", "asset"),
            visibleCard("upgrade_1", "upgrade"),
          ],
        },
      ),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["card_ice_1", "card_asset_1", "card_upgrade_1"],
    });
  });

  it("does not install agendas through a Data Fort Reclamation fallback choice", () => {
    const decision = resolveFixtureChoice(
      inputWithChoice(
        {
          kind: "select_cards",
          source:
            "card_implementation.hq_to_new_remote_install_rez:data_fort_agenda:12",
          minSelections: 0,
          maxSelections: 2,
          options: [
            { id: "card_agenda_1", label: "Agenda", value: "agenda_1" },
            { id: "card_agenda_2", label: "Agenda", value: "agenda_2" },
          ],
        },
        {
          gripOrHq: [
            visibleCard("agenda_1", "agenda"),
            visibleCard("agenda_2", "agenda"),
          ],
        },
      ),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: [],
    });
  });

  it("selects an affordable Data Fort Reclamation rez only from its exact Engine quote", () => {
    const decision = resolveFixtureChoice(
      optionalRezInput(optionalRezQuote()),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["rez_option"],
    });
  });

  it.each([
    ["incomplete", incompleteOptionalRezQuote()],
    [
      "unaffordable",
      {
        ...optionalRezQuote(),
        baseCredits: 11,
        finalCredits: 11,
        regularCreditsRequired: 6,
        creditPayable: false,
        affordable: false,
      } as CorpOptionalRezChoiceQuote,
    ],
    [
      "rez that would strand the mandatory continuation",
      {
        ...optionalRezQuote(),
        mandatoryContinuationComplete: true,
        rezAndMandatoryContinuationExecutable: false,
      } as CorpOptionalRezChoiceQuote,
    ],
  ])("declines an %s Engine-quoted optional rez", (_label, quote) => {
    const decision = resolveFixtureChoice(
      optionalRezInput(quote),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: [],
    });
  });

  it.each([
    ["missing quote", undefined],
    [
      "different choice",
      { ...optionalRezQuote(), choiceId: "different-choice" },
    ],
    [
      "different option",
      { ...optionalRezQuote(), optionId: "different-option" },
    ],
    ["stale state", { ...optionalRezQuote(), stateVersion: 6 }],
    [
      "malformed payment",
      { ...optionalRezQuote(), regularCreditsRequired: 99 },
    ],
    [
      "unknown score parent",
      { ...optionalRezQuote(), sourceAgendaId: "different-agenda" },
    ],
    [
      "new_remote target",
      { ...optionalRezQuote(), targetServerId: "new_remote" },
    ],
    ["central target", { ...optionalRezQuote(), targetServerId: "hq" }],
    [
      "duplicate modifier ids",
      {
        ...optionalRezQuote(),
        reductionSourceDefinitionIds: [
          syntheticCardDefinitionId("modifier-a"),
          syntheticCardDefinitionId("modifier-a"),
        ],
      },
    ],
    [
      "non-canonical modifier ids",
      {
        ...optionalRezQuote(),
        reductionSourceDefinitionIds: [
          ...optionalRezQuote().reductionSourceDefinitionIds!,
        ].reverse(),
      },
    ],
  ])("fails closed for an optional rez with %s", (_label, quote) => {
    expect(() =>
      resolveFixtureChoice(
        optionalRezInput(quote as CorpOptionalRezChoiceQuote | undefined),
        unusedDependencies(),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "window_origin_missing",
      }),
    );
  });

  it.each([
    ["option value", { optionValue: "different-card" }],
    ["visible card id", { optionCardId: "different-card" }],
    [
      "visible definition",
      { optionDefinitionId: syntheticCardDefinitionId("different-definition") },
    ],
  ])(
    "fails closed for an optional rez with mismatched %s",
    (_label, options) => {
      expect(() =>
        resolveFixtureChoice(
          optionalRezInput(optionalRezQuote(), options),
          unusedDependencies(),
        ),
      ).toThrowError(
        expect.objectContaining({
          code: "window_origin_missing",
        }),
      );
    },
  );

  it.each([
    [
      "missing target server",
      (input: AiDecisionInput) => {
        input.playerView.servers = [];
      },
    ],
    [
      "card in the wrong server zone",
      (input: AiDecisionInput) => {
        const server = input.playerView.servers[0]!;
        server.root = server.ice;
        server.ice = [];
      },
    ],
  ])("fails closed when the optional-rez quote has %s", (_label, mutate) => {
    const input = optionalRezInput(optionalRezQuote());
    mutate(input);
    expect(() =>
      resolveFixtureChoice(input, unusedDependencies()),
    ).toThrowError(
      expect.objectContaining({
        code: "window_origin_missing",
      }),
    );
  });

  it("validates every selectable optional-rez option before selecting one", () => {
    const input = optionalRezInput(optionalRezQuote());
    input.playerView.pendingChoice!.options.push({
      id: "unquoted-second-option",
      label: "Unquoted option",
      value: "unquoted-card",
      card: {
        instanceId: "unquoted-card",
        definitionId: syntheticCardDefinitionId("unquoted-definition"),
        known: true,
        type: "ice",
        rezzed: false,
      },
    });
    expect(() =>
      resolveFixtureChoice(input, unusedDependencies()),
    ).toThrowError(
      expect.objectContaining({
        code: "window_origin_missing",
      }),
    );
  });

  it("routes advancement move choices through the Corp score chooser", () => {
    const agenda = {
      ...visibleCard("agenda_1", "agenda"),
      definitionId: 588,
      advancementRequirement: 3,
      advancementCounters: 1,
    };
    const vapor = {
      ...visibleCard("vapor_1", "asset"),
      definitionId: 559,
      advancementCounters: 2,
    };
    const input = inputWithChoice(
      {
        kind: "select_option",
        source:
          "p3_34.move_advancement:onr_v1_347_vapor-ops:vapor_1:source_card:all:8",
        continuation: {
          family: "corp_advancement_counter",
          originActionId: "corp.score-conversion",
          createdAtStateVersion: 7,
        },
        minSelections: 1,
        maxSelections: 1,
        options: [
          {
            id: "move_from_wrong_source",
            label: "2 von der falschen Quelle auf Agenda",
            value: "decoy_1|agenda_1|2",
          },
          {
            id: "move_to_vapor_decoy",
            label: "1 auf Decoy",
            value: "vapor_1|decoy_1|1",
          },
          {
            id: "move_to_score",
            label: "2 auf Agenda",
            value: "vapor_1|agenda_1|2",
          },
        ],
      },
      {
        servers: [
          {
            id: "r1",
            label: "Remote 1",
            ice: [],
            root: [
              agenda,
              vapor,
              { ...visibleCard("decoy_1", "asset"), advancementCounters: 0 },
            ],
          },
        ],
      },
    );
    rememberResidentScoreChoiceContinuation(
      input,
      agenda.instanceId,
      "corp_advancement_counter",
      { sourceCardId: vapor.instanceId, amount: 2 },
    );
    const decision = selectedChoicesForDecision(
      input,
      resolveChoiceActionForInput(input),
      unusedDependencies(),
    );

    expect(decision).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["move_to_score"],
    });
  });

  it("fails a Corp advancement choice without an exact resident score continuation", () => {
    expect(() =>
      resolveFixtureChoice(
        inputWithChoice({
          kind: "select_option",
          source:
            "p3_34.move_advancement:onr_v1_347_vapor-ops:vapor_1:source_card:all:8",
          minSelections: 1,
          maxSelections: 1,
          options: [
            {
              id: "move_to_score",
              label: "2 auf Agenda",
              value: "vapor_1|agenda_1|2",
            },
          ],
        }),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it("rejects a resident score continuation bound to a different agenda", () => {
    const input = inputWithChoice({
      kind: "select_option",
      source:
        "p3_34.move_advancement:onr_v1_347_vapor-ops:vapor_1:source_card:all:8",
      continuation: {
        family: "corp_advancement_counter",
        originActionId: "corp.score-conversion",
        createdAtStateVersion: 7,
      },
      minSelections: 1,
      maxSelections: 1,
      options: [
        {
          id: "move_to_score",
          label: "2 auf Agenda",
          value: "vapor_1|agenda_1|2",
        },
      ],
    });
    rememberResidentScoreChoiceContinuation(input, "different_agenda");

    expect(() =>
      resolveFixtureChoice(input, unusedDependencies()),
    ).toThrowError("window_origin_missing");
  });

  it("selects the exact multi-target Corp advancement placement", () => {
    const input = advancementPlacementInput([
      { id: "malformed", label: "Invalid", value: "agenda_1:1:extra|bank_1:1" },
      { id: "agenda_only", label: "Agenda", value: "agenda_1:1" },
      { id: "both", label: "Both", value: "bank_1:1|agenda_1:1" },
    ]);
    const action = resolveChoiceActionForInput(input);
    input.legalActions = [action];
    expect(
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toEqual({ choiceId: "choice_multi", selectedOptionIds: ["both"] });

    expect(() =>
      selectedChoicesForDecision(
        input,
        { ...action, expiresAtStateVersion: input.playerView.stateVersion - 1 },
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
    expect(() =>
      selectedChoicesForDecision(
        input,
        {
          ...action,
          choiceRequirements: [
            { ...action.choiceRequirements![0]!, optionIds: ["agenda_only"] },
          ],
        },
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });

  it.each([
    "agenda_1:1:extra|bank_1:1",
    "agenda_1:01|bank_1:1",
    "agenda_1:1|bank_1:1|",
    "agenda_1:1|agenda_1:1",
  ])("rejects a mismatched Corp advancement placement %s", (value) => {
    const input = advancementPlacementInput([
      { id: "wrong", label: "Wrong", value },
    ]);
    const action = resolveChoiceActionForInput(input);
    input.legalActions = [action];
    expect(() =>
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toThrowError("window_origin_missing");
  });

  it("rejects two equally bound Corp advancement options", () => {
    const input = advancementPlacementInput([
      { id: "first", label: "First", value: "agenda_1:1|bank_1:1" },
      { id: "second", label: "Second", value: "bank_1:1|agenda_1:1" },
    ]);
    const action = resolveChoiceActionForInput(input);
    input.legalActions = [action];
    expect(() =>
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toThrowError("window_origin_missing");
  });

  it("completes a Corp discard only from the exact executor hand-plan binding", () => {
    const input = corpDiscardChoiceInput();
    const action = resolveChoiceActionForInput(input);
    rememberResidentCorpDiscardBinding(input, action.actionId, ["discard_low"]);

    expect(
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["discard_low"],
    });
  });

  it("fails closed when a Corp discard has no executor hand-plan binding", () => {
    const input = corpDiscardChoiceInput();
    const action = resolveChoiceActionForInput(input);

    expect(() =>
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toThrowError("window_origin_missing");
  });

  it("completes a Strategic Planning Group choice only from the exact executor hand-plan binding", () => {
    const input = corpStrategicPlanningGroupChoiceInput();
    const action = resolveChoiceActionForInput(input);
    rememberResidentCorpDrawFilterBinding(input, action.actionId, [
      "bottom_low",
    ]);

    expect(
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["bottom_low"],
    });
  });

  it("fails closed when a Strategic Planning Group choice is bound to a different LegalAction", () => {
    const input = corpStrategicPlanningGroupChoiceInput();
    const action = resolveChoiceActionForInput(input);
    rememberResidentCorpDrawFilterBinding(input, "different-action", [
      "bottom_low",
    ]);

    expect(() =>
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toThrowError("window_origin_missing");
  });

  it("uses the Engine-quoted Corp Trace allocation with the most specialized credits", () => {
    const input = corpTracePaymentInput(2);
    const action = input.legalActions.find(
      (candidate) => candidate.type === "resolve_choice",
    )!;

    expect(
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["trace_pool", "trace_counters"],
      selectedOptionAmounts: [2, 1],
    });
  });

  it("uses the largest legal Runner Link-credit allocation before normal credits", () => {
    const input = inputWithChoice(
      {
        kind: "select_option",
        source: "trace_runner_bid_payment:1:link_pool",
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: "link_0", label: "0 Link-Credits", value: 0 },
          { id: "link_1", label: "1 Link-Credit", value: 1 },
          { id: "link_2", label: "2 Link-Credits", value: 2 },
        ],
      },
      { side: "runner" },
    );

    expect(
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["link_2"],
    });
  });

  it("fails closed on a malformed Corp Trace payment allocation", () => {
    const input = corpTracePaymentInput(3);
    const action = input.legalActions.find(
      (candidate) => candidate.type === "resolve_choice",
    )!;

    expect(() =>
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toThrowError("window_origin_missing");
  });

  it("completes Corporate Shuffle only from the exact executor hand-plan binding", () => {
    const input = corpCorporateShuffleChoiceInput();
    const action = resolveChoiceActionForInput(input);
    rememberResidentCorpHqShuffleBinding(input, action.actionId, [
      "shuffle_low",
    ]);

    expect(
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["shuffle_low"],
    });
  });

  it("fails closed when Corporate Shuffle is bound to a different LegalAction", () => {
    const input = corpCorporateShuffleChoiceInput();
    const action = resolveChoiceActionForInput(input);
    rememberResidentCorpHqShuffleBinding(input, "different-action", [
      "shuffle_low",
    ]);

    expect(() =>
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toThrowError("window_origin_missing");
  });

  it("completes Runner discard only from the exact executor defense-plan binding", () => {
    const input = inputWithChoice(
      {
        kind: "select_cards",
        source: "discard_phase",
        minSelections: 1,
        maxSelections: 1,
        options: [
          { id: "discard_low", label: "Low", value: "runner_low" },
          { id: "retain_high", label: "High", value: "runner_high" },
        ],
      },
      {
        side: "runner",
        gripOrHq: [
          {
            ...visibleCard("runner_low", "asset"),
            definitionId: syntheticCardDefinitionId("low"),
          },
          {
            ...visibleCard("runner_high", "asset"),
            definitionId: syntheticCardDefinitionId("high"),
          },
        ],
      },
    );
    const action = resolveChoiceActionForInput(input);
    input.playerView.activeSide = "runner";
    input.legalActions = [action];
    rememberResidentRunnerDiscardBinding(input, action.actionId, [
      "discard_low",
    ]);

    expect(
      selectedChoicesForDecision(input, action, unusedDependencies()),
    ).toEqual({
      choiceId: "choice_multi",
      selectedOptionIds: ["discard_low"],
    });
  });

  it("fails closed when Runner discard has no executor defense-plan binding", () => {
    const input = inputWithChoice(
      {
        kind: "select_cards",
        source: "discard_phase",
        minSelections: 1,
        maxSelections: 1,
        options: [{ id: "discard_low", label: "Low", value: "runner_low" }],
      },
      {
        side: "runner",
        gripOrHq: [
          {
            ...visibleCard("runner_low", "asset"),
            definitionId: syntheticCardDefinitionId("low"),
          },
        ],
      },
    );

    expect(() =>
      selectedChoicesForDecision(
        input,
        resolveChoiceActionForInput(input),
        unusedDependencies(),
      ),
    ).toThrowError("window_origin_missing");
  });
});

function inputWithChoice(
  choice: {
    choiceId?: string;
    kind: "select_option" | "select_cards";
    source?: string;
    continuation?: NonNullable<
      AiDecisionInput["playerView"]["pendingChoice"]
    >["continuation"];
    minSelections: number;
    maxSelections: number;
    options?: Array<{
      id: string;
      label: string;
      value?: string | number;
      selectable?: boolean;
      metadata?: NonNullable<
        AiDecisionInput["playerView"]["pendingChoice"]
      >["options"][number]["metadata"];
      card?: NonNullable<
        AiDecisionInput["playerView"]["pendingChoice"]
      >["options"][number]["card"];
      hqInstallRezOptionQuote?: CorpOptionalRezChoiceQuote;
    }>;
  },
  options: {
    gripOrHq?: AiDecisionInput["playerView"]["own"]["gripOrHq"];
    credits?: number;
    opponentCredits?: number;
    servers?: AiDecisionInput["playerView"]["servers"];
    rig?: AiDecisionInput["playerView"]["own"]["rig"];
    scoreArea?: AiDecisionInput["playerView"]["own"]["scoreArea"];
    side?: "corp" | "runner";
  } = {},
): AiDecisionInput {
  const side = options.side ?? "corp";
  return {
    side,
    seed: "selected-choice-test",
    decisionId: "selected-choice-test:7",
    profileId: "selected-choice-test",
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      stateVersion: 7,
      timingPoint: "choice.pending",
      winner: null,
      own: {
        credits: options.credits ?? 5,
        gripOrHq: options.gripOrHq ?? [],
        rig: options.rig ?? [],
        scoreArea: options.scoreArea ?? [],
      },
      servers: options.servers ?? [],
      opponent: {
        credits: options.opponentCredits ?? 5,
      },
      pendingChoice: {
        choiceId: choice.choiceId ?? "choice_multi",
        side,
        source: choice.source ?? "test.unknown_choice",
        ...(choice.continuation ? { continuation: choice.continuation } : {}),
        prompt: "Choose targets",
        kind: choice.kind,
        options: choice.options ?? [
          { id: "option_a", label: "A" },
          { id: "option_b", label: "B" },
          { id: "option_c", label: "C" },
        ],
        minSelections: choice.minSelections,
        maxSelections: choice.maxSelections,
        stateVersion: 7,
        visibility: "hidden_info_barrier",
      },
      legalActions: [resolveChoiceAction(side)],
    },
    legalActions: [resolveChoiceAction(side)],
  } as unknown as AiDecisionInput;
}

function corpTracePaymentInput(bitAmount: number): AiDecisionInput {
  const state = createGameAfterSetup({
    seed: "corp-trace-payment-choice",
    traceRulesProfile: "classic_blind",
  });
  state.trace = {
    traceId: 1,
    sourceCardInstanceId: state.corp.identity,
    sourceDefinitionId: state.cardInstances[state.corp.identity]!.definitionId,
    traceRulesProfile: "classic_blind",
    status: "corp_bid",
    traceLimit: 2,
    successEffect: { type: "add_tag", amount: 1 },
    corpBidPaymentSelection: { bid: 3 },
  };
  state.pendingChoice = {
    choiceId: "choice_multi",
    side: "corp",
    stateVersion: state.stateVersion,
    visibility: "hidden_info_barrier",
    prompt: "Zahlungsquellen wählen",
    kind: "select_option",
    source: "trace:1:corp_payment",
    minSelections: 0,
    maxSelections: 2,
    traceCorpPayment: {
      bid: 3,
      minimumSpecializedAmount: 2,
      requiredTraceCounters: 1,
    },
    options: [
      {
        id: "trace_pool",
        label: "Krumz",
        metadata: {
          traceCorpPaymentSource: {
            kind: "corp_trace_bit_pool",
            maxAmount: 2,
            recommendedAmount: bitAmount,
          },
        },
      },
      {
        id: "trace_counters",
        label: "Hacker Tracker Central",
        metadata: {
          traceCorpPaymentSource: {
            kind: "corp_trace_counter_pool",
            maxAmount: 2,
            recommendedAmount: 1,
          },
        },
      },
    ],
  };
  const playerView = getPlayerView(state, "corp");
  return buildAiDecisionInputDto({
    side: "corp",
    playerView,
    legalActions: playerView.legalActions,
    eventTail: playerView.publicEvents,
    difficulty: "normal",
    seed: state.seed,
    decisionId: "corp-trace-payment-choice",
    actionNumber: state.stateVersion,
    profileId: "corp-trace-payment-choice",
  });
}

function scoredAgendaCleanupInput(): AiDecisionInput {
  return inputWithChoice(
    {
      kind: "select_cards",
      source: "scored_agenda.hq_agenda_shuffle_credits:downsizing_source:2:7",
      continuation: {
        family: "corp_scored_agenda_hq_shuffle",
        originActionId: "corp.score-conversion",
        agendaInstanceId: "downsizing_source",
        creditPerAgendaPoint: 2,
        createdAtStateVersion: 7,
      },
      minSelections: 0,
      maxSelections: 1,
      options: [
        {
          id: "card_hq_agenda_1",
          label: "HQ-Agenda",
          value: "hq_agenda_1",
        },
      ],
    },
    {
      gripOrHq: [visibleCard("hq_agenda_1", "agenda")],
      scoreArea: [
        {
          ...visibleCard("downsizing_source", "agenda"),
          definitionId: 406,
        },
      ],
    },
  );
}

function satelliteMonitorsChoiceInput(): AiDecisionInput {
  const input = inputWithChoice(
    {
      kind: "select_option",
      source: "classic.satellite_monitors:satellite_monitors_1:7",
      minSelections: 1,
      maxSelections: 1,
      options: [
        { id: "use", label: "Würfelserie ausführen", value: "use" },
        { id: "decline", label: "Nicht ausführen", value: "decline" },
      ],
    },
    {
      side: "corp",
      servers: [
        {
          id: "r1",
          label: "Remote 1",
          ice: [],
          root: [
            {
              instanceId: "satellite_monitors_1",
              definitionId: 25,
              known: true,
              type: "asset",
              rezzed: true,
            },
          ],
        },
      ],
    },
  );
  input.playerView.pendingChoice!.visibility = "public";
  return input;
}

function advancementPlacementInput(
  options: Array<{ id: string; label: string; value: string }>,
): AiDecisionInput {
  const input = inputWithChoice({
    kind: "select_option",
    source:
      "p3_34.distribute_advancement:team_restructuring:source_1:2:up_to_distinct_targets_one_each:7",
    continuation: {
      family: "corp_advancement_counter",
      originActionId: "corp.score-conversion",
      createdAtStateVersion: 7,
    },
    minSelections: 1,
    maxSelections: 1,
    options,
  });
  rememberResidentScoreChoiceContinuation(
    input,
    "agenda_1",
    "corp_advancement_counter",
    {
      placements: [
        { targetCardId: "agenda_1", amount: 1 },
        { targetCardId: "bank_1", amount: 1 },
      ],
    },
  );
  return input;
}

function rememberResidentScoreChoiceContinuation(
  input: AiDecisionInput,
  targetCardId: string,
  family:
    | "corp_advancement_counter"
    | "corp_scored_agenda_on_score" = "corp_advancement_counter",
  advancement?:
    | { sourceCardId: string; amount: number }
    | { placements: Array<{ targetCardId: string; amount: number }> },
  freeRezChoiceBinding?: {
    sourceCapabilityId: CanonicalCapabilityId;
    targetPurpose: "rez_best_defensive_ice";
    targetCardId: string;
    targetDefinitionId: number;
    selectedVariantId: string;
    selectedOptionId: string;
  },
  iceMarkChoiceBinding?: {
    sourceCapabilityId: CanonicalCapabilityId;
    targetPurpose: "strengthen_and_repeat_best_ice_subroutine";
    targetCardId: string;
    targetDefinitionId: number;
  },
  hqAgendaShuffleChoiceBinding?: {
    sourceCapabilityId: CanonicalCapabilityId;
    creditPerAgendaPoint: number;
    selectedCardInstanceIds: string[];
  },
): void {
  const priorInput = structuredClone(input);
  priorInput.playerView.stateVersion = input.playerView.stateVersion - 1;
  delete priorInput.playerView.pendingChoice;
  rememberResidentPlanPortfolio(priorInput, {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "corp",
    stateVersion: priorInput.playerView.stateVersion,
    rootForegroundInstanceId: "pb4o6zfj4sjlu8h0yt4k1k7hs2",
    executorInstanceId: "pb4o6zfj4sjlu8h0yt4k1k7hs2",
    instances: [
      {
        ...choicePlanFixture(
          "corp.score_agenda",
          "score-project",
          priorInput.playerView.stateVersion,
        ),
        instanceId: "pb4o6zfj4sjlu8h0yt4k1k7hs2",
        moduleId: "corp.score_agenda",
        executionState: "executor",
        moduleState: {
          kind: "score",
          signal: { agendaInstanceId: targetCardId },
          choiceContinuation: {
            family,
            selectedActionId: "corp.score-conversion",
            selectedAtStateVersion: priorInput.playerView.stateVersion,
            targetCardId,
            ...advancement,
            ...(freeRezChoiceBinding ? { freeRezChoiceBinding } : {}),
            ...(iceMarkChoiceBinding ? { iceMarkChoiceBinding } : {}),
            ...(hqAgendaShuffleChoiceBinding
              ? { hqAgendaShuffleChoiceBinding }
              : {}),
          },
        },
      },
    ],
    completionHistory: [],
    transitions: [],
  } as never);
}

function downsizingChoiceBinding(selectedCardInstanceIds: string[]) {
  const profile = corpScoredAgendaHqShuffleProfile(406)!;
  return {
    sourceCapabilityId: profile.sourceCapabilityId,
    creditPerAgendaPoint: profile.creditPerAgendaPoint,
    selectedCardInstanceIds,
  };
}

function rememberAgendaPurgeDefenseChoice(
  input: AiDecisionInput,
  targets: Array<{ cardId: string; serverId: string; optionId: string }>,
): void {
  rememberResidentPlanPortfolio(input, {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "corp",
    stateVersion: input.playerView.stateVersion,
    rootForegroundInstanceId: "penw02zfrkklof54c2nuye5att",
    executorInstanceId: "penw02zfrkklof54c2nuye5att",
    instances: [
      {
        ...choicePlanFixture(
          "corp.defend_servers",
          "server-defense-portfolio",
          input.playerView.stateVersion,
        ),
        instanceId: "penw02zfrkklof54c2nuye5att",
        moduleId: "corp.defend_servers",
        executionState: "executor",
        moduleState: {
          kind: "defense",
          signals: [
            {
              kind: "generic",
              phase: "resolve_install_targets",
              actionIds: ["cn"],
              choiceResolution: {
                kind: "agenda_purge_install_targets",
                choiceId: "choice_multi",
                sourceAgendaId: "security_purge",
                sourceStateVersion: input.playerView.stateVersion,
                revealedCardIds: ["ice_a", "operation_a", "ice_b"],
                targets,
              },
            },
          ],
        },
      },
    ],
    completionHistory: [],
    transitions: [],
  } as never);
}

function rememberClassicDeflectorDefenseChoice(
  input: AiDecisionInput,
  sourceDefinitionId: CardDefinitionId,
  selection:
    | {
        selectedOptionId: string;
        selectedServerId: string;
        disposition: "redirect";
      }
    | { selectedOptionId: "decline"; disposition: "decline" },
): void {
  rememberResidentPlanPortfolio(input, {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "corp",
    stateVersion: input.playerView.stateVersion,
    rootForegroundInstanceId: "penw02zfrkklof54c2nuye5att",
    executorInstanceId: "penw02zfrkklof54c2nuye5att",
    instances: [
      {
        ...choicePlanFixture(
          "corp.defend_servers",
          "server-defense-portfolio",
          input.playerView.stateVersion,
        ),
        instanceId: "penw02zfrkklof54c2nuye5att",
        moduleId: "corp.defend_servers",
        executionState: "executor",
        moduleState: {
          kind: "defense",
          signals: [
            {
              kind: "generic",
              phase: "resolve_run_redirect",
              actionIds: ["cn"],
              choiceResolution: {
                kind: "classic_deflector_redirect",
                choiceId: "choice_multi",
                sourceStateVersion: input.playerView.stateVersion,
                runId: 8,
                sourceIceInstanceId: "deflector_ice",
                sourceDefinitionId,
                subroutineIndex: 0,
                subroutineId: "generic_deflector.subroutine.1.deflect_run",
                targetProfile: "any_data_fort",
                creditCost: 2,
                autoBreakIfNoTarget: false,
                ...selection,
              },
            },
          ],
        },
      },
    ],
    completionHistory: [],
    transitions: [],
  } as never);
}

function rememberRunnerInstalledCardLiquidationChoice(
  input: AiDecisionInput,
  source: {
    sourceResourceInstanceId: string;
    sourceResourceDefinitionId: number;
    selectedOptionId: string;
    selectedCardInstanceId?: string;
    disposition:
      | "liquidate_proven_expendable"
      | "decline_nonpositive_conversion"
      | "decline_unproven_expendability";
    quote: {
      gainCredits: number;
      retainedCardValue: number;
      netLiquidationValue: number;
      expendability: "proven_redundant" | "unproven";
    };
  },
): void {
  rememberResidentPlanPortfolio(input, {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "runner",
    stateVersion: input.playerView.stateVersion,
    rootForegroundInstanceId: "pf0rzh5qwfe09ph3fb36iwxlpz",
    executorInstanceId: "pf0rzh5qwfe09ph3fb36iwxlpz",
    instances: [
      {
        ...choicePlanFixture(
          "runner.economy",
          "installed-card-liquidation:choice_multi",
          input.playerView.stateVersion,
        ),
        instanceId: "pf0rzh5qwfe09ph3fb36iwxlpz",
        moduleId: "runner.economy",
        executionState: "executor",
        moduleState: {
          kind: "installed_card_liquidation_choice",
          signal: {
            conversionId: "installed-card-liquidation:choice_multi",
            ...source,
            actionId: "rn",
            choiceId: "choice_multi",
            sourceStateVersion: input.playerView.stateVersion,
            selectedOptionId: source.selectedOptionId,
            ...(source.selectedCardInstanceId
              ? { selectedCardInstanceId: source.selectedCardInstanceId }
              : {}),
            disposition: source.disposition,
            quote: source.quote,
          },
        },
      },
    ],
    completionHistory: [],
    transitions: [],
  } as never);
}

function corpDiscardChoiceInput(): AiDecisionInput {
  return inputWithChoice(
    {
      kind: "select_cards",
      source: "discard_phase",
      minSelections: 1,
      maxSelections: 1,
      options: [
        { id: "discard_low", label: "Low", value: "corp_low" },
        { id: "retain_high", label: "High", value: "corp_high" },
      ],
    },
    {
      side: "corp",
      gripOrHq: [
        {
          ...visibleCard("corp_low", "asset"),
          definitionId: syntheticCardDefinitionId("low"),
        },
        {
          ...visibleCard("corp_high", "agenda"),
          definitionId: syntheticCardDefinitionId("high"),
        },
      ],
    },
  );
}

function corpStrategicPlanningGroupChoiceInput(): AiDecisionInput {
  return inputWithChoice(
    {
      kind: "select_cards",
      source: "card_implementation.strategic_planning_group_draw:spg-instance",
      minSelections: 1,
      maxSelections: 1,
      options: [
        { id: "bottom_low", label: "Low", value: "corp_low" },
        { id: "retain_high", label: "High", value: "corp_high" },
      ],
    },
    {
      side: "corp",
      gripOrHq: [
        {
          ...visibleCard("corp_low", "asset"),
          definitionId: syntheticCardDefinitionId("low"),
        },
        {
          ...visibleCard("corp_high", "agenda"),
          definitionId: syntheticCardDefinitionId("high"),
        },
      ],
    },
  );
}

function corpCorporateShuffleChoiceInput(): AiDecisionInput {
  return inputWithChoice(
    {
      kind: "select_cards",
      source: "classic.corporate_shuffle_hq_to_rd:corporate-shuffle-instance:1",
      minSelections: 1,
      maxSelections: 1,
      options: [
        { id: "shuffle_low", label: "Low", value: "corp_low" },
        { id: "retain_high", label: "High", value: "corp_high" },
      ],
    },
    {
      side: "corp",
      gripOrHq: [
        {
          ...visibleCard("corp_low", "asset"),
          definitionId: syntheticCardDefinitionId("low"),
        },
        {
          ...visibleCard("corp_high", "agenda"),
          definitionId: syntheticCardDefinitionId("high"),
        },
      ],
    },
  );
}

function rememberResidentCorpDiscardBinding(
  input: AiDecisionInput,
  actionId: string,
  selectedOptionIds: string[],
): void {
  const instanceId = "p1cpecpxyrmqcpnm1t963w5xd8";
  rememberResidentPlanPortfolio(input, {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "corp",
    stateVersion: input.playerView.stateVersion,
    rootForegroundInstanceId: instanceId,
    executorInstanceId: instanceId,
    instances: [
      {
        ...choicePlanFixture(
          "corp.hand_and_agenda_management",
          "discard-window",
          input.playerView.stateVersion,
        ),
        instanceId,
        moduleId: "corp.hand_and_agenda_management",
        executionState: "executor",
        moduleState: {
          kind: "hand",
          signal: {
            phase: "discard_window",
            discardChoiceBinding: {
              actionId,
              choiceId: "choice_multi",
              observedAtStateVersion: input.playerView.stateVersion,
              selectedOptionIds,
              discardedCardInstanceIds: ["corp_low"],
              retainedCardInstanceIds: ["corp_high"],
              evidenceCodes: ["test_exact_binding"],
            },
          },
        },
      },
    ],
    completionHistory: [],
    transitions: [],
  } as never);
}

function rememberResidentRunnerDiscardBinding(
  input: AiDecisionInput,
  actionId: string,
  selectedOptionIds: string[],
): void {
  const instanceId = "p1gzjb6yfcv4zbzow512kexs33";
  rememberResidentPlanPortfolio(input, {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "runner",
    stateVersion: input.playerView.stateVersion,
    rootForegroundInstanceId: instanceId,
    executorInstanceId: instanceId,
    instances: [
      {
        ...choicePlanFixture(
          "runner.defense_and_recovery",
          "runner",
          input.playerView.stateVersion,
        ),
        instanceId,
        moduleId: "runner.defense_and_recovery",
        executionState: "executor",
        moduleState: {
          kind: "defense",
          phase: "discard_window",
          signals: {
            discardChoiceBinding: {
              actionId,
              choiceId: "choice_multi",
              observedAtStateVersion: input.playerView.stateVersion,
              selectedOptionIds,
            },
          },
        },
      },
    ],
    completionHistory: [],
    transitions: [],
  } as never);
}

function rememberResidentCorpDrawFilterBinding(
  input: AiDecisionInput,
  actionId: string,
  selectedOptionIds: string[],
): void {
  const instanceId = "pes7wja511pbpylt1kyyr0qjg7";
  rememberResidentPlanPortfolio(input, {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "corp",
    stateVersion: input.playerView.stateVersion,
    rootForegroundInstanceId: instanceId,
    executorInstanceId: instanceId,
    instances: [
      {
        ...choicePlanFixture(
          "corp.hand_and_agenda_management",
          "spg-draw-filter",
          input.playerView.stateVersion,
        ),
        instanceId,
        moduleId: "corp.hand_and_agenda_management",
        executionState: "executor",
        moduleState: {
          kind: "hand",
          signal: {
            phase: "draw_filter_window",
            drawFilterChoiceBinding: {
              actionId,
              choiceId: "choice_multi",
              observedAtStateVersion: input.playerView.stateVersion,
              selectedOptionIds,
              bottomedCardInstanceIds: ["corp_low"],
              retainedCardInstanceIds: ["corp_high"],
              evidenceCodes: ["test_exact_binding"],
            },
          },
        },
      },
    ],
    completionHistory: [],
    transitions: [],
  } as never);
}

function rememberResidentCorpHqShuffleBinding(
  input: AiDecisionInput,
  actionId: string,
  selectedOptionIds: string[],
): void {
  const instanceId = "p2fpe9ixdc55kgyrp1d902661i";
  rememberResidentPlanPortfolio(input, {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "corp",
    stateVersion: input.playerView.stateVersion,
    rootForegroundInstanceId: instanceId,
    executorInstanceId: instanceId,
    instances: [
      {
        ...choicePlanFixture(
          "corp.hand_and_agenda_management",
          "hq-shuffle",
          input.playerView.stateVersion,
        ),
        instanceId,
        moduleId: "corp.hand_and_agenda_management",
        executionState: "executor",
        moduleState: {
          kind: "hand",
          signal: {
            phase: "hq_shuffle_window",
            hqShuffleChoiceBinding: {
              actionId,
              choiceId: "choice_multi",
              observedAtStateVersion: input.playerView.stateVersion,
              selectedOptionIds,
              shuffledCardInstanceIds: ["corp_low"],
              retainedCardInstanceIds: ["corp_high"],
              evidenceCodes: ["test_exact_binding"],
            },
          },
        },
      },
    ],
    completionHistory: [],
    transitions: [],
  } as never);
}

function optionalRezQuote(): Extract<
  CorpOptionalRezChoiceQuote,
  { complete: true }
> {
  return {
    schemaVersion: CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION,
    kind: CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND,
    context: "hq_to_new_remote_optional_rez",
    choiceId: "choice_multi",
    optionId: "rez_option",
    sourceAgendaId: "data-fort-agenda",
    cardId: "engine-certified-card",
    cardDefinitionId: syntheticCardDefinitionId("engine-certified-definition"),
    targetServerId: "r1",
    installedZone: "serverIce",
    sequencePosition: 1,
    stateVersion: 7,
    complete: true,
    cardType: "ice",
    baseCredits: 8,
    finalCredits: 8,
    mandatoryAdditionalCosts: { agendaPoints: 0 },
    reductionSourceDefinitionIds: [
      syntheticCardDefinitionId("modifier-a"),
      syntheticCardDefinitionId("modifier-b"),
    ].sort((left, right) => left - right),
    temporaryCreditsAvailable: 5,
    temporaryCreditsApplied: 5,
    regularCreditsAvailable: 5,
    regularCreditsRequired: 3,
    creditPayable: true,
    additionalCostsPayable: true,
    affordable: true,
    mandatoryContinuationComplete: true,
    rezAndMandatoryContinuationExecutable: true,
  };
}

function incompleteOptionalRezQuote(): Extract<
  CorpOptionalRezChoiceQuote,
  { complete: false }
> {
  const quote = optionalRezQuote();
  return {
    schemaVersion: quote.schemaVersion,
    kind: quote.kind,
    context: quote.context,
    choiceId: quote.choiceId,
    optionId: quote.optionId,
    sourceAgendaId: quote.sourceAgendaId,
    cardId: quote.cardId,
    cardDefinitionId: quote.cardDefinitionId,
    targetServerId: quote.targetServerId,
    installedZone: quote.installedZone,
    sequencePosition: quote.sequencePosition,
    stateVersion: quote.stateVersion,
    complete: false,
  };
}

function optionalRezInput(
  quote: CorpOptionalRezChoiceQuote | undefined,
  options: {
    optionValue?: string;
    optionCardId?: string;
    optionDefinitionId?: number;
  } = {},
): AiDecisionInput {
  const input = inputWithChoice(
    {
      kind: "select_cards",
      source:
        "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez:opaque-engine-source",
      minSelections: 0,
      maxSelections: 1,
      options: [
        {
          id: "rez_option",
          label: "Engine-certified installed card",
          value: options.optionValue ?? "engine-certified-card",
          card: {
            instanceId: options.optionCardId ?? "engine-certified-card",
            definitionId:
              options.optionDefinitionId ??
              syntheticCardDefinitionId("engine-certified-definition"),
            known: true,
            type: "ice",
            rezzed: false,
          },
          ...(quote ? { hqInstallRezOptionQuote: quote } : {}),
        },
      ],
    },
    {
      credits: 5,
      scoreArea: [visibleCard("data-fort-agenda", "agenda")],
      servers: [
        {
          id: "r1",
          label: "Remote 1",
          ice: [
            {
              instanceId: "engine-certified-card",
              definitionId: syntheticCardDefinitionId(
                "engine-certified-definition",
              ),
              known: true,
              type: "ice",
              rezzed: false,
            },
          ],
          root: [],
        },
      ],
    },
  );
  input.playerView.own.agendaPoints = 0;
  return input;
}

function visibleCard(
  instanceId: string,
  type: "agenda" | "asset" | "ice" | "upgrade",
): AiDecisionInput["playerView"]["own"]["gripOrHq"][number] {
  return {
    instanceId,
    known: true,
    type,
  } as AiDecisionInput["playerView"]["own"]["gripOrHq"][number];
}

function resolveChoiceAction(side: "corp" | "runner" = "corp"): LegalAction {
  return {
    actionId: side === "corp" ? "cn" : "rn",
    side,
    type: "resolve_choice",
    label: "Resolve choice",
    source: "game_rule",
    costs: [],
  } as unknown as LegalAction;
}

function resolveChoiceActionForInput(input: AiDecisionInput): LegalAction {
  const choice = input.playerView.pendingChoice;
  if (!choice) throw new Error("Missing pending choice.");
  const action: LegalAction = {
    ...resolveChoiceAction(input.side),
    targetRequirements: [],
    visibility: "private_to_actor",
    timingPoint: input.playerView.timingPoint,
    expiresAtStateVersion: input.playerView.stateVersion,
    choiceRequirements: [
      {
        choiceId: choice.choiceId,
        minSelections: choice.minSelections,
        maxSelections: choice.maxSelections,
        optionIds: choice.options.map((option) => option.id),
      },
    ],
  };
  input.legalActions = [action];
  input.playerView.legalActions = [action];
  return action;
}
function resolveFixtureChoice(
  input: AiDecisionInput,
  dependencies: Parameters<typeof selectedChoicesForDecision>[2],
  portfolio?: Parameters<typeof selectedChoicesForDecision>[3],
) {
  return selectedChoicesForDecision(
    input,
    resolveChoiceActionForInput(input),
    dependencies,
    portfolio,
  );
}

function applyRealAction(
  state: GameState,
  side: Side,
  predicate: (action: LegalAction) => boolean,
): GameState {
  const action = getLegalActions(state, side).find(predicate);
  if (!action) {
    throw new Error(
      `Missing real ${side} fixture action: ${getLegalActions(state, side)
        .map((candidate) => candidate.type)
        .join(", ")}`,
    );
  }
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `${side}:${state.stateVersion}:${action.actionId}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function unusedDependencies(): Parameters<
  typeof selectedChoicesForDecision
>[2] {
  return {
    evaluateCorpOpeningHand: () => ({ decision: "keep" }),
    evaluateRunnerOpeningHand: () => ({ decision: "keep" }),
    discardKeepScore: () => ({ total: 0 }),
    selectedRunnerProgramInstallTrashOptionIds: () => [],
    selectedRunnerForcedProgramTrashOptionIds: () => [],
    selectedRunnerMemoryCheckpointTrashOptionIds: () => [],
    extractAiFeatures: () => ({}) as never,
    rolesForCardId: () => [],
    effectsForCardId: () => [],
  };
}

function choicePlanFixture(
  moduleId: PlanModuleId,
  dedupeKey: string,
  stateVersion: number,
): PlanInstance {
  return instantiatePlanProposal(
    {
      moduleId,
      moduleVersion: "1",
      dedupeKey,
      side: moduleId.startsWith("corp.") ? "corp" : "runner",
      strategyLineIds: [],
      executionClass: "bounded_sequence",
      initialViability: "ready",
      persistencePolicy: "locked_sequence",
      retentionPolicy: {
        blockedStateVersionTtl: 8,
        dormantStateVersionTtl: 4,
        completedHistoryStateVersionTtl: 2,
        abandonWhenTargetMissing: true,
        protectedWhileNeedOpen: true,
        protectedWhileCommitted: true,
      },
      phase: "resolve_bound_choice",
      milestone: "bound_choice_resolved",
      moduleState: {},
      blockers: [],
      resumeConditions: [],
      completionConditions: [],
      abandonmentConditions: [],
      evidenceRefs: [],
    },
    stateVersion,
  );
}
