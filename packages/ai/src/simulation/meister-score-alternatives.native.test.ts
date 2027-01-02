import { hashState, validateGameState } from "@netgrid/engine";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  chooseRunDefense,
  diagnose,
  developmentPosition,
  retainHandStock,
} from "./meister-money-clicks.test-support";

it.each([false, true])(
  "rechecks both agenda copies at the actual third click after two free receipts (reverse %s)",
  (reverse) => {
    const root = developmentPosition({
      cards: reverse ? [405, 424] : [424, 405],
      clicks: 3,
      cash: 10,
    });
    const old = diagnose(root, "Oldboy", corp, true, false, reverse);
    expect(old.summary.choice).toBe(read(root, "corp", "draw_card").actionId);
    const first = diagnose(root, "Maestro", corp, true, false, reverse);
    const choice = first.summary.probe.search!.strategicChoice!;
    const opening = validateCompetitionPriceReceipt(choice).rows!;
    const agenda = root.corp.hq.find(
      (id) => root.cardInstances[id]!.definitionId === 424,
    )!;
    // Maestro actually installs immediately. Two receipts below are a
    // controlled alternative and must not inherit that score commitment.
    expect(first.summary.choice).toBe(
      read(root, "corp", "install_card", agenda, "r1").actionId,
    );
    expect(first.state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
      agenda,
    );
    expect(
      opening.find((row) => row.index === choice.selected)?.schedule,
    ).toMatchObject({
      points: 3,
      advance: 3,
      kind: "next",
    });
    const credit = read(root, "corp", "gain_credit");
    const pending = first.summary.observation!.previews.filter(
      (p) =>
        p.path.join("/") === "gain_credit/gain_credit/install_card" &&
        p.followUps[1]?.server === "r1" &&
        choice.bindings[p.option]?.action === credit.actionId,
    );
    expect(pending).toHaveLength(2);
    expect(pending.every(p => p.visit === "pending" && p.stop === "budget")).toBe(true);
    expect(new Set(pending.map((p) => p.followUps[1]!.source))).toEqual(
      new Set(root.corp.hq),
    );
    const once = play(root, credit);
    // Both earlier paths were queued. Requote the two installations from
    // the actual income prefix with their own measured holds.
    const middle = diagnose(once, "Maestro", corp, true, false, reverse);
    const paths = middle.summary.observation!.previews.filter(p =>
      p.path.join("/") === "gain_credit/install_card" && p.followUps[0]?.server === "r1");
    expect(paths).toHaveLength(2);
    expect(new Set(paths.map(p => p.followUps[0]!.source))).toEqual(new Set(root.corp.hq));
    const twice = play(once, read(once, "corp", "gain_credit"));
    const last = diagnose(twice, "Maestro", corp, true, false, reverse);
    const live = last.summary.probe.search!.strategicChoice!;
    const prices = validateCompetitionPriceReceipt(live).rows!;
    for (const path of paths) {
      const source = path.followUps[0]!.source;
      const points = source === agenda ? 3 : 2;
      expect(typeof path.visit).toBe("number");
      expect(path.stop).toBe("contested_increased_risk");
      expect(path.incomeComparison).toMatchObject({
        scope: "same_copy",
        risk: "no_score_next",
        schedule: {
          kind: "second",
          points,
          jointRez: 5,
          free: 7,
          advance: 5,
          access: 1,
        },
      });
      const action = read(twice, "corp", "install_card", source, "r1");
      const row = prices.find(
        (p) => live.bindings[p.index]!.action === action.actionId,
      )!;
      expect(row.schedule).toEqual(path.incomeComparison!.schedule);
      expect(row.protected).toBe(false);
      const option = live.options[row.index]!;
      expect(option.score).toMatchObject({
        phase: "install_agenda",
        points,
        objective: { kind: "scoring", wins: false },
      });
      expect(option.outlook!.after.horizon?.scoring).toMatchObject({
        installed: [{ points, kind: "second", advance: 5, access: 1 }],
        held: [{ points: 5 - points, kind: "second", advance: 5 }],
        jointRez: 5,
        free: 7,
      });
      const checked = play(twice, action);
      expect(checked.corp.servers.find((s) => s.id === "r1")!.root).toContain(
        source,
      );
      expect(checked.corp.hq).not.toContain(source);
      verifyReplay(root, checked);
    }
    // The actual comparison also sees the hand and the draw alternative.
    // A scoring opportunity does not prevent an intervening steal.
    expect(live.bindings[live.reference]!.action).toBe(
      read(twice, "corp", "draw_card").actionId,
    );
    expect(last.summary.choice).toBe(
      read(twice, "corp", "install_card", agenda, "r1").actionId,
    );
    const end = play(last.state, read(last.state, "corp", "end_turn"));
    let run = play(end, read(end, "runner", "start_run", undefined, "r1"));
    run = play(run, read(run, "corp", "decline_rez"));
    for (let i = 0; i < 2 && actions(run, "runner", "continue_run").length; i++)
      run = play(run, read(run, "runner", "continue_run"));
    run = play(run, read(run, "runner", "access_card"));
    run = play(run, read(run, "runner", "steal_agenda"));
    expect(run.runner.scoreArea).toContain(agenda);
    verifyReplay(root, run);
  },
);

