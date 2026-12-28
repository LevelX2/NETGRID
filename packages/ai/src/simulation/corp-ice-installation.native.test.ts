import { expect, it } from "vitest";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import { explainIceInstallation } from "./corp-ice-installation";
import { explainIncome, explainIncomeChecks, explainInvestments } from "./corp-economy-routes";
import { explainPriorities } from "./corp-priority-explanation";
import { explainIceRoutes } from "./corp-ice-routes";

function ivory(maestro: boolean) {
  const seed = "meister-observation-ivory-20261226-01";
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    seed,
    matchId: "meister-dev-A0-1",
    simulationRngSeed: seed + "-rng",
    replayPolicy: "always",
    maxActions: maestro ? 137 : 172,
    agendaPointsToWin: 7,
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    rulesFormatId: "unlimited",
    deckSnapshots: {
      corp: standardSnapshot("standard_corp_ivory_bastion"),
      runner: standardSnapshot("standard_runner_rd_express"),
    },
    corpDecisionDetails: true,
    corpStrategyCapture: (batch) => batches.push(batch),
    ...(maestro ? { corpOrderTrial: maestroPlanCompetition } : {}),
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(batches).toHaveLength(1);
  return batches[0]!;
}

function checkDraw(batch: CorpStrategyBatch) {
  const opening = batch.windows.find((w) => w.index === 3)!;
  const applied = batch.study.agendaWindows.find((w) => w.actionIndex === 3)!;
  const { iceInstall: saved, ...without } = opening;
  const receipt = saved!;
  const read = (iceInstall: typeof receipt) =>
    explainIceInstallation({ ...without, iceInstall }, applied);
  expect(read(receipt)).toMatchObject({
    recommendation: { card: "Data Wall 2.0", site: "hq" },
    command: {
      card: "Data Wall 2.0",
      site: "rd",
      cost: { credits: 0, clicks: 1 },
    },
    draw: { action: applied.actionId, target: "rd", version: 3 },
    installed: "rd",
  });
  expect(() => explainIceInstallation(without, applied)).toThrow("ice_receipt");
  expect(() => read({ ...receipt, source: "other" })).toThrow("ice_receipt");
  expect(() => read({ ...receipt, installed: "hq" })).toThrow("ice_location");
  // A command alone cannot certify the card's presence on the board.
  expect(read({ ...receipt, installed: null })?.installed).toBeNull();
  const draw = receipt.draw!;
  for (const swap of [
    null,
    { ...draw, target: "hq" },
    { ...draw, action: opening.comparison!.winner.actionId },
    { ...draw, version: 2 },
    { ...draw, step: "other" },
  ])
    expect(() => read({ ...receipt, draw: swap })).toThrow("ice_draw");
  const frame = structuredClone(opening);
  frame.domain!.resources.steps.find((s) => s.actionId === draw.action)!.fort =
    "hq";
  expect(() => explainIceInstallation(frame, applied)).toThrow("ice_target");
  const missing = structuredClone(opening);
  missing.domain!.search.heads = missing.domain!.search.heads.filter(
    (h) => h.candidate !== missing.comparison!.winner.candidate,
  );
  expect(() => explainIceRoutes(missing, applied)).toThrow("ice_head");
  const swapped = structuredClone(opening);
  const pair = swapped.domain!.band.placement!.ranked;
  pair[1]!.exact!.service = pair[0]!.exact!.service;
  expect(() => explainIceRoutes(swapped, applied)).toThrow("ice_ranking");
  const incomplete = structuredClone(opening);
  const ranked = incomplete.domain!.band.placement!.ranked;
  ranked.pop();
  expect(() => explainIceRoutes(incomplete, applied)).toThrow("ice_ranking");
  ranked.push(ranked[0]!);
  expect(() => explainIceRoutes(incomplete, applied)).toThrow("ice_ranking");
}

