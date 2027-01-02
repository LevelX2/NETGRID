import { readCorpAgendaInstallRiskProjection } from "../corp/defense/agenda-install-risk-projection";
import { createMaestroQuote } from "../runtime/maestro-forecast";
import { readCorpActionRiskProjection } from "../corp/defense/corp-action-risk-projection";
import { compareCorpAgendaInstallWindow } from "../corp/score/score-agenda-window-comparison";
import { buildEngineDeck } from "@netgrid/decks";
import {
  createGameAfterSetup,
  buildMatchPlayerOffer,
  createCorpTurnForecast,
  getPlayerView,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { remoteCapacity } from "../corp/scoring-remote/scoring-remote-sites";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import {
  corp,
  diagnose,
  developmentPosition,
  passRunnerAndDraw,
  defendRun,
  runner,
  standardSnapshot,
} from "./meister-money-clicks.test-support";

function location(b: GameState, id: number) {
  return b.corp.hq.find((i) => b.cardInstances[i]!.definitionId === id)!;
}

function view(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: corp,
    profileId: "corp-maestro-v0.1-hard",
  });
}

function twoSites(swap: boolean, root?: number, agenda = false, cash = 14) {
  const opening = developmentPosition({
    cards: agenda ? [424] : [493],
    clicks: 1,
    cash,
    corrosion: true,
    multiAccess: false,
    remote: false,
  });
  const safe = swap ? "r1" : "r2",
    exposed = swap ? "r2" : "r1";
  const board = RealEngineFixtureBuilder.forState(opening)
    .withCorpIceOnServer("r1", swap ? 451 : 449)
    .withCorpIceOnServer("r2", swap ? 449 : 451);
  if (root)
    board.withCorpRemoteRoot(safe, root, 0, { faceup: true, rezzed: true });
  expect(validateGameState(opening).errors).toEqual([]);
  return { opening, safe, exposed };
}

it("keeps a deferred new site as a free, exposed install beside the preferred site", () => {
  const opening = developmentPosition({
    cards: [424, 405],
    clicks: 2,
    cash: 9,
    multiAccess: false,
  });
  opening.turnSerial = opening.corpDevelopment.turnSerial = 22;
  const first = diagnose(opening, "Maestro");
  const reversed = diagnose(opening, "Maestro", corp, true, false, true);
  expect(reversed.summary.choice).toBe(first.summary.choice);
  expect(reversed.summary.after).toEqual(first.summary.after);
  for (const { summary: s } of [first, reversed]) {
    const c = s.probe.search!.strategicChoice!;
    for (const source of opening.corp.hq) {
      const prices = ["new_remote", "r1"].map((site) => {
        const a = read(opening, "corp", "install_card", source, site);
        const row = c.actionReviews!.find((r) => r.action === a.actionId)!;
        expect(row.reason).toBe("priced");
        expect(row.slots).toHaveLength(1);
        const option = c.options[row.slots[0]!]!;
        if (site === "new_remote")
          expect(
            s.probe.discovered!.find((p) => p.actions.includes(a.actionId)),
          ).toMatchObject({ selection: { cut: "prepared_install" } });
        expect(option).toMatchObject({
          provider: "action",
          exposedInstall: {
            protected: false,
            reason: "corp_score_protection_required",
          },
          outlook: {
            stop: "turn_complete",
            after: { window: "measured", attack: { remote: 1 } },
          },
        });
        if (!("value" in row) || typeof row.value !== "number")
          throw Error("missing install price");
        return row.value;
      });
      // Corrosion gets through the existing Data Wall for free.
      expect(prices[0]).toBe(prices[1]);
    }
  }
  const install = read(
    opening,
    "corp",
    "install_card",
    location(opening, 424),
    "new_remote",
  );
  const placed = play(opening, install);
  expect(placed.corp.servers.find((s) => s.id === "r2")!.root).toContain(
    install.source,
  );
  expect(placed.corp.servers.find((s) => s.id === "r1")!.root).toEqual([]);
  verifyReplay(opening, play(placed, read(placed, "corp", "gain_credit")));
});

