import { edgerunnerInstallWindowStart, passRestrictedCorpInstallWindow } from "../../test-fixtures/mechanic-smoke-fixtures";
import { getLegalActions } from "../../index";
import { definitionFor, mustInstance } from "../state/card-server-lookup";
import { quoteCorpRootRezCost } from "../payment";
import { minimalCorpMainState } from "./main-state.test-support";
import type { GameState, LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { buildLegalAction, makeActionId } from "./action-builders";
import {
  buildCorpDrawAction,
  buildCorpEndTurnAction,
  buildCorpGainCreditAction,
  buildCorpPurgeVirusAction,
} from "./corp-basic-actions";
import {
  buildCorpMainActions,
  type CorpMainActionGenerationHost,
} from "./corp-main-actions";

describe("corp main action generation", () => {
  it("keeps Edgerunner single-root rez and full offer admission on the same actual window", () => {
    const f = edgerunnerInstallWindowStart();
    const query = (state: GameState) => {
      const host = testCorpMainHost(state);
      host.cards.definitionFor = definitionFor;
      host.cards.mustInstance = mustInstance;
      host.rez.quoteCorpRootRezCost = quoteCorpRootRezCost;
      host.specialZones.edgerunnerTempsInstallActionsRemaining = (g) =>
        g.corpTurnFlags?.restrictedActionGrants?.edgerunner_temps_install
          ?.remainingActions ?? 0;
      return buildCorpMainActions(host, f.asset);
    };
    const full = (state: GameState) =>
      getLegalActions(state, "corp").filter(
        (a) => a.type === "rez_card" && a.source === f.asset,
      );
    expect(query(f.first).map((a) => a.actionId)).toEqual(
      full(f.first).map((a) => a.actionId),
    );
    expect(query(f.first)).toHaveLength(1);
    const runner = passRestrictedCorpInstallWindow(f.first, "corp");
    expect(query(runner)).toEqual([]);
    expect(full(runner)).toEqual([]);
    const closed = passRestrictedCorpInstallWindow(runner, "runner");
    expect(query(closed)).toEqual([]);
    expect(full(closed)).toEqual([]);
  });
  it.each(["spy", "obligation"] as const)(
    "keeps the install/rez reserve out of %s payment offers",
    (kind) => {
      const state = minimalCorpMainState(`restricted-${kind}-offer`);
      const cost = kind === "spy" ? 4 : 12;
      state.corp.credits = cost + 2;
      state.corpTemporaryInstallRezCredits = {
        sourceCardInstanceId: "contract",
        sourceDefinitionId: 117,
        remaining: 3,
        usableFor: "corp_install_or_rez",
        returnUnusedAtTurnEnd: true,
      };
      const host = testCorpMainHost(state);
      if (kind === "spy") host.counters.spyCountersForServer = () => 1;
      else host.corp.activeObligationCount = () => 1;
      const offered = () =>
        buildCorpMainActions(host).some((action) =>
          kind === "spy"
            ? action.payload?.corpAbility === "remove_spy_counter"
            : action.payload?.obligationDebtAbility === "remove_obligation",
        );
      expect(offered()).toBe(false);
      state.corp.credits += 1;
      expect(offered()).toBe(true);
    },
  );
  it.each([3, 5])(
    "offers tagged-resource trash only with two general credits (total %s)",
    (total) => {
      const state = minimalCorpMainState("restricted-trash-offer");
      state.corp.credits = total;
      state.runner.tags = 1;
      state.runner.rig.resources = ["resource-instance"];
      state.corpTemporaryInstallRezCredits = {
        sourceCardInstanceId: "contract-instance",
        sourceDefinitionId: 117,
        remaining: 3,
        usableFor: "corp_install_or_rez",
        returnUnusedAtTurnEnd: true,
      };
      const host = testCorpMainHost(state);
      host.cards.definitionFor = () =>
        CARD_DEFINITIONS_BY_ID[363]!;
      expect(
        buildCorpMainActions(host).some(
          (action) => action.type === "trash_resource",
        ),
      ).toBe(total === 5);
    },
  );
  it("returns only end turn when the Corp has no clicks", () => {
    const state = minimalCorpMainState("arch-53-corp-no-clicks");
    state.corp.clicks = 0;

    const before = JSON.stringify(state);
    const actions = buildCorpMainActions(testCorpMainHost(state));

    expect(actions.map((candidate) => candidate.actionId)).toEqual([
      "c9",
    ]);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("keeps basic Corp main-action order stable", () => {
    const state = minimalCorpMainState("arch-53-corp-basic-order");
    state.corp.clicks = 3;
    state.corp.rd = [];
    state.corp.credits = 5;

    const actions = buildCorpMainActions(testCorpMainHost(state));

    expect(actions.map((candidate) => candidate.actionId)).toEqual([
      "cb",
      "c9",
    ]);
    expect(actions.map((candidate) => candidate.type)).toEqual([
      "gain_credit",
      "end_turn",
    ]);
  });

  it("lets action debt override normal Corp main actions", () => {
    const state = minimalCorpMainState("arch-53-corp-action-debt");
    state.corp.clicks = 3;

    const before = structuredClone(state);
    const actions = buildCorpMainActions(
      testCorpMainHost(state, {
        corpActionDebtPending: () => 2,
      }),
    );

    expect(actions.map((candidate) => candidate.actionId)).toEqual([
      "ca",
    ]);
    expect(actions[0]?.costs).toEqual([{ clicks: 1 }]);
    expect(state).toEqual(before);
    expect(actions[0]?.payload).toMatchObject({
      actionDebtPaid: 1,
      corpActionDebtTotalBefore: 2,
    });
  });

  it("offers Runner-virus purge during normal Corp main actions", () => {
    const state = minimalCorpMainState("arch-53-corp-runner-virus-purge");
    state.corp.clicks = 3;

    const actions = buildCorpMainActions(
      testCorpMainHost(state, {
        purgeableRunnerVirusCounterTotal: () => 2,
      }),
    );

    expect(actions.map((candidate) => candidate.type)).toContain(
      "purge_runner_virus_counters",
    );
    expect(
      actions.find(
        (candidate) => candidate.type === "purge_runner_virus_counters",
      ),
    ).toMatchObject({
      label: "Runner-Virus-Counter purgen (3 Aktionen aussetzen)",
      costs: [],
      payload: {
        purgeModel: "future_action_debt",
        actionDebtAdded: 3,
        timingFamily: "corp_main_action",
      },
    });
  });

  it("binds a generic Corp operation to its exact CardSpec on-play capability", () => {
    const state = minimalCorpMainState("cs12-corp-operation-capability");
    const cardId = "chance-observation-instance";
    const definition = CARD_DEFINITIONS_BY_ID[496]!;
    state.corp.hq = [cardId as never];
    state.corp.credits = 5;
    state.cardInstances[cardId] = {
      id: cardId,
      definitionId: definition.id,
      owner: "corp",
      zone: "corp.hq",
      installed: false,
      rezzed: false,
      advancementCounters: 0,
      counters: {},
    } as never;
    const host = testCorpMainHost(state);
    host.cards.definitionFor = () => definition;
    host.corp.canPlayCorpOperation = () => true;

    const operation = buildCorpMainActions(host).find(
      (candidate) => candidate.type === "play_operation",
    );

    expect(operation).toMatchObject({
      source: cardId,
      abilityRef: {
        sourceCardInstanceId: cardId,
        sourceAbilityId:
          610,
      },
      payload: {
        cardId,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey: "abilities_on_play_trace",
        cardImplementationAbilityId:
          610,
      },
    });
  });

  it("attaches the exact composite zone projection to Rescheduler", () => {
    const state = minimalCorpMainState("corp-main-rescheduler-projection");
    const cardId = "rescheduler-instance";
    const definition = CARD_DEFINITIONS_BY_ID[548]!;
    state.cardInstances[cardId] = {
      id: cardId,
      definitionId: definition.id,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
      installed: true,
      rezzed: true,
      advancementCounters: 0,
      counters: {},
    } as never;
    const host = testCorpMainHost(state);
    host.cards.definitionFor = () => definition;
    host.cards.rezzedCorpRootCardIds = () => [cardId];
    host.corp.hasCorpUtilityKind = (
      _state: GameState,
      candidateCardId: string,
      kind: string,
    ) =>
      candidateCardId === cardId &&
      kind === "shuffle_hq_into_rd_then_draw_same_count";

    const rescheduler = buildCorpMainActions(host).find(
      (candidate) => candidate.source === cardId,
    );

    expect(rescheduler?.payload).toMatchObject({
      v1917AssetAbility: "rescheduler_hq_shuffle_draw",
      corpZoneTransitionProjectionComplete: true,
      corpZoneTransitionProjectionKind:
        "shuffle_hq_into_rd_then_draw_same_count",
      corpZoneTransitionProjectionGrossDrawCount: 0,
      corpZoneTransitionProjectionHqCardsRecycledBeforeDrawCount: 0,
      corpZoneTransitionProjectionNetHqDelta: 0,
      corpZoneTransitionProjectionNetRdDelta: 0,
      corpZoneTransitionProjectionNetRdConsumption: 0,
    });
  });

  it("attaches the exact composite zone projection and double cost to Corporate Shuffle", () => {
    const state = minimalCorpMainState(
      "corp-main-corporate-shuffle-projection",
    );
    const cardId = "corporate-shuffle-instance";
    const definition =
      CARD_DEFINITIONS_BY_ID[21]!;
    state.corp.clicks = 2;
    state.corp.hq = [cardId];
    state.corp.rd = ["rd-1", "rd-2", "rd-3", "rd-4", "rd-5"];
    state.cardInstances[cardId] = {
      id: cardId,
      definitionId: definition.id,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "hq" },
      installed: false,
      rezzed: false,
      advancementCounters: 0,
      counters: {},
    } as never;
    const host = testCorpMainHost(state);
    host.cards.definitionFor = () => definition;
    host.corp.canPlayCorpOperation = () => true;
    host.corp.corpUtilityImplementationForDefinition = () => ({
      capabilityKey: "draw_five_then_shuffle_hq_card",
      addressability: ["plan", "action", "quote", "debug"],
      kind: "draw_corp_cards_then_shuffle_hq_card_into_rd",
      drawCount: 5,
      playCost: { kind: "printed", additionalClicks: 1 },
      visibility: "hidden_info_barrier",
    });

    const corporateShuffle = buildCorpMainActions(host).find(
      (candidate) => candidate.source === cardId,
    );

    expect(corporateShuffle).toMatchObject({
      type: "play_operation",
      costs: [{ clicks: 2, credits: 0 }],
      payload: {
        cardId,
        corpZoneTransitionProjectionComplete: true,
        corpZoneTransitionProjectionKind: "draw_then_shuffle_one_hq_into_rd",
        corpZoneTransitionProjectionGrossDrawCount: 5,
        corpZoneTransitionProjectionNetHqDelta: 3,
        corpZoneTransitionProjectionNetRdDelta: -4,
        corpZoneTransitionProjectionNetRdConsumption: 4,
      },
    });
  });
});


function testCorpMainHost(
  state: GameState,
  overrides: Partial<{
    corpActionDebtPending: () => number;
    purgeableRunnerVirusCounterTotal: () => number;
  }> = {},
): CorpMainActionGenerationHost {
  const unexpected = (name: string) => () => {
    throw new Error(`Unexpected corp main action host call: ${name}`);
  };
  const forgoAction = () =>
    buildLegalAction(
      state,
      "corp",
      "forgo_action",
      "Aktionsschuld abtragen",
      "game_rule",
      [{ clicks: 1 }],
      {
        actionDebtPaid: 1,
        corpActionDebtTotalBefore: overrides.corpActionDebtPending?.() ?? 0,
      },
      { targetRequirements: [] },
    );
  const runnerVirusPurgeAction = () =>
    buildLegalAction(
      state,
      "corp",
      "purge_runner_virus_counters",
      "Runner-Virus-Counter purgen (3 Aktionen aussetzen)",
      "game_rule",
      [],
      {
        purgeModel: "future_action_debt",
        actionDebtAdded: 3,
        timingFamily: "corp_main_action",
      },
      { targetRequirements: [] },
    );

  return {
    state,
    actions: {
      buildLegalAction,
      makeActionId,
      buildEndTurnAction: buildCorpEndTurnAction,
      buildForgoActionDebtAction: forgoAction,
      buildPurgeableRunnerVirusPurgeAction: runnerVirusPurgeAction,
      buildPurgeVirusAction: buildCorpPurgeVirusAction,
      buildGainCreditAction: buildCorpGainCreditAction,
      buildDrawAction: buildCorpDrawAction,
      buildTrashNewDataFortCreationLockActions: () => [],
      buildNewRemoteIceInstallAction: unexpected("new remote ice install"),
      buildServerIceInstallAction: unexpected("server ice install"),
      buildNewRemoteRootInstallAction: unexpected("new remote root install"),
      buildServerRootInstallAction: unexpected("server root install"),
    },
    cards: {
      definitionFor: unexpected("definitionFor"),
      mustInstance: unexpected("mustInstance"),
      isUniqueCard: unexpected("isUniqueCard"),
      hasInstalledUniqueCardDefinition: unexpected(
        "hasInstalledUniqueCardDefinition",
      ),
      cardImplementationForDefinitionId: () => undefined,
      rezzedCorpRootCardIds: () => [],
      corpInstalledCardIds: () => [],
    },
    agenda: {
      effectiveAgendaDifficulty: unexpected("effectiveAgendaDifficulty"),
      scoredAgendaKindForDefinition: unexpected(
        "scoredAgendaKindForDefinition",
      ),
      serverChoiceDisplayLabel: unexpected("serverChoiceDisplayLabel"),
      bindScoredAgendaAbilityActions: () => () => ({ handled: false, actions: [] }),
    },
    counters: {
      totalCounters: () => 0,
      purgeableRunnerVirusCounterTotal:
        overrides.purgeableRunnerVirusCounterTotal ?? (() => 0),
      spyCountersForServer: () => 0,
    },
    corp: {
      corpActionDebtPending: overrides.corpActionDebtPending ?? (() => 0),
      activeObligationCount: () => 0,
      canPlayCorpOperation: unexpected("canPlayCorpOperation"),
      cardImplementationOperationLegalActions: () => [],
      corpUtilityImplementationForDefinition: () => undefined,
      hardwareTrashByCounterLegalActions: () => [],
      corpAgendaPointTotal: () => 0,
      hasCorpUtilityKind: () => false,
    },
    runner: {
      isConcealedRunnerResource: () => false,
      hiddenRunnerResourceSlotId: unexpected("hiddenRunnerResourceSlotId"),
    },
    install: {
      corpNewDataFortCreationLocked: () => false,
      corpIceInstallTotalCost: unexpected("corpIceInstallTotalCost"),
      canInstallCorpRootCardInServer: unexpected(
        "canInstallCorpRootCardInServer",
      ),
      canInstallCorpRootCardInNewRemote: unexpected(
        "canInstallCorpRootCardInNewRemote",
      ),
      isRegionUpgrade: unexpected("isRegionUpgrade"),
      corpRegionUpgradeIdsInServer: unexpected("corpRegionUpgradeIdsInServer"),
      corpRootAgendaOrNodeCapacityInServer: unexpected(
        "corpRootAgendaOrNodeCapacityInServer",
      ),
      corpRootAssetIdsInServer: unexpected("corpRootAssetIdsInServer"),
      corpRootMainCardIdsInServer: unexpected("corpRootMainCardIdsInServer"),
      isInstalledCorpCardAdvanceable: unexpected(
        "isInstalledCorpCardAdvanceable",
      ),
    },
    rez: {
      rootInstallRezzesOnInstall: unexpected("rootInstallRezzesOnInstall"),
      rezCostForCard: unexpected("rezCostForCard"),
      quoteCorpRootRezCost: unexpected("quoteCorpRootRezCost"),
      rezCostReductionSourceDefinitionIdsFor: unexpected(
        "rezCostReductionSourceDefinitionIdsFor",
      ),
      isObligationDebtDefinition: () => false,
    },
    abilities: {
      bindTraceDamageActions: () => () => undefined,
      bindSpecialDamageActions: () => () => ({ handled: false, actions: [] }),
    },
    specialZones: {
      specialZoneHarnessActions: () => [],
      edgerunnerTempsInstallActionsRemaining: () => 0,
    },
  };
}
