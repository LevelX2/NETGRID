import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION,
  type CardInstanceId,
  type GameState,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGame } from "../create-game";
import {
  buildCorpNewRemoteIceInstallAction,
  buildCorpNewRemoteRootInstallAction,
  buildCorpServerIceInstallAction,
  buildCorpServerRootInstallAction,
} from "./corp-install-actions";

function addHqIce(state: GameState, cardId: CardInstanceId): void {
  const template = Object.values(state.cardInstances).find(
    (card) => card.definitionId === 449,
  );
  if (!template) throw new Error("Expected Data Wall in the Corp deck");
  state.cardInstances[cardId] = {
    ...template,
    instanceId: cardId,
    zone: { side: "corp", zone: "hq" },
    faceup: false,
    rezzed: false,
  };
  state.corp.hq.push(cardId);
}

describe("corp install main actions", () => {
  it("builds a hidden-info-safe new-remote ICE install action", () => {
    const state = createGame({
      seed: "arch-7-corp-new-remote-ice-install",
      setupMode: "completed",
    });
    const cardId = "corp_ice_test" as CardInstanceId;
    addHqIce(state, cardId);

    expect(buildCorpNewRemoteIceInstallAction(state, cardId)).toMatchObject({
      actionId: "cc.corp_ice_test.new_remote.corp_ice_test",
      side: "corp",
      type: "install_card",
      label: "ICE vor neuem Remote installieren",
      source: cardId,
      costs: [{ clicks: 1 }],
      payload: { cardId, serverId: "new_remote", placement: "ice" },
      targetRequirements: [],
      visibility: "private_to_actor",
    });
  });

  it("builds an existing-server ICE install action with stable cost payload", () => {
    const state = createGame({
      seed: "arch-7-corp-server-ice-install",
      setupMode: "completed",
    });
    const cardId = "corp_ice_test" as CardInstanceId;
    addHqIce(state, cardId);

    expect(
      buildCorpServerIceInstallAction(
        state,
        cardId,
        { id: "hq", label: "HQ" },
        {
          baseCost: 1,
          additionalCost: 2,
          reduction: 1,
          reductionSourceDefinitionIds: "1864145823",
          increaseSourceDefinitionIds: "600872093",
          totalCost: 2,
        },
      ),
    ).toMatchObject({
      actionId: "cc.corp_ice_test.hq.corp_ice_test.2.1864145823",
      side: "corp",
      type: "install_card",
      label: "ICE vor HQ installieren",
      source: cardId,
      costs: [{ clicks: 1, credits: 2 }],
      payload: {
        cardId,
        serverId: "hq",
        placement: "ice",
        iceInstallBaseCost: 1,
        iceInstallAdditionalCost: 2,
        iceInstallReduction: 1,
        iceInstallReductionSourceDefinitionIds: "1864145823",
        iceInstallIncreaseSourceDefinitionIds: "600872093",
        iceInstallTotalCost: 2,
      },
      visibility: "private_to_actor",
    });
  });

  it.each(["new_remote", "hq"] as const)("quotes a real ICE installation at %s without changing the state", (target) => {
    const state = createGame({
      seed: "arch-7-corp-ice-install-run-quote",
      setupMode: "completed",
    });
    const cardId = Object.values(state.cardInstances).find(
      (instance) => instance.owner === "corp" && instance.definitionId === 449,
    )?.instanceId;
    if (!cardId) throw new Error("Expected Data Wall in the Corp deck");

    state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
    state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
    state.corp.hq.push(cardId);
    state.cardInstances[cardId] = {
      ...state.cardInstances[cardId]!,
      zone: { side: "corp", zone: "hq" },
      rezzed: false,
      faceup: false,
    };

    const original = structuredClone(state);
    const action = target === "new_remote"
      ? buildCorpNewRemoteIceInstallAction(state, cardId)
      : buildCorpServerIceInstallAction(state, cardId, state.corp.servers[0]!, {
          baseCost: 0,
          additionalCost: 0,
          reduction: 0,
          totalCost: 0,
        });
    expect(action.payload).toMatchObject({
      postInstallRezQuoteComplete: true,
      postInstallRezQuoteProjectedServerId: target === "new_remote" ? "r1" : "hq",
    });
    expect(
      JSON.parse(action.payload?.postInstallEffectiveRunQuoteJson as string),
    ).toMatchObject({
      iceInstanceId: cardId,
      iceDefinitionId: 449,
      subroutines: expect.any(Array),
    });
    expect(state).toEqual(original);
  });

  it("builds a new-remote root install action without revealing card identity in the label", () => {
    const state = createGame({
      seed: "arch-7-corp-new-remote-root-install",
      setupMode: "completed",
    });
    const cardId = "corp_root_test" as CardInstanceId;

    expect(buildCorpNewRemoteRootInstallAction(state, cardId, 3)).toMatchObject(
      {
        actionId: "cc.corp_root_test.new_remote.corp_root_test",
        side: "corp",
        type: "install_card",
        label: "Karte in neuem Remote installieren",
        source: cardId,
        costs: [{ clicks: 1, credits: 3 }],
        payload: { cardId, serverId: "new_remote", placement: "root" },
        visibility: "private_to_actor",
      },
    );
  });

  it("builds an existing-server root install action with replacement markers", () => {
    const state = createGame({
      seed: "arch-7-corp-server-root-install",
      setupMode: "completed",
    });
    const cardId = "corp_root_test" as CardInstanceId;

    expect(
      buildCorpServerRootInstallAction(
        state,
        cardId,
        { id: "r1", label: "Remote 1" },
        0,
        { replacesRootAsset: true, replacesRegion: true },
      ),
    ).toMatchObject({
      actionId: "cc.corp_root_test.r1.corp_root_test",
      side: "corp",
      type: "install_card",
      label: "Karte in Remote 1 installieren",
      source: cardId,
      costs: [{ clicks: 1 }],
      payload: {
        cardId,
        serverId: "r1",
        placement: "root",
        rootReplacement: "asset_to_agenda",
        regionReplacementWarning: true,
      },
      visibility: "private_to_actor",
    });
  });

  it("certifies the exact post-install agenda score click horizon", () => {
    const state = createGame({
      seed: "corp-agenda-install-score-horizon",
      setupMode: "completed",
    });
    const agendaId = Object.values(state.cardInstances).find((instance) => {
      const definition = CARD_DEFINITIONS_BY_ID[instance.definitionId];
      return (
        instance.owner === "corp" &&
        definition?.type === "agenda" &&
        (definition.advancementRequirement ?? 0) > 0
      );
    })?.instanceId;
    if (!agendaId) throw new Error("Expected a Corp agenda");
    const requirement =
      CARD_DEFINITIONS_BY_ID[state.cardInstances[agendaId]!.definitionId]!
        .advancementRequirement!;
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [],
    });
    state.corp.clicks = 1;
    const previousActionDebt = state.corpActionDebt;
    state.corpActionDebt = { forgoActionsPending: 3, entries: [] };

    const unbounded = buildCorpServerRootInstallAction(
      state,
      agendaId,
      { id: "r1", label: "Remote 1" },
      0,
    );
    expect(unbounded.payload).toMatchObject({
      agendaInstallScoreHorizonQuoteSchemaVersion:
        CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION,
      agendaInstallScoreHorizonQuoteComplete: false,
      agendaInstallScoreHorizonQuoteCardId: agendaId,
      agendaInstallScoreHorizonQuoteTargetServerId: "r1",
      agendaInstallScoreHorizonQuoteAdvancementRequirement: requirement,
      agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: 0,
      agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn:
        requirement,
      agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks: 0,
    });

    if (previousActionDebt) state.corpActionDebt = previousActionDebt;
    else delete state.corpActionDebt;
    state.corp.clicks = requirement + 1;
    const bounded = buildCorpServerRootInstallAction(
      state,
      agendaId,
      { id: "r1", label: "Remote 1" },
      0,
    );
    expect(bounded.payload).toMatchObject({
      agendaInstallScoreHorizonQuoteComplete: true,
      agendaInstallScoreHorizonQuoteAdvancementRequirement: requirement,
      agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: requirement,
      agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: 0,
    });
    state.corp.clicks = requirement;
    const before = structuredClone(state);
    const oneShort = buildCorpServerRootInstallAction(
      state, agendaId, { id: "r1", label: "Remote 1" }, 0,
    );
    expect(oneShort.payload).toMatchObject({
      agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: requirement - 1,
      agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: 1,
    });
    expect(state).toEqual(before);

  });
});