it.each([1, 2])(
  "prices a pending discard only at the measured end of the install line (%i clicks)",
  (clicks) => {
    const opening = developmentPosition({
      cards: [424, 405, 567, 529, 451, 582, 493],
      clicks,
      cash: 9,
      multiAccess: false,
    });
    opening.turnSerial = opening.corpDevelopment.turnSerial = 22;
    const source = location(opening, 424);
    const install = read(opening, "corp", "install_card", source, "new_remote");
    const { input, summary: s } = diagnose(opening, "Maestro");
    const c = s.probe.search!.strategicChoice!;
    const quote = readCorpAgendaInstallRiskProjection(
      input,
      input.legalActions.find((a) => a.actionId === install.actionId)!,
    );
    expect(quote).toMatchObject({
      complete: true,
      runnerWindow: { complete: false, reason: "pending_resolution" },
    });
    const row = c.actionReviews!.find((r) => r.action === install.actionId)!;
    expect(row.reason).toBe("priced");
    const selected = c.options[row.slots[0]!]!;
    expect(selected).toMatchObject({
      provider: "action",
      exposedInstall: {
        protected: false,
        reason:
          clicks === 1
            ? "corp_last_click_score_install_deferred"
            : "corp_score_protection_assessment_unknown",
      },
      outlook: {
        stop: "turn_complete",
        after: { window: "measured", hand: { size: 5, discards: 0 } },
      },
    });
    expect(selected.outlook!.steps).toHaveLength(clicks);
    expect(selected.outlook!.after.attack).toBeTruthy();
    // The occupied budget at the existing site is a separate refusal.
    const other = read(opening, "corp", "install_card", source, "r1");
    expect(
      s.probe.final!.find((p) => p.actions.includes(other.actionId)),
    ).toMatchObject({ disposition: "corp_score_protection_funding_gap" });
    expect(
      c.actionReviews!.find((r) => r.action === other.actionId),
    ).toMatchObject({ reason: "missing_project_quote" });
    if (clicks === 1) {
      const reply = createMaestroQuote(
        opening,
        input,
        corp,
      )({
        kind: "start",
        head: install.actionId,
      });
      expect(reply).toMatchObject({
        kind: "step",
        value: {
          known: true,
          runnerWindow: {
            complete: true,
            plannedDiscardCount: 1,
          },
        },
      });
    }
  },
);

it.each([undefined, 567, 529])(
  "separates retaining an upgrade from replacing an asset (%s)",
  (root) => {
    const { opening, safe } = twoSites(false, root, true);
    const input = view(opening);
    const current = buildAiDecisionInputDto(input).playerView;
    const gain = input.legalActions.find((a) => a.type === "gain_credit")!;
    const risk = readCorpActionRiskProjection(input, gain);
    if (!risk.complete) throw Error(risk.reason);
    // A plan-only fact must not change the payload of another legal action.
    expect(
      risk.projectedView.servers.find((s) => s.id === safe),
    ).not.toHaveProperty("corpAgendaRootPlacement");
    const actualStep = createCorpTurnForecast(opening, true).start(
      gain.actionId,
    );
    if (!actualStep.known) throw Error(actualStep.reason);
    expect(
      actualStep.view.servers.find((s) => s.id === safe),
    ).not.toHaveProperty("corpRemoteRezPlanning");
    const native = createCorpTurnForecast(opening, true).wait();
    if (!native.complete) throw Error(native.reason);
    const kind = root === 529 ? "replace" : "vacant";
    for (const board of [current, actualStep.view, native.projectedView]) {
      const target = board.servers.find((s) => s.id === safe)!;
      expect(remoteCapacity(board, target)).toBe(kind);
      expect(
        remoteCapacity(
          { ...board, stateVersion: board.stateVersion + 1 },
          target,
        ),
      ).toBe("unknown");
      expect(remoteCapacity(board, { ...target, id: "r1" })).toBe("unknown");
      const { corpAgendaRootPlacement: _quote, ...unquoted } = target;
      expect(remoteCapacity(board, unquoted)).toBe("unknown");
    }
    expect(
      getPlayerView(opening, "runner", {
        includeCorpRemotePlanning: true,
      }).servers.find((s) => s.id === safe)!.corpAgendaRootPlacement,
    ).toBeUndefined();
    expect(
      buildMatchPlayerOffer(
        getPlayerView(opening, "corp", { includeCorpRemotePlanning: true }),
      ).servers.find((s) => s.id === safe),
    ).not.toHaveProperty("corpAgendaRootPlacement");
    const prior = opening.corp.servers.find((s) => s.id === safe)!.root[0];
    const install = read(
      opening,
      "corp",
      "install_card",
      location(opening, 424),
      safe,
    );
    expect(install.payload?.rootReplacement).toBe(
      root === 529 ? "asset_to_agenda" : undefined,
    );
    const placed = play(opening, install);
    if (prior) {
      expect(placed.corp.archives.includes(prior)).toBe(root === 529);
      expect(
        placed.corp.servers.find((s) => s.id === safe)!.root.includes(prior),
      ).toBe(root !== 529);
    }
    verifyReplay(opening, placed);
  },
);

