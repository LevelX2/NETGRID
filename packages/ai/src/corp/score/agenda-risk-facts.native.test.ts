import {
  getPlayerView,
  hashState,
  quoteCorpAgendaInstallRisk,
} from "@netgrid/engine";
import { afterEach, describe, expect, it } from "vitest";
import { readCorpAgendaInstallRiskProjection } from "../defense/agenda-install-risk-projection";
import { readCorpCentralAgendaExposure } from "../defense/corp-central-defense-facts-adapter";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../../input-dto";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);

describe("native agenda-install risk facts", () => {
  it("projects actual HQ removal, remaining agendas, resources and target without mutating state", () => {
    const game = agendaRiskFixture({
      name: "risk-facts-inventory",
      agendasInHq: 2,
    });
    game.installIce();
    const before = hashState(game.state);
    const input = game.input();
    expect(hashState(game.state)).toBe(before);
    const action = input.legalActions.find(
      (offered) =>
        offered.type === "install_card" &&
        offered.payload?.placement === "root" &&
        offered.payload.serverId === "r1",
    )!;
    const projection = readCorpAgendaInstallRiskProjection(input, action);
    expect(projection.complete).toBe(true);
    if (!projection.complete) throw new Error(projection.reason);
    expect(
      projection.projectedView.own.gripOrHq.filter(
        (card) => card.type === "agenda",
      ),
    ).toHaveLength(1);
    expect(projection.projectedView.own.gripOrHq).toHaveLength(
      input.playerView.own.gripOrHq.length - 1,
    );
    expect(projection.projectedView.own.gripOrHq.map(({instanceId}) => instanceId))
      .not.toContain(action.source);
    expect(projection.projectedView.servers.find((server) => server.id === "r1")!.root
      .map(({instanceId}) => instanceId)).toContain(action.source);
    const alternative = input.legalActions.find((offer) =>
      offer.type === "install_card" && offer.payload?.placement === "root" &&
      offer.payload.serverId === "r1" && offer.source !== action.source)!;
    expect(alternative).toBeDefined();
    expect(readCorpAgendaInstallRiskProjection(input, alternative).complete).toBe(true);
    expect(() => readCorpAgendaInstallRiskProjection(input, {...action, source: alternative.source}))
      .toThrow(/engine_quote_contract_failed/);
    expect(projection.projectedView.own.clicks).toBe(
      input.playerView.own.clicks - 1,
    );
    expect(projection.projectedView).not.toHaveProperty("legalActions");
    expect(projection.projectedView).not.toHaveProperty("publicEvents");
    const projectedInput = {
      ...input,
      playerView: {
        ...projection.projectedView,
        legalActions: [],
        publicEvents: [],
      },
      legalActions: [],
    };
    expect(
      readCorpCentralAgendaExposure(projectedInput, "hq")!.expectedPoints,
    ).toBeGreaterThan(0);
    game.apply(action);
    const actual = getPlayerView(game.state, "corp");
    expect(projection.projectedView.own.credits).toBe(actual.own.credits);
    expect(
      projection.projectedView.own.gripOrHq.map((card) => card.instanceId).sort(),
    ).toEqual(actual.own.gripOrHq.map((card) => card.instanceId).sort());
    expect(
      projection.projectedView.servers
        .find((server) => server.id === "r1")!
        .ice.map((card) => card.effectiveRezCostQuote),
    ).toEqual(
      actual.servers
        .find((server) => server.id === "r1")!
        .ice.map((card) => card.effectiveRezCostQuote),
    );
  });

  it("binds a newly created remote to the real native target", () => {
    const game = agendaRiskFixture({ name: "risk-facts-new-remote" });
    const input = game.input();
    const action = input.legalActions.find(
      (offered) =>
        offered.type === "install_card" &&
        offered.payload?.placement === "root" &&
        offered.payload.serverId === "new_remote",
    )!;
    const projection = readCorpAgendaInstallRiskProjection(input, action);
    expect(projection).toMatchObject({
      complete: true,
      targetServerId: "new_remote",
      projectedServerId: "r1",
    });
    game.apply(action);
    expect(game.state.cardInstances[action.source]!.zone).toMatchObject({
      serverId: "r1",
      zone: "serverRoot",
    });
  });

  it("rejects stale action and changed source/target bindings with structured diagnostics", () => {
    const game = agendaRiskFixture({ name: "risk-facts-binding" });
    const input = game.input();
    const action = input.legalActions.find(
      (offered) =>
        offered.payload?.corpAgendaInstallRiskProjectionJson !== undefined,
    )!;
    expect(() =>
      readCorpAgendaInstallRiskProjection(input, {
        ...action,
        payload: { ...action.payload, serverId: "r9" },
      }),
    ).toThrow(/engine_quote_contract_failed/);
    game.perform("gain_credit");
    expect(() =>
      readCorpAgendaInstallRiskProjection(game.input(), action),
    ).toThrow(/engine_quote_contract_failed/);
  });

  it("does not manufacture a quote when a required projection is missing", () => {
    const game = agendaRiskFixture({ name: "risk-facts-missing" });
    const input = game.input();
    const action = input.legalActions.find(
      (offered) =>
        offered.payload?.corpAgendaInstallRiskProjectionJson !== undefined,
    )!;
    const payload = { ...action.payload };
    delete payload.corpAgendaInstallRiskProjectionJson;
    expect(() =>
      readCorpAgendaInstallRiskProjection(input, { ...action, payload }),
    ).toThrow(/engine_quote_contract_failed/);
  });

  it("strips injected opponent hand data at the same DTO boundary as current views", () => {
    const game = agendaRiskFixture({ name: "risk-facts-privacy" });
    const input = game.input();
    const action = input.legalActions.find(
      (offered) =>
        offered.payload?.corpAgendaInstallRiskProjectionJson !== undefined,
    )!;
    const projection = JSON.parse(
      String(action.payload!.corpAgendaInstallRiskProjectionJson),
    );
    projection.projectedView.opponent.gripOrHq = [
      { secret: "human-private-card" },
    ];
    action.payload!.corpAgendaInstallRiskProjectionJson =
      JSON.stringify(projection);
    const sanitized = buildAiDecisionInputDto(input);
    expect(JSON.stringify(sanitized)).not.toContain("human-private-card");
    expect(JSON.stringify(sanitized)).not.toContain('"opponent":{"gripOrHq"');
  });

  it("returns an explicit failure for a stale native projection request", () => {
    const game = agendaRiskFixture({ name: "risk-facts-native-stale" });
    const action = game
      .view()
      .legalActions.find(
        (offered) =>
          offered.type === "install_card" &&
          offered.payload?.placement === "root",
      )!;
    game.perform("gain_credit");
    expect(quoteCorpAgendaInstallRisk(game.state, action)).toMatchObject({
      complete: false,
      reason: "invalid_action_binding",
    });
  });
});