function checkOrigins(batch: CorpStrategyBatch, index: number) {
  const frame = batch.windows.find((w) => w.index === index)!;
  const applied = batch.study.agendaWindows.find(
    (w) => w.actionIndex === index,
  )!;
  const corrupt = (edit: (copy: typeof frame) => void, cause: string) => {
    const copy = structuredClone(frame);
    edit(copy);
    expect(() => explainIceRoutes(copy, applied)).toThrow("ice_" + cause);
  };
  const installed = (w: typeof frame) =>
    w.domain!.resources.installations.find(
      (a) => a.actionId === applied.actionId,
    )!;
  corrupt((w) => installed(w).version++, "assessment");
  corrupt((w) => {
    installed(w).source = "other";
  }, "assessment");
  corrupt((w) => {
    const step = installed(w);
    step.fort = step.fort === "hq" ? "rd" : "hq";
  }, "assessment");
  corrupt((w) => w.domain!.resources.installations.push(installed(w)), "assessment");
  corrupt((w) => {
    const x = w.domain!.exclusions.find(
      (a) => a.actionId === applied.actionId,
    )!;
    if (x.reason === "no_install_projection" && x.staging.status === "offered")
      x.staging.service = "other";
  }, "staging");
  corrupt((w) => {
    const x = w.domain!.exclusions.find(
      (a) => a.actionId === applied.actionId,
    )!;
    if (x.reason === "no_install_projection" && x.staging.status === "offered")
      x.staging.budget = { ...x.staging.budget, gap: 0 };
  }, "staging");
  corrupt((w) => {
    w.planOffers!.trace.find(
      (p, j) =>
        p.defenseService !== undefined &&
        w.planOffers!.bindings[j]!.actionId === applied.actionId,
    )!.defenseService = -1;
  }, "order");
  corrupt((w) => {
    w.planOffers!.trace.find(
      (p, j) =>
        p.defenseService !== undefined &&
        w.planOffers!.bindings[j]!.actionId === applied.actionId,
    )!.stage = "central_scan";
  }, "order");
  corrupt((w) => {
    w.domain!.band.actions = [];
  }, "admission");
  corrupt((w) => {
    w.domain!.search.heads.find((h) => h.actionId === applied.actionId)!.need =
      "other";
  }, "head");
}