function drawFirst(root: GameState, def: number) {
  const deck = root.corp.rd;
  const n = deck.findIndex((i) => root.cardInstances[i]!.definitionId === def);
  expect(n).toBeGreaterThanOrEqual(0);
  [deck[0], deck[n]] = [deck[n]!, deck[0]!];
  return deck[0]!;
}

type Decision = ReturnType<typeof diagnose>;
function move({ summary: s }: Decision) {
  return s.legal.find((a) => a.id === s.choice)!;
}
function sites(step: Decision) {
  const p = step.summary.probe.sites;
  if (p?.gate !== "open") throw Error("Expected current remote assessment");
  return p;
}
function priced({ summary: s }: Decision) {
  const c = s.probe.search!.strategicChoice!;
  return validateCompetitionPriceReceipt(c).rows!.map((row) => ({
    move: s.legal.find((a) => a.id === c.bindings[row.index]!.action)!,
    row,
  }));
}

it.each([false, true])(
  "reuses the stopping site, regardless of site and offer order (swap %s)",
  (swap) => {
    for (const root of [undefined, 567]) {
      const { opening, safe, exposed } = twoSites(swap, root, false, 5);
      for (const bot of ["Maestro", "Oldboy"] as const) {
        const step = diagnose(opening, bot, corp, true, false, swap);
        const options = sites(step);
        expect(options).toMatchObject({
          target: safe,
          policy: "reuse",
          need: null,
        });
        expect(options.sites).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              server: safe,
              capacity: "vacant",
              placement: "reusable",
              maturity: expect.objectContaining({ fundedTargetReached: true }),
            }),
            expect.objectContaining({
              server: exposed,
              capacity: "vacant",
              placement: "reusable",
              maturity: expect.objectContaining({ fundedTargetReached: false }),
            }),
            expect.objectContaining({
              server: "new_remote",
              capacity: "new",
              placement: "new",
            }),
          ]),
        );
        expect(move(step).definition).toBe(493);
        if (bot === "Oldboy") continue;
        const lines = priced(step);
        const funded = lines.find((x) => x.move.definition === 493)!.row;
        expect(funded.fort).toMatchObject({
          status: "protected",
          site: safe,
          jointRez: 9,
          funds: 0,
          added: false,
        });
        expect(funded.fort).toMatchObject({
          alternatives: [
            {
              status: "unavailable",
              reason: "no_stop",
              binding: { site: exposed },
            },
          ],
        });
        expect(
          lines.find((x) => x.move.type === "gain_credit")!.row.fort?.status,
        ).toBe("unavailable");
      }
    }
  },
);

