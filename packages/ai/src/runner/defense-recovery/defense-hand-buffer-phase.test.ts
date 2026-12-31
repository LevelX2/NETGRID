import { expectedRunnerDefenseId } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import {
  aiInput,
  legalAction,
  visibleCard,
} from "../../semantic-ai-runtime-cutover.test-support";
import { runnerActionDispositions } from "../../runtime/plan-first-live-runtime";
import {
  createRunnerDefenseModule,
  runnerDefenseCurrentHeadActionIds,
  runnerDefenseDeferredHandBufferDispositions,
} from "./defense-plan-module";
import type { RunnerDefenseSignals } from "./defense-types";
import type { RunnerPlanDomain } from "../../plans/runner-tactical-plan-contracts";

function fixture(tags = 1) {
  const draw = legalAction(
    "r8",
    "runner",
    "draw_card",
    "Draw a card",
    { credits: 0, clicks: 1 },
  );
  const clear = legalAction(
    "rm",
    "runner",
    "remove_tag",
    "Remove a tag",
    { credits: 2, clicks: 1 },
  );
  const input = aiInput("runner", tags ? [draw, clear] : [draw]);
  Object.assign(input.playerView.own, {
    credits: 6,
    clicks: 4,
    tags,
    coreDamage: 2,
    maxHandSize: 3,
    stackOrRdCount: 16,
  });
  input.playerView.own.gripOrHq = [1, 2, 3].map((n) =>
    visibleCard(`hand-${n}`, "runner", "event"),
  );
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: 1,
  });
  const defense: RunnerDefenseSignals = {
    activeTags: tags,
    visibleTagPunish: tags > 0,
    persistentHazardCounterRemovalAvailable: false,
    pendingDamage: 0,
    damagePreventionNeeded: false,
    handSize: 3,
    minimumHandBuffer: 4,
    drawAllowed: true,
    handBufferActionIds: [draw.actionId],
    forgoUnsafeRunCapacity: false,
    handBufferPriorityClass: "P3",
    evidenceCodes: ["runner_quoted_prerun_hand_buffer:4"],
  };
  const domain: RunnerPlanDomain = {
    creditBanks: [],
    recurringEconomy: [],
    resourceLifecycle: [],
    shellTradersPipelines: [],
    runWindows: [],
    developments: [],
    coverageGaps: [],
    centralPressure: [],
    remoteContests: [],
    installedAgendaScores: [],
    installedCardLiquidationChoices: [],
    terminalWins: [],
    exposeInformation: [],
    fundingNeeds: [],
    defense,
  };
  return { input, candidates, defense, domain, draw, clear };
}