it.each([3, 5, 6])(
  "keeps custody distinct from score funding with %i credits and intercepted gains",
  (cash) => {
    const root = developmentPosition({
      cards: [424, 567, 529],
      cash,
      clicks: 1,
      corrosion: false,
      multiAccess: false,
      runnerCredits: 0,
    });
    root.actionEconomy = {
      ...root.actionEconomy,
      corpCreditForfeitDebt: { remaining: 2 },
    };
    expect(validateGameState(root).ok).toBe(true);
    const old = diagnose(root, "Oldboy");
    const current = diagnose(root, "Maestro");
    const decision = current.summary.probe.search!.strategicChoice!;
    const chosen = decision.options[decision.selected]!;
    const agenda = root.corp.hq.find(
      (id) => root.cardInstances[id]!.definitionId === 424,
    )!;
    expect(old.summary.choice).toBe(
      read(root, "corp", "install_card", agenda, "r1").actionId,
    );
    expect(current.summary.choice).toBe(old.summary.choice);
    expect(hashState(current.state)).toBe(hashState(old.state));
    expect(current.summary.owner).toBe("corp.score_agenda");
    expect(chosen.score?.objective).toEqual({
      kind: "safekeeping",
      protection: 1,
      futureScore: cash === 3 ? null : 5,
    });
    const plan = validateCompetitionPriceReceipt(decision).rows!.find(
      (p) => p.index === decision.selected,
    )!.schedule!;
    expect(plan).toMatchObject({
      points: 3,
      jointRez: 1,
      free: cash - 1,
      advance: 5,
      kind: cash === 6 ? "second" : "none",
      creditShortfall: 6 - cash,
    });
    expect(chosen.outlook!.after.horizon?.scoring).toMatchObject({
      installed: [
        { advance: 5, kind: plan.kind, creditShortfall: plan.creditShortfall },
      ],
      gainDebt: 2,
      jointRez: 1,
      free: cash - 1,
    });
    expect(
      current.state.corp.servers.find((s) => s.id === "r1")!.root,
    ).toContain(agenda);
    expect(current.state.corp.scoreArea).not.toContain(agenda);
    verifyReplay(root, current.state);
  },
);

