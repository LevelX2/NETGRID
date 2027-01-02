import {
  getPlayerView,
  hashState,
  quoteCorpAgendaInstallRisk,
} from "@netgrid/engine";
import { afterEach, describe, expect, it } from "vitest";
import { withDecisionDerivedCache } from "../../decision-derived-cache";
import { visibleHqAgendas } from "../../runtime/visible-agenda-facts";
import {
  assessCorpAgendaInstallProtection,
  readCorpAgendaInstallFacts,
  readCorpAgendaInstallRiskProjection,
} from "../defense/agenda-install-risk-projection";
import { readCorpCentralAgendaExposure } from "../defense/corp-central-defense-facts-adapter";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../../input-dto";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";
import { compareCorpAgendaInstallWindow } from "./score-agenda-window-comparison";

afterEach(resetResidentPlanPortfolioMemory);

describe("native agenda-install risk facts", () => {
  it("binds the visible HQ inventory to one input and preserves distinct copies", () => {
    const input = agendaRiskFixture({
      name: "risk-facts-visible-agendas",
      agendasInHq: 2,
    }).input();
    const expected = input.playerView.own.gripOrHq.filter(
      (card) => card.type === "agenda",
    );
    expect(new Set(expected.map((card) => card.instanceId)).size).toBe(2);
    const original = withDecisionDerivedCache(() => {
      const inventory = visibleHqAgendas(input);
      expect(inventory).toEqual(expected);
      expect(visibleHqAgendas(input)).toBe(inventory);

      const other = structuredClone(input);
      other.playerView.own.gripOrHq = [
        { ...expected[0]!, known: false },
        expected[1]!,
      ];
      expect(visibleHqAgendas(other)).toEqual([expected[1]]);
      const invalid = structuredClone(input);
      invalid.playerView.own.gripOrHq = [{ ...expected[0]!, type: "ice" }];
      expect(() => visibleHqAgendas(invalid)).toThrow(
        /invalid_player_view_card_projection/,
      );
      return inventory;
    });
    expect(withDecisionDerivedCache(() => visibleHqAgendas(input))).not.toBe(
      original,
    );
  });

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
    const [projection, facts] = withDecisionDerivedCache(
      () => [
        readCorpAgendaInstallRiskProjection(input, action),
        readCorpAgendaInstallFacts(input, action),
      ] as const,
    );
    expect(projection).toBe(facts.projection);
    expect(projection.complete).toBe(true);
    if (!projection.complete) throw new Error(projection.reason);
    if ("installation" in projection) throw Error("Live installation must include the complete board");
    expect(facts.installed).toMatchObject({ instanceId: action.source });
    expect(facts.installed).toBe(
      projection.projectedView.servers.find((s) => s.id === "r1")!
        .root.find((c) => c.instanceId === action.source),
    );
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

  it("reuses the same install calculation but reprices a changed reserve and destination", () => {
    const game = agendaRiskFixture({ name: "risk-facts-owner-review", credits: 12 });
    game.installIce();
    const input = game.input();
    const placement = (site: string) => input.legalActions.find(
      (a) => a.payload?.corpAgendaInstallRiskProjectionJson && a.payload.serverId === site,
    )!;
    const covered = placement("r1");
    const open = placement("new_remote");
    expect(open.source).toBe(covered.source);
    const cash = input.playerView.own.credits;
    const protection = (action: typeof covered, credits: number) =>
      assessCorpAgendaInstallProtection(
        input, action,
        { creditBreakdown: [{ reserveId: "other", credits }], hardClickReserve: 0 },
        { numerator: 0, denominator: 1 },
      ).assessment;
    const reference = protection(covered, 0);
    expect(reference).toMatchObject({ knowledge: "known", fundedProtection: true });
    const first = withDecisionDerivedCache(() => {
      const priced = protection(covered, 0);
      expect(priced).toEqual(reference);
      expect(protection(covered, 0)).toBe(priced);
      expect(protection(covered, cash)).toMatchObject({ fundedProtection: false });
      expect(protection(open, 0)).toMatchObject({ fundedProtection: false });

      const window = compareCorpAgendaInstallWindow(input, covered, 0);
      const again = compareCorpAgendaInstallWindow(input, covered, 0);
      if (window.knowledge !== "known" || again.knowledge !== "known")
        throw Error("missing covered window");
      expect(again.after).toBe(window.after);
      expect(compareCorpAgendaInstallWindow(input, covered, cash + 1)).toMatchObject({
        knowledge: "unknown", reason: "agenda_install:invalid_window_budget",
      });
      const unprotected = compareCorpAgendaInstallWindow(input, open, 0);
      if (unprotected.knowledge !== "known") throw Error(unprotected.reason);
      // R&D can dominate the joint maximum in both cases. Check the
      // physical destination of this copy and its own access probability.
      expect(window.after.servers.find((s) => s.serverId === "r1")?.accessProbability)
        .toEqual({ numerator: 0, denominator: 1 });
      expect(unprotected.after.servers.find((s) => s.serverId === "r2")?.accessProbability)
        .toEqual({ numerator: 1, denominator: 1 });
      return priced;
    });
    expect(withDecisionDerivedCache(() => protection(covered, 0))).not.toBe(first);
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
    expect(readCorpAgendaInstallFacts(input, action).installed?.instanceId).toBe(
      action.source,
    );
    game.apply(action);
    expect(game.state.cardInstances[action.source]!.zone).toMatchObject({
      serverId: "r1",
      zone: "serverRoot",
    });
  });

  it("preserves an incomplete install and never substitutes the immediate card at Runner timing", () => {
    const input = agendaRiskFixture({ name: "risk-facts-views" }).input();
    const action = input.legalActions.find(
      (offer) => offer.payload?.corpAgendaInstallRiskProjectionJson !== undefined,
    )!;
    const quote = readCorpAgendaInstallRiskProjection(input, action);
    if (!quote.complete || !quote.runnerWindow.complete) throw new Error("fixture");
    const withQuote = (value: unknown) => ({
      ...action,
      payload: {
        ...action.payload,
        corpAgendaInstallRiskProjectionJson: JSON.stringify(value),
      },
    });
    const incomplete = withQuote({
      schemaVersion: quote.schemaVersion,
      actionId: quote.actionId,
      agendaCardId: quote.agendaCardId,
      targetServerId: quote.targetServerId,
      stateVersion: quote.stateVersion,
      complete: false,
      reason: "invalid_action_binding",
    });
    expect(readCorpAgendaInstallFacts(input, incomplete).installed).toBeUndefined();
    expect(compareCorpAgendaInstallWindow(input, incomplete, 0)).toMatchObject({
      knowledge: "unknown",
      reason: "invalid_action_binding",
    });

    const pending = withQuote({
      ...quote,
      runnerWindow: { complete: false, reason: "pending_resolution" },
    });
    expect(readCorpAgendaInstallFacts(input, pending).installed?.instanceId).toBe(
      action.source,
    );
    expect(compareCorpAgendaInstallWindow(input, pending, 0)).toMatchObject({
      knowledge: "unknown",
      reason: "pending_resolution",
    });

    const later = quote.runnerWindow.projectedView.servers.find(
      (server) => server.id === quote.projectedServerId,
    )!;
    later.root = [];
    const missing = withQuote(quote);
    expect(readCorpAgendaInstallFacts(input, missing).installed).toBeDefined();
    expect(() =>
      assessCorpAgendaInstallProtection(
        input,
        missing,
        { creditBreakdown: [], hardClickReserve: 0 },
        { numerator: 0, denominator: 1 },
      ),
    ).toThrow(/engine_quote_contract_failed/);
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

  it("binds the native projection to its exact offer and emits the same filtered payload as JSON", () => {
    const game = agendaRiskFixture({ name: "risk-native-payload" });
    game.installIce();
    const input = game.input();
    const offer = input.legalActions.find(
      (action) => action.payload?.corpAgendaInstallRiskProjectionJson !== undefined,
    )!;
    const quote = quoteCorpAgendaInstallRisk(game.state, offer);
    if (!quote?.complete || !quote.runnerWindow.complete) throw Error("fixture");
    for (const view of [quote.projectedView, quote.runnerWindow.projectedView])
      Object.assign(view.opponent, { gripOrHq: [{ secret: "hidden-card" }] });

    const action = structuredClone(offer);
    delete action.payload!.corpAgendaInstallRiskProjectionJson;
    const actions = input.legalActions.map((a) => a === offer ? action : a);
    const frame = {
      ...input,
      legalActions: actions,
      playerView: { ...input.playerView, legalActions: actions },
    };
    const native = new Map([[action, quote]]);
    const clean = buildAiDecisionInputDto(frame, native);
    expect(JSON.stringify(clean)).not.toContain("hidden-card");
    expect(clean.legalActions.find((a) => a.actionId === offer.actionId)?.payload)
      .toStrictEqual(offer.payload);
    expect(() => buildAiDecisionInputDto(frame, new Map([
      [action, { ...quote, targetServerId: "r99" }],
    ]))).toThrow(/agenda-install risk quote binding/);

    action.payload!.corpAgendaInstallRiskProjectionJson = JSON.stringify(quote);
    expect(() => buildAiDecisionInputDto(frame, native)).toThrow(
      /agenda-install risk quote surface/,
    );
    expect(JSON.stringify(buildAiDecisionInputDto(frame))).toBe(JSON.stringify(clean));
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