describe("Defense hand-buffer phase ownership", () => {
  it("defers only a current partial tag clear behind a reachable next-turn buffer", () => {
    const { defense, candidates, clear, draw } = fixture(3);
    defense.nextCorpTurnBufferTarget = 4;
    defense.nextCorpTurnPartialTagClearIds = [clear.actionId];
    const check = (owned: string[] = []) => runnerDefenseDeferredHandBufferDispositions({
      actionCandidates: candidates, signals: defense, stateVersion: 1,
      independentlyOwnedActionIds: new Set(owned),
    });
    expect(check()).toEqual([{
      actionId: clear.actionId, ownerModuleId: "runner.defense_and_recovery",
      disposition: "explicitly_nonproductive",
      evidenceCode: "runner_partial_tag_clear_deferred_for_next_corp_turn_buffer",
    }]);
    expect(check([clear.actionId])).toEqual([]);
    defense.handBufferActionIds = [];
    expect(check()).toEqual([]);
    defense.handBufferActionIds = [draw.actionId];
    defense.activeTags = 1;
    expect(check()).toEqual([]);
    defense.activeTags = 3;
    defense.handSize = 4;
    expect(check()).toEqual([{
      actionId: draw.actionId, ownerModuleId: "runner.defense_and_recovery",
      disposition: "explicitly_nonproductive",
      evidenceCode: "runner_hand_buffer_deferred_for_current_defense_phase:clear_tags",
    }]);
    defense.handSize = 3;
    delete defense.nextCorpTurnPartialTagClearIds;
    expect(check()).toEqual([]);
  });

  it("revalidates the reaction-reserve need when materializing its route", () => {
    const f = fixture(0);
    f.defense.handBufferActionIds = [];
    const credit = legalAction("r7", "runner", "gain_credit", "Gain a credit", {
      credits: 0,
      clicks: 1,
    });
    f.input.legalActions.push(credit);
    f.candidates.push(
      ...buildActionSemanticCandidates({
        legalActions: [credit],
        observerSide: "runner",
        stateVersion: 1,
      }),
    );
    f.defense.reactionReserveNeed = {
      needId: "runner-defense-reaction-reserve",
      parentPlanInstanceId: expectedRunnerDefenseId,
      targetCredits: 8,
      currentCreditsAtRevalidation: 6,
      gap: 2,
      actionIds: [credit.actionId],
      revalidation: {
        stateVersion: f.input.playerView.stateVersion,
        status: "defense_parent_open",
      },
      evidenceCode: "test_reserve",
    };
    const module = createRunnerDefenseModule();
    const context = {
      input: f.input,
      actionCandidates: f.candidates,
      turnKey: "runner:0",
      domain: f.domain,
    };
    const proposal = module.discover(context)[0]!;
    expect(proposal.phase).toBe("build_reaction_reserve");
    const instance = {
      ...proposal,
      instanceId: "defense-current-phase",
    } as never;
    expect(
      module.materialize(instance, {} as never, context).candidates.map(entry => entry.candidate.actionId),
    ).toEqual([credit.actionId]);
    f.input.playerView.stateVersion += 1;
    expect(
      module.materialize(instance, {} as never, context).candidates,
    ).toEqual([]);
  });
  it.each(["trace_tag_counter", "baskerville", "cerberus", "mastiff", "doppelganger"])(
    "defers the legal %s removal only while its survival buffer is current",
    (counterType) => {
      const f = fixture();
      const remove = legalAction(
        "runner.remove-hazard", "runner", "trigger_ability", "Remove hazard",
        { credits: 1, clicks: 1 },
        { source: "runner-identity", payload: {
          cardId: "runner-identity", runnerAbility: "remove_runner_trace_counter",
          counterType, removeCounterAmount: 1,
        } },
      );
      const candidates = buildActionSemanticCandidates({
        legalActions: [f.draw, remove], observerSide: "runner", stateVersion: 1,
      });
      f.defense.preserveHandBeforeIncompleteTagClear = true;
      f.defense.persistentHazardCounterRemovalAvailable = true;
      const dispositions = () => runnerDefenseDeferredHandBufferDispositions({
        actionCandidates: candidates, stateVersion: 1, signals: f.defense,
        independentlyOwnedActionIds: new Set(),
      });
      expect(dispositions()).toContainEqual(expect.objectContaining({
        actionId: remove.actionId, disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.defense_and_recovery",
      }));
      f.defense.handSize = f.defense.minimumHandBuffer;
      f.defense.activeTags = 0;
      expect(dispositions().some(d => d.actionId === remove.actionId)).toBe(false);
      expect(runnerDefenseCurrentHeadActionIds({
        input: f.input, actionCandidates: candidates, signals: f.defense,
      })).toEqual([remove.actionId]);
    },
  );

  it("defers a legal shield during the current next-turn grip buildup", () => {
    const f = fixture(0);
    const shield = legalAction(
      "rc.armored-fridge",
      "runner",
      "install_card",
      "Install Armored Fridge",
      { credits: 3, clicks: 1 },
      { source: "armored-fridge", payload: { cardId: "armored-fridge" } },
    );
    f.input.legalActions.push(shield);
    f.input.playerView.own.gripOrHq[0] = visibleCard(
      "armored-fridge",
      "runner",
      "hardware",
      { definitionId: 333, installCost: 3 },
    );
    f.defense.nextCorpTurnBufferTarget = 4;
    f.defense.defenseSupportInstallActionIds = [shield.actionId];
    const actionCandidates = buildActionSemanticCandidates({
      legalActions: f.input.legalActions,
      observerSide: "runner",
      stateVersion: f.input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: { "armored-fridge": 333 },
    });
    const dispositions = () => runnerActionDispositions(
      f.input,
      actionCandidates,
      f.domain,
      [],
      [],
      () => undefined,
    );
    const heads = () => runnerDefenseCurrentHeadActionIds({
      input: f.input,
      actionCandidates,
      signals: f.defense,
      actionDispositions: dispositions(),
    });
    expect(heads()).toEqual([f.draw.actionId]);
    expect(dispositions()).toContainEqual(expect.objectContaining({
      actionId: shield.actionId,
      ownerModuleId: "runner.defense_and_recovery",
      disposition: "explicitly_nonproductive",
    }));

    f.defense.handSize = f.defense.minimumHandBuffer;
    expect(heads()).toEqual([shield.actionId]);
    expect(dispositions().some((entry) => entry.actionId === shield.actionId)).toBe(false);
  });

  it("defers other defense support only while the exact next-turn tag protection owns the phase", () => {
    const f = fixture(0);
    f.defense.handSize = f.defense.minimumHandBuffer;
    f.defense.handBufferActionIds = [];
    const specs = [
      ["fall-guy", 373, "resource", 0],
      ["armored-fridge", 333, "hardware", 3],
      ["wilson", 399, "resource", 4],
    ] as const;
    const installs = specs.map(([source, definitionId, type, credits]) => {
      f.input.playerView.own.gripOrHq.push(
        visibleCard(source, "runner", type, {
          definitionId,
          installCost: credits,
        }),
      );
      return legalAction(
        `rc.${source}`,
        "runner",
        "install_card",
        "Install",
        { credits, clicks: 1 },
        { source, payload: { cardId: source } },
      );
    });
    f.input.legalActions.push(...installs);
    const candidates = buildActionSemanticCandidates({
      legalActions: f.input.legalActions,
      observerSide: "runner",
      stateVersion: 1,
      visibleSourceDefinitionsByInstanceId: Object.fromEntries(
        specs.map(([source, definitionId]) => [source, definitionId]),
      ),
    });
    const [tag, fridge, wilson] = installs;
    f.defense.defenseSupportInstallActionIds = installs.map((a) => a.actionId);
    f.defense.nextCorpTurnTagProtectionActionIds = [tag!.actionId];
    const args = {
      actionCandidates: candidates,
      stateVersion: 1,
      signals: f.defense,
      independentlyOwnedActionIds: new Set<string>(),
    };
    const heads = () =>
      runnerDefenseCurrentHeadActionIds({
        input: f.input,
        actionCandidates: candidates,
        signals: f.defense,
      });
    expect(heads()).toEqual([tag!.actionId]);
    expect(runnerDefenseDeferredHandBufferDispositions(args)).toEqual(
      [fridge!, wilson!].map((a) => ({
        actionId: a.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.defense_and_recovery",
        evidenceCode:
          "runner_defense_support_install_deferred_for_next_corp_turn_tag_protection",
      })),
    );
    // Neither an independent owner nor a prior assessment can be overwritten.
    expect(
      runnerDefenseDeferredHandBufferDispositions({
        ...args,
        independentlyOwnedActionIds: new Set([fridge!.actionId]),
        actionDispositions: [
          {
            actionId: wilson!.actionId,
            disposition: "assessment_unknown",
            ownerModuleId: "runner.defense_and_recovery",
            evidenceCode: "missing_quote",
          },
        ],
      }),
    ).toEqual([]);
    delete f.defense.nextCorpTurnTagProtectionActionIds;
    expect(heads()).toEqual(installs.map((a) => a.actionId));
    expect(runnerDefenseDeferredHandBufferDispositions(args)).toEqual([]);
  });

  it("keeps an exact top-trash recovery available for Defense when only the Coverage line is rejected", () => {
    const f = fixture(0);
    const recover = legalAction(
      "r1.junkyard.rent-i-con",
      "runner",
      "activated_card_ability",
      "Recover the top trash card",
      { credits: 1, clicks: 1 },
      {
        source: "junkyard",
        payload: {
          cardId: "junkyard",
          targetCardId: "rent-i-con",
          targetDefinitionId: 219,
          cardImplementationEffectKind: "move_top_trash_to_grip",
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityId: 450,
          cardImplementationAbilityKey: "abilities_activated_runner_main_move_top_trash_to_grip",
        },
      },
    );
    recover.abilityRef = { sourceCardInstanceId: "junkyard", sourceAbilityId: 450 };
    Object.assign(f.input.playerView.own, {
      stackOrRdCount: 0,
      rig: [visibleCard("junkyard", "runner", "resource", { definitionId: 377 })],
      heapOrArchives: [visibleCard("rent-i-con", "runner", "program", { definitionId: 219 })],
    });
    f.input.legalActions = [recover];
    const actionCandidates = buildActionSemanticCandidates({
      legalActions: f.input.legalActions,
      observerSide: "runner",
      stateVersion: f.input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: { junkyard: 377 },
      cardSemanticProfilesByDefinitionId: buildActionCardSemanticProfilesByDefinitionId(),
    });
    f.defense.handBufferActionIds = [recover.actionId];
    f.domain.coverageGaps.push({
      gapId: "coverage:breaker_wall",
      requiredRole: "breaker_wall",
      requesterModuleId: "runner.contest_remote",
      targetServerId: "r2",
      priorityClass: "P2",
      evidenceCode: "terminal_remote_coverage:r2",
      answerInHand: false,
      deckHasAnswer: true,
      installActionIds: [],
      fundingActionIds: [],
      directSearchActionIds: [],
      rejectedSearchActionIds: [recover.actionId],
      searchEngineSetupActionIds: [],
      drawForAnswerActionIds: [],
      recoveryEvidenceCodes: [
        "temporary_search_incomplete_horizon:" + recover.actionId + ":source_install_not_payable",
      ],
    });
    const dispositions = () => runnerActionDispositions(
      f.input,
      actionCandidates,
      f.domain,
      [],
      [],
      () => undefined,
    );
    expect(runnerDefenseCurrentHeadActionIds({
      input: f.input,
      actionCandidates,
      signals: f.defense,
      actionDispositions: dispositions(),
    })).toEqual([recover.actionId]);
    expect(dispositions().some((entry) => entry.actionId === recover.actionId)).toBe(false);
    expect(f.domain.coverageGaps[0]?.directSearchActionIds).toEqual([]);

    f.defense.handBufferActionIds = [];
    expect(dispositions()).toContainEqual(expect.objectContaining({
      actionId: recover.actionId,
      ownerModuleId: "runner.rig_and_coverage",
      disposition: "explicitly_nonproductive",
    }));
  });


  it("does not defer a tag-removing current hand-buffer action for its same effect", () => {
    const f = fixture();
    f.defense.preserveHandBeforeIncompleteTagClear = true;
    f.defense.handBufferActionIds = [f.clear.actionId];
    expect(runnerDefenseDeferredHandBufferDispositions({
      actionCandidates: f.candidates, stateVersion: 1, signals: f.defense,
      independentlyOwnedActionIds: new Set(),
    })).toEqual([]);
  });

  it("publishes only the current productive Defense head for generic ownership", () => {
    const f = fixture();
    expect(
      runnerDefenseCurrentHeadActionIds({
        input: f.input,
        actionCandidates: f.candidates,
        signals: f.defense,
      }),
    ).toEqual([f.clear.actionId]);
  });

  it("releases tag-clear ownership when revalidation opens the buffer phase", () => {
    const f = fixture(0);
    expect(
      runnerDefenseCurrentHeadActionIds({
        input: f.input,
        actionCandidates: f.candidates,
        signals: f.defense,
      }),
    ).toEqual([f.draw.actionId]);
  });

  it("does not publish a confirmed damage-taxed action as a productive head", () => {
    const f = fixture();
    f.defense.confirmedDamageTaxedDrawActionIds = [f.clear.actionId];
    expect(
      runnerDefenseCurrentHeadActionIds({
        input: f.input,
        actionCandidates: f.candidates,
        signals: f.defense,
      }),
    ).not.toContain(f.clear.actionId);
  });

  it.each([1, 2, 5])(
    "values the canonical current tag reduction at %i active tags",
    (tags) => {
      const f = fixture(tags);
      const meatUpgrade = legalAction(
        "rh.meat-upgrade",
        "runner",
        "play_event",
        "Meat Upgrade",
        { credits: 2, clicks: 2 },
        {
          source: "meat-upgrade",
          payload: {
            cardId: "meat-upgrade",
            cardImplementationEffectKind: "remove_tags",
            cardImplementationTagMode: "up_to_amount",
            cardImplementationTagAmount: 2,
            drawCardsAmount: 3,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityId:
              58,
            cardImplementationAbilityKey: "on_play_remove_tags_and_draw",
          },
        },
      );
      meatUpgrade.expiresAtStateVersion = f.input.playerView.stateVersion;
      f.input.legalActions.push(meatUpgrade);
      Object.assign(f.input.playerView.own, { coreDamage: 0, maxHandSize: 5 });
      f.input.playerView.own.gripOrHq[0] = visibleCard(
        "meat-upgrade",
        "runner",
        "event",
        { definitionId: 44 },
      );
      f.defense.handBufferActionIds = [f.draw.actionId, meatUpgrade.actionId];
      const candidates = buildActionSemanticCandidates({
        legalActions: f.input.legalActions,
        observerSide: "runner",
        stateVersion: f.input.playerView.stateVersion,
        visibleSourceDefinitionsByInstanceId: {
          "meat-upgrade": 44,
        },
        cardSemanticProfilesByDefinitionId:
          buildActionCardSemanticProfilesByDefinitionId(),
      });
      const multiPurpose = candidates.find(
        (candidate) => candidate.actionId === meatUpgrade.actionId,
      );
      expect(multiPurpose?.semanticActionType).toBe("tag.remove");
      expect(multiPurpose?.economyProjection?.cardsDrawn).toBe(3);
      const dispositions = runnerActionDispositions(
        f.input,
        candidates,
        f.domain,
        [],
        [],
        () => undefined,
      );
      expect(dispositions.map((entry) => entry.actionId)).toContain(
        f.draw.actionId,
      );
      expect(dispositions.map((entry) => entry.actionId)).not.toContain(
        meatUpgrade.actionId,
      );
      const module = createRunnerDefenseModule();
      const context = {
        input: f.input,
        actionCandidates: candidates,
        actionDispositions: dispositions,
        turnKey: "runner:0",
        domain: f.domain,
      };
      const proposal = module.discover(context)[0]!;
      expect(proposal.phase).toBe("clear_tags");
      const materialized = module.materialize(
        { ...proposal, instanceId: "defense-current-phase" } as never,
        {} as never,
        context,
      );
      expect(
        materialized.candidates.find(
          (entry) => entry.candidate.actionId === meatUpgrade.actionId,
        )?.stepValue,
      ).toBe(80 * Math.min(tags, 2));
      expect(
        materialized.candidates.find(
          (entry) => entry.candidate.actionId === f.clear.actionId,
        )?.stepValue,
      ).toBe(80);
    },
  );

  it("classifies the pending basic draw under Defense while the same owner clears a tag", () => {
    const f = fixture();
    expect(
      createRunnerDefenseModule().discover({
        input: f.input,
        actionCandidates: f.candidates,
        turnKey: "runner:0",
        domain: f.domain,
      })[0]?.phase,
    ).toBe("clear_tags");
    const dispositions = runnerActionDispositions(
      f.input,
      f.candidates,
      f.domain,
      [],
      [],
      () => undefined,
    );
    expect(dispositions.find((x) => x.actionId === f.draw.actionId)).toMatchObject({
      actionId: f.draw.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId: "runner.defense_and_recovery",
    });
    expect(dispositions.some((x) => x.actionId === f.clear.actionId)).toBe(
      false,
    );
    expect(f.defense.handBufferActionIds).toEqual([f.draw.actionId]);
  });

  it("opens the exact buffer action again after tag-clear revalidation", () => {
    const f = fixture(0);
    expect(
      createRunnerDefenseModule().discover({
        input: f.input,
        actionCandidates: f.candidates,
        turnKey: "runner:0",
        domain: f.domain,
      })[0]?.phase,
    ).toBe("build_hand_buffer");
    expect(
      runnerDefenseDeferredHandBufferDispositions({
        actionCandidates: f.candidates,
        stateVersion: 1,
        signals: f.defense,
        independentlyOwnedActionIds: new Set(),
      }),
    ).toEqual([]);
  });

  it("preserves the same legal draw when another productive owner binds it", () => {
    const f = fixture();
    expect(
      runnerDefenseDeferredHandBufferDispositions({
        actionCandidates: f.candidates,
        stateVersion: 1,
        signals: f.defense,
        independentlyOwnedActionIds: new Set([f.draw.actionId]),
      }),
    ).toEqual([]);
  });

  it("does not replace an existing unknown assessment with a hold verdict", () => {
    const f = fixture();
    expect(
      runnerDefenseDeferredHandBufferDispositions({
        actionCandidates: f.candidates,
        stateVersion: 1,
        signals: f.defense,
        independentlyOwnedActionIds: new Set(),
        actionDispositions: [
          {
            actionId: f.draw.actionId,
            disposition: "assessment_unknown",
            ownerModuleId: "runner.rig_and_coverage",
            evidenceCode: "missing_current_quote",
          },
        ],
      }),
    ).toEqual([]);
  });
});