it.each([3, 4])(
  "retains both installed clocks against a single defense bill with %i credits",
  (cash) => {
    const root = developmentPosition({
      cards: [567, 529],
      cash,
      clicks: 1,
      corrosion: false,
      multiAccess: false,
      runnerCredits: 0,
    });
    RealEngineFixtureBuilder.forState(root)
      .withCorpRemoteRoot("r1", 424, 2)
      .withCorpIceOnServer("r2", 449)
      .withCorpRemoteRoot("r2", 405, 1);
    retainHandStock(
      root,
      root.corp.rd
        .filter((i) =>
          [449, 442, 477].includes(root.cardInstances[i]!.definitionId),
        )
        .slice(0, 2),
    );
    root.actionEconomy = {
      ...root.actionEconomy,
      corpCreditForfeitDebt: { remaining: 4 },
    };
    expect(validateGameState(root).ok).toBe(true);
    for (const reverse of [false, true]) {
      const { summary } = diagnose(root, "Maestro", corp, true, false, reverse);
      const choice = summary.probe.search!.strategicChoice!;
      const asset = summary.legal.find(
        (a) => a.definition === 529 && a.target === "new_remote",
      )!;
      const row = validateCompetitionPriceReceipt(choice).rows!.find(
        (r) => choice.bindings[r.index]!.action === asset.id,
      )!;
      const board = choice.options[row.index]!.outlook!.after;
      expect(board.horizon?.scoring).toMatchObject({
        held: [],
        draws: 2,
        gainDebt: 4,
        free: cash - 1,
        jointRez: 1,
        installed: [
          {
            points: 3,
            counters: 2,
            advance: 3,
            kind: cash === 3 ? "none" : "next",
            creditShortfall: 4 - cash,
            access: 1,
          },
          {
            points: 2,
            counters: 1,
            advance: 4,
            kind: "none",
            creditShortfall: 5 - cash,
            access: 0,
          },
        ],
      });
      expect(board.nextTurn).toBe(cash - 3);
      expect(board.secondTurn).toBe(0);
      expect(row.demand).toBeUndefined();
      const layer = root.corp.servers.find((s) => s.id === "r2")!.ice[0]!;
      const defense = board.defenseBudget!.alternatives;
      expect(defense).toHaveLength(2);
      expect(defense[0]).toMatchObject({
        paid: [{ source: layer, server: "r2", credits: 1 }],
        free: cash - 1,
      });
      expect(defense[1]).toMatchObject({ paid: [], free: cash });
      for (const q of defense) {
        const open = q.servers
          .filter((s) => s.accessProbability.numerator > 0)
          .map((s) => s.serverId);
        expect(open).toContain("r1");
        expect(open.includes("r2")).toBe(q.rez === 0);
      }
      const placed = play(
        root,
        read(root, "corp", "install_card", asset.source, "new_remote"),
      );
      const wait = play(placed, read(placed, "corp", "end_turn"));
      const run = play(
        wait,
        read(wait, "runner", "start_run", undefined, "r2"),
      );
      const bot = reverse ? "Oldboy" : "Maestro";
      const other = defense.find((d) => !d.rez)!;
      expect(other.scoreReserve).toEqual(
        cash === 3 ? { server: "r1", credits: 3 } : undefined,
      );
      expect(other.competing).toBe(false);
      releaseAiMatchRuntime(root.matchId);
      try {
        expect(actions(run, "corp", "rez_ice", layer)).toHaveLength(1);
        const first = chooseRunDefense(run, bot);
        if (cash === 3) {
          // The forecast prices both answers. Live defense protects the
          // earlier score in r1. The Runner can now steal the copy in r2.
          expect(first.type).toBe("decline_rez");
          let pass = play(run, first);
          expect(pass.corp.credits).toBe(other.free);
          pass = play(pass, read(pass, "runner", "continue_run"));
          if (actions(pass, "corp", "decline_rez").length) {
            const after = chooseRunDefense(pass, bot);
            expect(after.type).toBe("decline_rez");
            pass = play(pass, after);
          }
          if (actions(pass, "runner", "continue_run").length)
            pass = play(pass, read(pass, "runner", "continue_run"));
          pass = play(pass, read(pass, "runner", "access_card"));
          const stolen = root.corp.servers.find((s) => s.id === "r2")!.root[0]!;
          pass = play(pass, read(pass, "runner", "steal_agenda"));
          expect(pass.runner.scoreArea).toContain(stolen);
          verifyReplay(root, pass);
          // The controlled paid defense would actually prevent that steal.
          const paid = play(run, read(run, "corp", "rez_ice", layer));
          expect(paid.corp.credits).toBe(board.free);
          const leaveSupportInactive = play(
            paid,
            read(paid, "corp", "decline_rez"),
          );
          const stop = play(
            leaveSupportInactive,
            read(leaveSupportInactive, "runner", "continue_run"),
          );
          expect(stop.run).toBeUndefined();
          verifyReplay(root, stop);
        } else {
          // A separate activation changes the price. Use the new legal
          // action before taking credit for the discounted wall.
          expect(first).toMatchObject({
            type: "rez_card",
            source: asset.source,
          });
          const support = play(run, first);
          expect(support.corp.credits).toBe(3);
          const reply = chooseRunDefense(support, bot);
          expect(reply).toMatchObject({ type: "rez_ice", source: layer });
          const paid = play(support, reply);
          expect(paid.corp.credits).toBe(support.corp.credits);
          expect(paid.corp.credits).toBe(board.free);
          const stop = play(paid, read(paid, "runner", "continue_run"));
          expect(stop.run).toBeUndefined();
          verifyReplay(root, stop);
        }
      } finally {
        releaseAiMatchRuntime(root.matchId);
      }
    }
  },
);