it.each([false, true])(
  "keeps the active grid when the agenda takes the free slot (swap %s)",
  (swap) => {
    const { opening, safe } = twoSites(swap, 567, true);
    const grid = opening.corp.servers.find((s) => s.id === safe)!.root[0]!;
    for (const bot of ["Maestro", "Oldboy"] as const) {
      const placed = diagnose(opening, bot, corp, true, false, swap);
      expect(move(placed)).toMatchObject({ definition: 424, target: safe });
      expect(
        placed.state.corp.servers.find((s) => s.id === safe)!.root,
      ).toEqual([grid, location(opening, 424)]);
      if (bot === "Maestro") {
        const waiting = priced(placed).find(
          (x) => x.move.type === "gain_credit",
        )!.row;
        expect(waiting.hold).toMatchObject({ site: { status: "protected" } });
      }
    }
  },
);

it.each([3, 14])(
  "carries a build through the actual site, budget and next draw (%i)",
  (cash) => {
    const start = developmentPosition({
      cards: [451],
      remote: false,
      clicks: 1,
      cash,
      multiAccess: false,
    });
    const top = drawFirst(start, cash === 3 ? 493 : 424);
    releaseAiMatchRuntime(start.matchId);
    try {
      const twin = structuredClone(start);
      drawFirst(twin, 493);
      const same =
        cash === 14
          ? diagnose(twin, "Maestro", corp, true, false, true)
          : undefined;
      const old = diagnose(start, "Oldboy");
      expect(move(old)).toMatchObject({
        definition: 451,
        target: cash === 3 ? "new_remote" : "hq",
      });
      const build = diagnose(start, "Maestro", corp, true, true);
      expect(sites(build)).toMatchObject({
        target: "new_remote",
        capability: "improve_remote_protection_path",
      });
      expect(build.summary.owner).toBe("corp.defend_servers");
      expect(move(build)).toMatchObject({
        definition: 451,
        target: "new_remote",
      });
      const remote = build.state.corp.servers.find((s) =>
        s.ice.includes(location(start, 451)),
      )!;
      expect(remote.id).toBe("r1");
      if (cash === 14) {
        if (!same) throw Error("Missing observation control");
        expect(move(same)).toEqual(move(build));
        expect(
          priced(same).find((x) => x.move.target === "new_remote")!.row.fort,
        ).toEqual(
          priced(build).find((x) => x.move.target === "new_remote")!.row.fort,
        );
        const bought = priced(build).find(
          (x) => x.move.target === "new_remote",
        )!.row.fort;
        expect(bought).toMatchObject({
          status: "protected",
          site: remote.id,
          added: true,
          jointRez: 9,
          funds: 5,
          earlier: expect.any(Number),
        });
        if (bought?.status === "protected")
          expect(bought.earlier).toBeGreaterThan(0);
      }
      const wait = diagnose(build.state, "Maestro", corp, true, true);
      expect(sites(wait)).toMatchObject({
        target: remote.id,
        policy: "retained",
        cadenceOpen: false,
        need: null,
      });
      const next = passRunnerAndDraw(wait.state);
      const step = diagnose(next, "Maestro", corp, true, true);
      expect(sites(step).target).toBe(remote.id);
      if (cash === 3) {
        expect(sites(step).capability).toBe("credits");
        expect(
          sites(step).sites.find((s) => s.server === remote.id)?.maturity,
        ).toMatchObject({ minimumRezFundingGap: 1 });
        expect(step.summary.owner).toBe("corp.economy");
        expect(step.state.corp.credits).toBe(4);
        const funded = diagnose(step.state, "Maestro", corp, true, true);
        expect(sites(funded)).toMatchObject({ target: remote.id, need: null });
        expect(
          sites(funded).sites.find((s) => s.server === remote.id)?.maturity,
        ).toMatchObject({ minimumRezFundingGap: 0 });
        verifyReplay(start, funded.state);
      } else {
        expect(step.summary.owner).toBe("corp.score_agenda");
        expect(move(step)).toMatchObject({
          source: top,
          type: "install_card",
          target: remote.id,
        });
        expect(
          step.state.corp.servers.find((s) => s.id === remote.id)!.root,
        ).toContain(top);
        verifyReplay(start, step.state);
      }
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

function customPosition(extra: number) {
  const snapshot = standardSnapshot("standard_corp_ivory_bastion", extra);
  const initial = createGameAfterSetup({
    matchId: "meister-sites",
    seed: "meister-E",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  initial.traceRulesProfile = "modern_open";
  const state = play(initial, read(initial, "corp", "mandatory_draw"));
  state.turnSerial = state.corpDevelopment.turnSerial = 8;
  state.corp.clicks = 3;
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(14)
    .withRunnerCredits(7)
    .withCorpIceOnServer("hq", 457)
    .withRezzedCorpIceOnServer("rd", 442)
    .withCorpIceOnServer("r1", 449)
    .withCorpIceOnServer("r2", 451)
    .withRunnerProgramInstalled(141)
    .withCorpCardInHq(extra)
    .withCorpCardInHq(493);
  state.runner.memoryUsed = 1;
  expect(validateGameState(state).errors).toEqual([]);
  return { state, snapshot };
}

it("uses the second slot granted by an installed capacity modifier", () => {
  const { state, snapshot } = customPosition(573);
  RealEngineFixtureBuilder.forState(state)
    .withCorpRemoteRoot("r2", 573)
    .withCorpRemoteRoot("r2", 529, 0, { faceup: true, rezzed: true })
    .withCorpCardInHq(424);
  expect(validateGameState(state).errors).toEqual([]);
  const before = state.corp.servers.find((s) => s.id === "r2")!.root;
  expect(before).toHaveLength(2);
  const current = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: snapshot,
    profileId: "corp-maestro-v0.1-hard",
  }).playerView;
  expect(
    remoteCapacity(current, current.servers.find((s) => s.id === "r2")!),
  ).toBe("vacant");
  const agenda = location(state, 424);
  const cmd = read(state, "corp", "install_card", agenda, "r2");
  expect(cmd.payload?.rootReplacement).toBeUndefined();
  const next = play(state, cmd);
  expect(next.corp.servers.find((s) => s.id === "r2")!.root).toEqual([
    ...before,
    agenda,
  ]);
  verifyReplay(state, next);
});

it.each([false, true])(
  "releases the reserved fort after a controlled ambush install (second receipt %s)",
  (secondReceipt) => {
    const { state, snapshot } = customPosition(557);
    if (secondReceipt)
      RealEngineFixtureBuilder.forState(state).withCorpCardInHq(502);
    releaseAiMatchRuntime(state.matchId);
    try {
      const start = diagnose(state, "Maestro", snapshot, true, true);
      expect(sites(start)).toMatchObject({
        target: "r2",
        policy: "reuse",
        need: null,
      });
      expect(move(start).definition).toBe(493);
      const trap = location(state, 557);
      const occupied = play(
        start.state,
        read(start.state, "corp", "install_card", trap, "r2"),
      );
      const next = diagnose(occupied, "Maestro", snapshot, true, true);
      const replan = sites(next);
      expect(replan).toMatchObject({
        target: "new_remote",
        policy: "new",
        capability: "improve_remote_protection_path",
      });
      expect(replan.sites.find((s) => s.server === "r2")).toMatchObject({
        capacity: "replace",
        placement: "occupied",
        retained: false,
        maturity: null,
      });
      // Revealing the trap is a conditional branch. With only one measured
      // ending the planner has no pair to price. A second cash route restores
      // the comparison and must report the same occupied scoring slot.
      const choice = next.summary.probe.search!.strategicChoice!;
      const activation = read(occupied, "corp", "rez_card", trap);
      expect(
        choice.actionReviews!.find((r) => r.action === activation.actionId),
      ).toMatchObject({ reason: "conditional_access" });
      const index = choice.bindings.findIndex(
        (b) => b.action === activation.actionId,
      );
      expect(choice.options[index]!.outlook!.after.ambush).toMatchObject([
        {
          change: "activation",
          revealedBy: "public_rez",
          occupiesSlot: true,
          withoutAccess: { payment: 0 },
          onAccess: { payment: 4, tags: 1, damage: { amount: 3 } },
        },
      ]);
      if (!secondReceipt) {
        expect(validateCompetitionPriceReceipt(choice).rows).toBeNull();
        expect(choice.competition?.reason).toBe("conditional_access");
        expect(move(next).type).toBe("gain_credit");
      } else {
        const rows = priced(next);
        expect(rows.map((x) => x.move.type).sort()).toEqual([
          "gain_credit",
          "play_operation",
        ]);
        for (const { row } of rows)
          expect(row.fort).toMatchObject({
            status: "unavailable",
            alternatives: [
              {
                reason: "occupied",
                binding: {
                  site: "r2",
                  capacity: "replace",
                  root: [{ source: trap, active: false }],
                },
              },
            ],
          });
      }
      verifyReplay(state, next.state);
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  },
);

it("shares the remote investment budget between a new and a reusable fort", () => {
  const opening = developmentPosition({
    cards: [451, 444],
    clicks: 2,
    cash: 16,
    corrosion: true,
    multiAccess: false,
  });
  const result = diagnose(opening, "Maestro", corp, true);
  expect(sites(result).sites.find((s) => s.server === "r1")).toMatchObject({
    capacity: "vacant",
    placement: "reusable",
  });
  const choice = result.summary.probe.search!.strategicChoice!;
  const remote = choice.options.filter((o) => o.role === "remote");
  expect(remote.map((o) => o.site)).toEqual(
    expect.arrayContaining(["new", "remote"]),
  );
  expect(
    remote.some(
      (o) =>
        o.site === "remote" &&
        o.outlook!.review!.refused.some(
          (r) =>
            r.reason === "remote_investment_used" &&
            r.type === "install_card" &&
            r.depth === 2,
        ),
    ),
  ).toBe(true);
  for (const o of remote)
    expect(
      o.outlook!.steps.filter((s) => s.type === "install_card"),
    ).toHaveLength(1);
  verifyReplay(opening, result.state);
});

it("keeps the active asset occupied until there is an actual agenda to install", () => {
  const { opening, safe } = twoSites(false, 529, false);
  for (const bot of ["Maestro", "Oldboy"] as const) {
    const start = diagnose(opening, bot);
    const options = sites(start);
    expect(options.sites.find((s) => s.server === safe)).toMatchObject({
      capacity: "replace",
      placement: "occupied",
      maturity: null,
    });
    expect(options).toMatchObject({
      target: "new_remote",
      capability: "improve_remote_protection_path",
    });
  }
  const { opening: ready } = twoSites(false, 529, true);
  const old = diagnose(ready, "Oldboy");
  expect(old.summary.owner).toBe("corp.defend_servers");
  expect(move(old).type).toBe("draw_card");
  expect(move(diagnose(ready, "Maestro"))).toMatchObject({
    definition: 424,
    target: safe,
  });
});

it.each([false, true])(
  "compares the real replacement cost (swap %s)",
  (swap) => {
    for (const cash of [8, 9]) {
      const { opening, safe, exposed } = twoSites(swap, 529, true, cash);
      const placed = diagnose(opening, "Maestro", corp, true, false, swap);

      const c = placed.summary.probe.search!.strategicChoice!;
      const id = read(
        opening,
        "corp",
        "install_card",
        location(opening, 424),
        safe,
      ).actionId;
      const f = opening.corp.servers.find((s) => s.id === safe)!;
      expect(c.actionReviews?.find((r) => r.action === id)).toMatchObject({
        reason: cash === 8 ? "unpriced_asset_loss" : "priced",
        exchange: { server: safe, active: true, displaced: f.root[0] },
      });
      const command = placed.input.legalActions.find((a) => a.actionId === id)!;
      const proof = compareCorpAgendaInstallWindow(
        placed.input,
        command,
        0,
        "second_turn_install",
      );
      expect(proof).toMatchObject(
        cash === 8
          ? {
              knowledge: "unknown",
              reason: "agenda_install:joint_defense_and_score_budget_unfunded",
            }
          : {
              knowledge: "known",
              reservedScoreCredits: 5,
              after: { jointRezCredits: 4 },
            },
      );
      const prices = priced(placed);
      expect(
        prices.find((x) => x.move.target === exposed)!.row.schedule,
      ).toMatchObject({ kind: "second", access: 1 });
      const funded = prices.find((x) => x.move.target === safe);
      const wall = (s: GameState) =>
        view(s).playerView.servers.find((r) => r.id === "hq")!.ice[0]!
          .effectiveRezCostQuote;
      expect(wall(opening)).toMatchObject({ complete: true, finalCredits: 3 });
      if (cash === 8) {
        expect(funded).toBeUndefined();
        // Both open sites price the same agenda. Only the bound project
        // competes with the draw, even when the offer order is reversed.
        const existing = prices.find((x) => x.move.target === exposed)!.row;
        const built = prices.find((x) => x.move.target === "new_remote")!.row;
        expect(existing.contested).toMatchObject({
          funded: true,
          theftWins: false,
        });
        expect(built.sameAgendaProject).toBe(existing.index);
        expect(built.total).toBe(existing.total);
        expect(built.schedule).toMatchObject({ kind: "second", access: 1 });
        expect(built.attack).toEqual(existing.attack);
        expect(c.bindings[c.reference]!.action).toBe(
          read(opening, "corp", "draw_card").actionId,
        );
        const draw =
          c.competition && "drawReview" in c.competition
            ? c.competition.drawReview?.draws.find(
                (d) => d.index === c.reference,
              )?.best
            : undefined;
        expect(existing.total).toBeGreaterThan(draw!.estimate.value);
        expect(existing.attack.exposure).toBeLessThanOrEqual(
          draw!.estimate.exposed,
        );
        expect(existing.attack.maximum).toBeLessThanOrEqual(
          draw!.terms.held!.points,
        );
        expect(c.competition).toMatchObject({
          reason: "change",
          leaders: [existing.index],
        });
        expect(move(placed)).toMatchObject({
          type: "install_card",
          definition: 424,
          target: exposed,
        });
        expect(placed.state.corp.archives).not.toContain(f.root[0]);
        verifyReplay(opening, placed.state);
        // This controlled line remains legal, but is one credit short after the run.
        const forced = play(
          opening,
          read(opening, "corp", "install_card", location(opening, 424), safe),
        );
        const wait = play(forced, read(forced, "corp", "end_turn"));
        const attack = play(
          wait,
          read(wait, "runner", "start_run", undefined, safe),
        );
        const paid = play(attack, read(attack, "corp", "rez_ice", f.ice[0]!));
        expect(paid.corp.credits).toBe(4);
        verifyReplay(opening, paid);
        continue;
      }
      expect(funded?.row.schedule).toMatchObject({
        kind: "second",
        jointRez: 4,
        free: 5,
        access: 0,
      });
      expect(move(placed)).toMatchObject({ definition: 424, target: safe });
      expect(wall(placed.state)).toMatchObject({
        complete: true,
        finalCredits: 5,
      });
      expect(placed.state.corp.archives).toContain(f.root[0]);
      const end = play(placed.state, read(placed.state, "corp", "end_turn"));
      const run = play(end, read(end, "runner", "start_run", undefined, safe));
      const defended = defendRun(run, f.ice[0]!);
      expect(defended.corp.credits).toBe(5);
      // After the actual rez choice, hold the Runner response fixed and test the schedule.
      let next = defended;
      const agenda = location(opening, 424);
      for (const n of [3, 2]) {
        next = passRunnerAndDraw(next);
        for (let i = 0; i < n; i++)
          next = play(next, read(next, "corp", "advance_card", agenda));
        if (n === 3) next = play(next, read(next, "corp", "end_turn"));
      }
      next = play(next, read(next, "corp", "score_agenda", agenda));
      expect(next.corp.scoreArea).toContain(agenda);
      verifyReplay(opening, next);
    }
  },
);