it.each([false, true])(
  "separates the actual ICE placement from both a recommendation and an earlier rejection (Maestro %s)",
  (maestro) => {
    const batch = ivory(maestro);
    checkDraw(batch);
    const windows = explainCorpDecisions(batch);
    const later = windows.find(w => w.investments.some(
      i => i.check.deferredStart && i.check.installation?.status === "unpayable",
    ))!;
    const original = batch.windows.find(w => w.index === later.index)!;
    const receiptWindow = batch.study.agendaWindows.find(w => w.actionIndex === later.index)!;
    for (const change of ["price", "missing", "net", "gap"]) {
      const copy = structuredClone(original);
      const check = copy.domain!.resources.campaigns.find(
        c => c.deferredStart && c.installation?.status === "unpayable",
      )!;
      expect(check.deferredStart).toMatchObject({
        futureRezCredits: 6, conditionalNetCredits: 1,
      });
      if (change === "price") check.deferredStart!.futureRezCredits++;
      if (change === "missing") delete check.deferredStart;
      if (change === "net") check.deferredStart!.conditionalNetCredits++;
      if (change === "gap") check.deferredStart!.futureRezFundingGap = 0;
      expect(() => explainInvestments(copy, receiptWindow)).toThrow("investment_binding");
    }
    expect(windows[0]!.priorities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          priority: "P3",
          cause: expect.objectContaining({
            category: "urgency",
            reason: "material",
          }),
        }),
      ]),
    );
    if (maestro) {
      const row = structuredClone(batch.windows.find((w) => w.index === 52)!);
      const applied = batch.study.agendaWindows.find(
        (a) => a.actionIndex === 52,
      )!;
      const read = () => explainPriorities(row, applied);
      expect(read()).toMatchObject([
        {
          beneficiary: "corp.score_agenda",
          executor: "corp.economy",
          executed: true,
          cause: { category: "urgency", reason: "hq_exposure", fort: "r1" },
        },
      ]);
      const h = row.observation!.heads.find(
        (h) => h.stage === "submitted" && h.priority === "P3",
      )!;
      const source = row.domain!.search.heads.find(
        (s) => s.candidate === h.candidate,
      )!;
      const funding = row.domain!.admission.plans.find(
        (p) => p.plan === h.plan,
      )!;
      source.parent = "other";
      expect(read).toThrow("root_binding");
      source.parent = h.root;
      const key = funding.key;
      funding.key = "other";
      expect(read).toThrow("root_binding");
      funding.key = key;
      h.need = "other";
      expect(read).toThrow("head_binding");
      expect(windows.find((w) => w.index === 79)!.priorities).toMatchObject([
        {
          beneficiary: "corp.defend_servers",
          executor: "corp.economy",
          priority: "P2",
          cause: { category: "loss", reason: "terminal_central", fort: "hq" },
        },
      ]);
    }
    const opening = structuredClone(batch.windows.find((w) => w.index === 3)!);
    const step = opening.domain!.resources.steps.find(
      (s) => s.type === "play_operation" && s.conversion,
    )!;
    const receipt = batch.study.agendaWindows.find((w) => w.actionIndex === 3)!;
    const checks = opening.domain!.resources;
    checks.refusals.push({
      action: step.actionId,
      kind: "play_operation",
      source: step.source,
      version: receipt.stateVersion,
      reason: "low_yield",
    });
    // The operation has an actual offer. A rejected standalone route is inconsistent.
    expect(() => explainIncomeChecks(opening, receipt)).toThrow(
      "conversion_binding",
    );
    checks.refusals.pop();
    checks.payment = {
      free: 0,
      restricted: 3,
      due: 1,
      version: receipt.stateVersion,
    };
    expect(() => explainIncomeChecks(opening, receipt)).toThrow(
      "payment_balance",
    );
    const stage = maestro ? 50 : 56;
    const observed = batch.windows.find((w) => w.index === stage)!;
    const verified = batch.study.agendaWindows.find(
      (w) => w.actionIndex === stage,
    )!;
    for (const change of [
      "source",
      "site",
      "version",
      "need",
      "missing",
      "parent",
    ]) {
      const bad = structuredClone(observed);
      const x = bad.domain!.exclusions.find(
        (e) => e.reason === "no_install_projection" && e.remote,
      );
      if (x?.reason !== "no_install_projection" || !x.remote)
        throw Error("missing_remote");
      const need = x.remote.need;
      if (change === "source") x.remote.source = "other";
      if (change === "site") x.remote.need = { ...need, targetServerId: "rd" };
      if (change === "version")
        x.remote.need = {
          ...need,
          observedAtStateVersion: verified.stateVersion + 1,
        };
      if (change === "need") x.remote.need = { ...need, needId: "other" };
      if (change === "missing") delete x.remote;
      else if (change === "parent")
        x.remote.parent = maestro ? "remote" : "liquidity";
      expect(() => explainIceRoutes(bad, verified)).toThrow("ice_remote_need");
    }
    const index = maestro ? 52 : 45;
    const shared = windows.find((w) => w.index === index)!;
    const row = shared.income.find(
      (v) => v.action === shared.execution.action,
    )!;
    expect(row.otherOrder).toBe(true);
    expect(row.order.heads).toMatchObject([{ executed: false }]);
    const frame = batch.windows.find((w) => w.index === index)!;
    const applied = batch.study.agendaWindows.find(
      (w) => w.actionIndex === index,
    )!;
    if (!maestro) {
      // No preparation for this request. A real offer from a different
      // window must not be presented as a service for the fort.
      const bad = structuredClone(observed);
      const x = bad.domain!.exclusions.find(
        (a) => a.reason === "no_install_projection" && a.remote,
      );
      const offer = batch.windows
        .flatMap((w) => w.domain?.exclusions ?? [])
        .find(
          (a) =>
            a.reason === "no_install_projection" &&
            a.staging.status === "offered",
        );
      if (
        x?.reason !== "no_install_projection" ||
        x.remote?.parent !== "remote" ||
        offer?.reason !== "no_install_projection"
      )
        throw Error("missing_fixture");
      x.staging = offer.staging;
      expect(() => explainIceRoutes(bad, verified)).toThrow("ice_remote_need");
    }
    for (const corrupt of [
      "funding",
      "balance",
      "source",
      "proposal",
      "stage",
      "kind",
      "target",
      "remaining",
    ]) {
      const copy = structuredClone(frame);
      const head = copy.domain!.search.heads.find(
        (h) => h.candidate === row.order.heads[0]!.candidate,
      )!;
      if (corrupt === "funding")
        head.fundingOrder = { ...head.fundingOrder!, funding: "wrong" };
      if (corrupt === "balance")
        head.fundingOrder = { ...head.fundingOrder!, balance: 0 };
      if (
        corrupt === "kind" ||
        corrupt === "target" ||
        corrupt === "remaining"
      ) {
        const f = head.fundingOrder!;
        if (f.kind === "remaining_capacity") {
          if (corrupt !== "kind") continue;
          head.fundingOrder = {
            ...f,
            kind: "liquidity",
            target: 9,
            remaining: 9 - f.balance,
          };
        } else if (f.kind === "liquidity") {
          head.fundingOrder =
            corrupt === "kind"
              ? {
                  kind: "remaining_capacity",
                  funding: f.funding,
                  gain: f.gain,
                  balance: f.balance,
                }
              : { ...f, [corrupt]: f[corrupt] + 1 };
        } else throw Error("expected a basic funding receipt");
      }
      if (corrupt === "source")
        copy.observation!.legal.find((a) => a.action === row.action)!.source =
          "other";
      if (corrupt === "proposal")
        copy.planOffers!.bindings[row.order.proposal]!.project = "wrong";
      if (corrupt === "stage")
        copy.planOffers!.trace[row.order.proposal]!.stage = "central_scan";
      expect(() => explainIncome(copy, applied)).toThrow(
        corrupt === "source" || corrupt === "proposal" || corrupt === "stage"
          ? "income_binding"
          : "economy_receipt",
      );
    }
    const central = maestro ? "hq" : "rd";
    const other = maestro ? "rd" : "hq";
    const prep = windows.find(w =>
      w.defense?.installation?.command.card === (maestro ? "Wall of Static" : "Rock Is Strong") &&
      w.defense.installation.installed === central,
    )!;
    const ice = prep.defense!.installation!;
    expect(prep.execution.selection).toBe("direct");
    expect(ice.command).toMatchObject({
      action: prep.execution.action,
      site: central,
      card: maestro ? "Wall of Static" : "Rock Is Strong",
      cost: { credits: 2, clicks: 1 },
    });
    expect(ice.recommendation).toEqual(ice.command);
    expect(ice.installed).toBe(central);
    expect(ice.draw).toBeNull();
    checkOrigins(batch, prep.index);
    const d = prep.defense!;
    const place = (site: string) =>
      d.routes.find(
        (r) =>
          r.command.source === ice.command.source && r.command.site === site,
      )!;
    const issue = (site: string) =>
      d.excluded.find((e) => e.actionId === place(site).command.action);
    expect(place(central)).toMatchObject({
      initial: { status: "effect_missing" },
      assessment: { status: "effect_missing" },
      orders: [
        {
          eligible: true,
          retained: true,
          materialized: true,
          heads: [{ recommended: true, searched: true, priority: "P2" }],
        },
      ],
    });
    expect(issue(central)).toMatchObject({
      reason: "no_install_projection",
      staging: {
        status: "offered",
        pressure: "terminal",
        budget: {
          install: 2,
          remaining: maestro ? 0 : 4,
          rez: maestro ? 3 : 6,
          gap: maestro ? 3 : 2,
          clicksLeft: 1,
        },
      },
    });
    expect(place(other).assessment?.status).toBe("effect_missing");
    if (maestro) {
      expect(place("rd").orders).toMatchObject([
        { eligible: true, retained: false, materialized: false, heads: [] },
      ]);
      expect(d.band.placement).toEqual({
        basis: "support",
        ranked: [
          { action: place("hq").command.action, value: 18 },
          { action: place("rd").command.action, value: 18 },
        ],
        selected: [ice.command.action],
      });
      expect(issue("rd")).toMatchObject({
        staging: { status: "offered", budget: { gap: 3 } },
      });
    } else {
      expect(issue("hq")).toMatchObject({
        staging: {
          status: "offered",
          pressure: "terminal",
          budget: { gap: 2, rez: 6 },
        },
      });
      expect(place("hq").orders).toMatchObject([
        { eligible: false, retained: false, materialized: false, heads: [] },
      ]);
      expect(d.band.placement?.selected).toEqual([ice.command.action]);
    }
    const rows = prep.proposals.filter(
      (p) =>
        p.purpose.module === "corp.defend_servers" &&
        p.binding.actionId === ice.command.action,
    );
    expect(rows.map((p) => [p.stage, p.outcome, p.reason])).toEqual([
      [
        "central_scan",
        "removed",
        "corp_ice_install_cannot_reduce_engine_certified_zero_access_probability",
      ],
      ["defense_service", "retained", "generic"],
    ]);
    if (maestro) {
      const ordered = batch.windows.find((w) => w.index === prep.index)!;
      const swapped = structuredClone(ordered);
      swapped.domain!.band.placement!.ranked.reverse();
      expect(() =>
        explainIceRoutes(
          swapped,
          batch.study.agendaWindows.find((w) => w.actionIndex === prep.index)!,
        ),
      ).toThrow("ice_ranking");
      const foreign = structuredClone(ordered);
      foreign.domain!.band.placement!.ranked[1]!.action =
        place("r1").command.action;
      expect(() =>
        explainIceRoutes(
          foreign,
          batch.study.agendaWindows.find((w) => w.actionIndex === prep.index)!,
        ),
      ).toThrow("ice_ranking");
      const funding = windows.find((x) => x.index === 135)!.defense!;
      const route = funding.routes.find(
        (r) => r.assessment?.status === "funding_only",
      )!;
      expect(route).toMatchObject({
        command: { site: "rd" },
        assessment: { rezGap: 3 },
        orders: [{ retained: true, materialized: false, heads: [] }],
      });
      expect(funding.installation).toBeNull();
      const frame = structuredClone(
        batch.windows.find((w) => w.index === 135)!,
      );
      const applied = batch.study.agendaWindows.find(
        (w) => w.actionIndex === 135,
      )!;
      frame.domain!.resources.services.find(
        (s) => s.id === route.orders[0]!.id,
      )!.actions = [];
      expect(() => explainIceRoutes(frame, applied)).toThrow("ice_order");
    } else {
      expect(
        windows.find((w) => w.index === 25)!.defense!.installation,
      ).toMatchObject({
        command: { site: "new_remote", card: "Data Wall" },
        installed: "r1",
      });
      const order = windows
        .find((w) => w.index === 25)!
        .defense!.routes.find(
          (r) =>
            r.command.site === "new_remote" && r.command.card === "Data Wall",
        )!.orders;
      expect(order).toHaveLength(1);
      expect(order[0]!.heads).toHaveLength(2);
      expect(order[0]!.heads.filter((h) => h.recommended)).toHaveLength(1);
      const frame = batch.windows.find((w) => w.index === 25)!;
      const applied = batch.study.agendaWindows.find(
        (w) => w.actionIndex === 25,
      )!;
      expect(() =>
        explainIceInstallation(
          {
            ...frame,
            iceInstall: { ...frame.iceInstall!, installed: "r2" },
          },
          applied,
        ),
      ).toThrow("ice_location");
      const duplicate = structuredClone(frame);
      duplicate.domain!.search.heads.push(duplicate.comparison!.winner);
      expect(() => explainIceRoutes(duplicate, applied)).toThrow("ice_head");
    }
  },
  120_000,
);