function creditDrawBufferFixture(tags = 0) {
  const f = fixture(tags);
  const source = "buffer-credit-draw";
  const action = legalAction(
    "runner.buffer-credit-draw",
    "runner",
    "activated_card_ability",
    "Credit and draw",
    { credits: 0, clicks: 1 },
    {
      source,
      payload: {
        cardId: source,
        gainCreditsAmount: 1,
        drawCardsAmount: 1,
        effectKind: "gain_credits",
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey:
          "abilities_activated_runner_main_gain_credits",
        cardImplementationAbilityId:
          466,
      },
    },
  );
  action.expiresAtStateVersion = f.input.playerView.stateVersion;
  f.input.legalActions.push(action);
  f.input.playerView.own.rig = [
    visibleCard(source, "runner", "resource", {
      definitionId: 391,
    }),
  ];
  const candidates = buildActionSemanticCandidates({
    legalActions: f.input.legalActions,
    observerSide: "runner",
    stateVersion: f.input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: {
      [source]: 391,
    },
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  f.defense.handBufferActionIds = [action.actionId];
  return { ...f, action, candidates };
}
function creditDrawDisposition(f: ReturnType<typeof creditDrawBufferFixture>) {
  return runnerActionDispositions(
    f.input,
    f.candidates,
    f.domain,
    [],
    [],
    () => undefined,
  ).filter((x) => x.actionId === f.action.actionId);
}
describe("current Defense ownership before generic Economy exclusion", () => {
  it("keeps the actual hand-buffer head despite no independent cash need", () => {
    const f = creditDrawBufferFixture();
    expect(
      f.candidates.find((x) => x.actionId === f.action.actionId)
        ?.semanticActionType,
    ).toBe("economy.gain_credit");
    expect(
      runnerDefenseCurrentHeadActionIds({
        input: f.input,
        actionCandidates: f.candidates,
        signals: f.defense,
      }),
    ).toEqual([f.action.actionId]);
    expect(creditDrawDisposition(f)).toEqual([]);
  });
  it("does not exempt a later buffer action while current tag clearing is available", () => {
    const f = creditDrawBufferFixture(1);
    expect(
      runnerDefenseCurrentHeadActionIds({
        input: f.input,
        actionCandidates: f.candidates,
        signals: f.defense,
      }),
    ).toEqual([f.clear.actionId]);
    expect(
      creditDrawDisposition(f).some(
        (x) =>
          x.ownerModuleId === "runner.economy" &&
          x.disposition === "explicitly_nonproductive",
      ),
    ).toBe(true);
  });
  it("does not exempt cash-only use after the hand requirement is satisfied", () => {
    const f = creditDrawBufferFixture();
    f.defense.minimumHandBuffer = f.defense.handSize;
    expect(
      creditDrawDisposition(f).some(
        (x) =>
          x.ownerModuleId === "runner.economy" &&
          x.disposition === "explicitly_nonproductive",
      ),
    ).toBe(true);
  });
  it("keeps the empty-stack producer countercase unbound", () => {
    const f = creditDrawBufferFixture();
    f.input.playerView.own.stackOrRdCount = 0;
    f.defense.handBufferActionIds = [];
    expect(
      creditDrawDisposition(f).some(
        (x) =>
          x.ownerModuleId === "runner.economy" &&
          x.disposition === "explicitly_nonproductive",
      ),
    ).toBe(true);
  });
  it("does not waive a confirmed unsafe draw route", () => {
    const f = creditDrawBufferFixture();
    f.defense.confirmedDamageTaxedDrawActionIds = [f.action.actionId];
    expect(
      runnerDefenseCurrentHeadActionIds({
        input: f.input,
        actionCandidates: f.candidates,
        signals: f.defense,
      }),
    ).toEqual([]);
    expect(
      creditDrawDisposition(f).some(
        (x) =>
          x.ownerModuleId === "runner.economy" &&
          x.disposition === "explicitly_nonproductive",
      ),
    ).toBe(true);
  });
});