it.each([3, 5])(
  "compares the hosted payout with an actual last-click score site at %i credits",
  (cash) => {
    const root = developmentPosition({
      cards: [424, 567, 529],
      cash,
      clicks: 1,
      corrosion: false,
      multiAccess: false,
      runnerCredits: 0,
    });
    RealEngineFixtureBuilder.forState(root).withCorpRemoteRoot("r2", 521, 0, {
      faceup: true,
      rezzed: true,
    });
    const source = root.corp.servers.find((s) => s.id === "r2")!.root[0]!;
    root.cardInstances[source]!.counters = { bit: 2 };
    expect(validateGameState(root).ok).toBe(true);
    const agenda = root.corp.hq.find(
      (id) => root.cardInstances[id]!.definitionId === 424,
    )!;
    const { summary, state } = diagnose(root, "Maestro");
    const choice = summary.probe.search!.strategicChoice!;
    const rows = validateCompetitionPriceReceipt(choice).rows!;
    expect(choice.competition?.basis).toBe("delta");
    const collect = rows.find((p) =>
      summary.legal.some(
        (a) =>
          a.id === choice.bindings[p.index]!.action &&
          a.source === source &&
          a.type === "activated_card_ability",
      ),
    )!;
    expect(choice.options[collect.index]!.outlook!.steps[0]).toMatchObject({
      activation: "payout",
      cashAfter: cash + 2,
    });
    const place = rows.find(
      (p) =>
        choice.bindings[p.index]!.action ===
        read(root, "corp", "install_card", agenda, "r1").actionId,
    )!;
    expect(place.schedule).toMatchObject({
      kind: cash === 3 ? "none" : "second",
      jointRez: 1,
      advance: 5,
      free: cash - 1,
    });
    expect(choice.selected).toBe(cash === 3 ? collect.index : place.index);
    if (cash === 3) {
      expect(state.corp.credits).toBe(5);
      expect(state.corp.hq).toContain(agenda);
    } else {
      expect(state.corp.credits).toBe(cash);
      expect(state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
        agenda,
      );
      expect(state.cardInstances[source]!.counters?.bit).toBe(2);
    }
    verifyReplay(root, state);
  },
);

it.each([6, 7])(
  "retains the held copy's demand while future receipts are still intercepted at %i credits",
  (cash) => {
    const root = developmentPosition({ cards: [424, 493], cash, clicks: 3 });
    root.actionEconomy = {
      ...root.actionEconomy,
      corpCreditForfeitDebt: { remaining: 7 },
    };
    const { summary } = diagnose(root, "Maestro");
    const choice = summary.probe.search!.strategicChoice!;
    const credit = read(root, "corp", "gain_credit");
    const row = validateCompetitionPriceReceipt(choice).rows!.find(
      (p) => choice.bindings[p.index]!.action === credit.actionId,
    )!;
    const outlook = choice.options[row.index]!.outlook!;
    expect(outlook.steps.map((s) => s.type)).toEqual([
      "gain_credit",
      "gain_credit",
      "gain_credit",
    ]);
    const free = cash - 5;
    expect(outlook.after.horizon?.scoring).toMatchObject({
      gainDebt: 4,
      free,
      jointRez: 5,
      held: [
        {
          advance: 5,
          kind: "none",
          creditShortfall: 5 - free,
          funding: 5 - free + 4,
        },
      ],
      installed: [],
    });
    // The evaluator already pays for the first two credits in its buffer.
    expect(row.demand).toEqual({ target: 5, free, shortfall: 3, price: 3 });
    let state = root;
    for (let i = 0; i < 3; i++)
      state = play(state, read(state, "corp", "gain_credit"));
    expect(state.corp.credits).toBe(cash);
    expect(state.actionEconomy?.corpCreditForfeitDebt?.remaining).toBe(4);
    expect(state.corp.hq).toEqual(root.corp.hq);
    verifyReplay(root, state);
  },
);
