import { getLegalActions, validateGameState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  developmentPosition,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

// A controlled continuation must not inherit the commitment of the
// independently chosen first action, even when both use the same ICE.
function prescribedLayer(
  opening: ReturnType<typeof developmentPosition>,
  layer: number,
) {
  releaseAiMatchRuntime(opening.matchId);
  const action = getLegalActions(opening, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.payload?.serverId === "r1" &&
      opening.cardInstances[a.source]?.definitionId === layer,
  )!;
  return play(opening, action);
}

it.each([13, 14, 15])(
  "R freely funds a protected destination and scores the selected copy with %i credits",
  (cash) => {
    const opening = developmentPosition({
      cash,
      clicks: 2,
      cards: [424, 405, 567, 529, 451],
    });
    opening.turnSerial = opening.corpDevelopment.turnSerial = 12;
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(opening, "Maestro", corp, true, true);
      const c = first.summary.probe.search!.strategicChoice!;
      const rows = validateCompetitionPriceReceipt(c).rows!;
      const selected = rows.find((row) => row.index === c.selected)!;
      const hq = rows.find((row) => {
        const move = first.summary.legal.find(
          (a) => a.id === c.bindings[row.index]!.action,
        )!;
        return move.definition === 451 && move.target === "hq";
      })!;
      expect(hq.hold).toMatchObject({
        site: { status: "unproved" },
        counted: false,
        credited: 0,
      });
      expect(selected.total).toBeGreaterThan(hq.total);
      expect(selected.schedule).toMatchObject({
        kind: "second",
        access: 0,
        afterSaving: { access: 0 },
        funding: cash === 13 ? 1 : 0,
        progress: { counters: 0, remainingInHq: 1 },
      });
      expect(
        first.summary.legal.find((a) => a.id === first.summary.choice),
      ).toMatchObject({
        type: "install_card",
        target: "new_remote",
        definition: 451,
      });
      const next = diagnose(
        first.state,
        "Maestro",
        corp,
        true,
        true,
        cash === 15,
      );
      const second = next.summary.probe.search!.strategicChoice!;
      validateCompetitionPriceReceipt(second);
      const install = next.summary.legal.find(
        (a) => a.id === next.summary.choice,
      )!;
      expect(install).toMatchObject({
        type: "install_card",
        definition: 424,
        target: "r2",
      });
      expect(next.summary.owner).toBe("corp.score_agenda");
      const quote = second.competition!;
      if (!("drawReview" in quote))
        throw Error("missing comparison against drawing");
      expect(quote.drawReview!.draws[0]!.best!.terms.access).toBe(2);
      let state = next.state;
      const steps: string[] = [];
      for (let n = 0; n < 12 && !state.corp.scoreArea.length; n++) {
        if (state.activeSide === "runner") state = passRunnerAndDraw(state);
        const result = diagnose(state, "Maestro", corp, true, true);
        const action = result.summary.legal.find(
          (a) => a.id === result.summary.choice,
        )!;
        if (action.source === install.source) steps.push(action.type);
        state = result.state;
      }
      expect(steps).toEqual([...Array(5).fill("advance_card"), "score_agenda"]);
      expect(state.corp.scoreArea).toContain(install.source);
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 13, funding: 2, kind: "none" },
  { cash: 14, funding: 1, kind: "second" },
  { cash: 15, funding: 0, kind: "second" },
])(
  "R compares both agendas after a prescribed installation in the existing fort %j",
  ({ cash, funding, kind }) => {
    const opening = developmentPosition({
      cash,
      clicks: 2,
      cards: [424, 405, 567, 529, 451],
    });
    opening.turnSerial = 12;
    opening.corpDevelopment.turnSerial = 12;
    releaseAiMatchRuntime(opening.matchId);
    try {
      const prepared = prescribedLayer(opening, 451);
      const second = diagnose(
        prepared,
        "Maestro",
        corp,
        true,
        true,
        cash === 15,
      );
      const { summary } = second;
      const c = summary.probe.search!.strategicChoice!;
      const receipt = validateCompetitionPriceReceipt(c);
      const move = (index: number) =>
        summary.legal.find((a) => a.id === c.bindings[index]!.action)!;
      const asset = c.bindings.findIndex(
        (_, i) => move(i).definition === 529 && move(i).target === "new_remote",
      );
      expect(move(asset)).toMatchObject({
        type: "install_card",
        target: "new_remote",
      });
      expect(c.options[asset]).toMatchObject({
        provider: "defense",
        rootActivation: "unpriced",
      });
      expect(c.competition).toMatchObject({
        hidden: expect.not.arrayContaining([asset]),
        estimates: expect.arrayContaining([
          expect.objectContaining({
            index: asset,
            reason: "root_activation_not_in_native_forecast",
          }),
        ]),
      });
      const quote = getLegalActions(prepared, "corp").find(
        (a) => a.actionId === move(asset).id,
      )!;
      const built = play(prepared, quote);
      expect(built.cardInstances[quote.source!]!.rezzed).toBe(false);
      expect(built.corp.credits).toBe(prepared.corp.credits);
      verifyReplay(opening, built);
      const prices = receipt.rows!;
      const placement = prices.find((r) => r.index === asset)!;
      expect(placement).toMatchObject({ optionalPlacement: true });
      expect(c.options[asset]!.outlook!.steps[0]).toMatchObject({
        inactiveRoot: true,
        cashAfter: built.corp.credits,
        clicksAfter: built.corp.clicks,
      });
      const agendas = prices.filter(
        (r) =>
          c.options[r.index]!.role === "score" &&
          move(r.index).type === "install_card",
      );
      expect(agendas).toHaveLength(2);
      const credit = prices.find((r) => move(r.index).type === "gain_credit")!;
      expect(credit).toBeDefined();
      const requiredPlans = [asset, ...agendas.map((r) => r.index), credit.index];
      const actualPlans = prices.filter((r) => !c.bindings[r.index]!.directAction).map((r) => r.index);
      expect(actualPlans).toEqual(expect.arrayContaining(requiredPlans));
      for (const id of [424, 405]) {
        const row = agendas.find((r) => move(r.index).definition === id)!;
        expect(move(row.index).target).toBe("r1");
        expect(row).toMatchObject({
          protected: kind === "second",
          schedule: {
            kind,
            points: id === 424 ? 3 : 2,
            advance: 5,
            free: cash - 10,
            jointRez: 9,
            funding,
            access: 0,
          },
          attack: { maximum: id === 424 ? 2 : 3, terminal: false },
        });
      }
      const card = move(c.selected);
      expect(card).toMatchObject({
        type: "install_card",
        definition: 424,
        target: "r1",
        id: summary.choice,
      });
      expect(
        second.state.corp.servers.find((s) => s.id === "r1")!.root,
      ).toContain(card.source);
      verifyReplay(opening, second.state);
      if (cash === 14) {
        // At the exact funding threshold the Runner actually makes us
        // spend four of the nine reserved credits. Only the Runner's
        // actions and that defensive rez are prescribed.
        let state = diagnose(second.state, "Maestro", corp, true, true).state;
        for (const [side, type] of [
          ["runner", "start_run"],
          ["corp", "rez_ice"],
          ["runner", "continue_run"],
        ] as const) {
          const action = getLegalActions(state, side).find(
            (a) =>
              a.type === type &&
              (type !== "start_run" || a.payload?.serverId === "r1"),
          )!;
          if (type === "rez_ice")
            expect(state.cardInstances[action.source!]!.definitionId).toBe(451);
          state = play(state, action);
        }
        expect(state.corp.credits).toBe(9);
        expect(state.runner.scoreArea).toHaveLength(0);
        const moves: string[] = [];
        for (let turn = 0; turn < 2; turn++) {
          state = passRunnerAndDraw(state);
          for (
            let i = 0;
            i < 6 &&
            state.timingPoint === "corp_action.main" &&
            !state.corp.scoreArea.length;
            i++
          ) {
            const step = diagnose(state, "Maestro", corp, true, true);
            const move = step.summary.legal.find(
              (a) => a.id === step.summary.choice,
            )!;
            moves.push(move.type);
            if (move.type === "advance_card" || move.type === "score_agenda")
              expect(move.source).toBe(card.source);
            state = step.state;
          }
        }
        expect(moves.filter((m) => m === "gain_credit")).toHaveLength(1);
        expect(moves.filter((m) => m === "advance_card")).toHaveLength(5);
        expect(moves.at(-1)).toBe("score_agenda");
        expect(state.corp.scoreArea).toContain(card.source);
        expect(state.corp.credits).toBe(5);
        verifyReplay(opening, state);
      }
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { extra: 582, reverse: false },
  { extra: 405, reverse: true },
])(
  "R measures central and released remote region sites on a full hand %j",
  ({ extra, reverse }) => {
    const opening = developmentPosition({
      cash: 10,
      cards: [424, extra, 493, 567, 529, 450],
    });
    opening.turnSerial = 12;
    opening.corpDevelopment.turnSerial = 12;
    const step = diagnose(opening, "Maestro", corp, true, false, reverse);
    const c = step.summary.probe.search!.strategicChoice!;
    const { rows } = validateCompetitionPriceReceipt(c);
    const move = (index: number) =>
      step.summary.legal.find((a) => a.id === c.bindings[index]!.action)!;
    const regions = rows!.filter((r) => move(r.index).definition === 567);
    expect(regions.map((r) => move(r.index).target).sort()).toEqual([
      "hq",
      "new_remote",
      "r1",
      "rd",
    ]);
    const recommended = regions.filter(
      (r) => !c.bindings[r.index]!.directAction,
    );
    // An unfunded request for ICE no longer reserves the remote root.
    expect(recommended.map((r) => move(r.index).target).sort()).toEqual([
      "hq",
      "r1",
      "rd",
    ]);
    for (const row of recommended) {
      const option = c.options[row.index]!;
      expect(option).toMatchObject({
        role: "hand",
        provider: "hand",
        hand: { phase: "resolve_hq_overflow" },
        rootActivation: "included",
        immediate: { credits: 5, clicks: 1 },
      });
      const action = getLegalActions(opening, "corp").find(
        (a) => a.actionId === move(row.index).id,
      )!;
      const paid = play(opening, action);
      expect(paid.corp.credits).toBe(5);
      expect(paid.corp.hq).toHaveLength(5);
      expect(
        paid.corp.servers.find((s) => s.id === move(row.index).target)!.root,
      ).toContain(action.source);
      expect(paid.cardInstances[action.source!]!.rezzed).toBe(true);
      verifyReplay(opening, paid);
    }
    expect(rows!.some((r) => move(r.index).type === "gain_credit")).toBe(true);
    expect(rows!.some((r) => move(r.index).type === "draw_card")).toBe(false);
    expect(
      rows!.some(
        (r) =>
          move(r.index).definition === 450 && move(r.index).target === "r1",
      ),
    ).toBe(true);
    const operation = rows!.find((r) => move(r.index).definition === 493)!;
    const cover = rows!.find(
      (r) => move(r.index).definition === 450 && move(r.index).target === "hq",
    )!;
    expect(operation.demand).toMatchObject({ target: 5, free: 7, price: 0 });
    const basic = cover.endings!.find(
      (e) => e.path.slice(1).join() === "gain_credit,gain_credit",
    )!;
    if (extra === 582) {
      const ids = cover.endings!.map((e) => e.path.join(","));
      expect(ids).toContain("install_card,play_operation,gain_credit");
      expect(ids).toContain("install_card,gain_credit,play_operation");
      expect(cover.total).toBe(operation.total);
      expect(move(c.selected)).toMatchObject({
        type: "play_operation",
        definition: 493,
      });
      const built = play(
        opening,
        getLegalActions(opening, "corp").find(
          (a) => a.actionId === move(cover.index).id,
        )!,
      );
      const { summary } = diagnose(built, "Maestro");
      const choice = summary.probe.search!.strategicChoice!;
      const priced = validateCompetitionPriceReceipt(choice).rows!;
      const cash = priced.find(
        (r) =>
          choice.options[r.index]!.outlook!.steps[0]!.type === "gain_credit",
      )!;
      const baseline = cash.endings!.find(
        (e) => e.path.join() === "gain_credit,gain_credit",
      )!;
      const paid = cash.endings!.find(
        (e) => e.path.join() === "gain_credit,play_operation",
      )!;
      expect(baseline.demand).toMatchObject({ target: 5, free: 4, price: 3 });
      expect(baseline.total - paid.total).toBeCloseTo(-1.05);
      verifyReplay(opening, step.state);
      return;
    }
    expect(basic.demand).toMatchObject({ target: 5, free: 4, price: 3 });
    expect(cover.total).toBe(Math.max(basic.total, operation.total));
    expect(move(c.selected)).toMatchObject({
      type: "install_card", definition: 450, target: "hq",
    });
    expect(basic.total - operation.total).toBeCloseTo(0.25);
    verifyReplay(opening, step.state);
  },
);

it.each([
  { layer: 450, reverse: false },
  { layer: 450, reverse: true },
  { layer: 451, reverse: true },
])(
  "T compares both physical copies at the actual fort without reusing a plan %j",
  ({ layer, reverse }) => {
    const opening = developmentPosition({
      cash: 14,
      clicks: 2,
      cards: [424, 567, 529, layer],
    });
    opening.turnSerial = 12;
    opening.corpDevelopment.turnSerial = 12;
    // The builder selects a definition's first instance. Move a real
    // second copy from R&D and keep the original snapshot and deck size.
    const extra = opening.corp.rd.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    expect(extra).toBeDefined();
    opening.corp.rd = opening.corp.rd.filter((id) => id !== extra);
    opening.corp.hq.unshift(extra);
    opening.cardInstances[extra] = {
      ...opening.cardInstances[extra]!,
      zone: { side: "corp", zone: "hq" },
    };
    const copies = opening.corp.hq.filter(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    );
    expect(new Set(copies).size).toBe(2);
    expect(validateGameState(opening).ok).toBe(true);
    releaseAiMatchRuntime(opening.matchId);
    try {
      const first = diagnose(opening, "Maestro", corp, true, true);
      expect(
        first.summary.legal.find((a) => a.id === first.summary.choice),
      ).toMatchObject({
        type: "install_card",
        definition: layer,
        target: layer === 450 ? "hq" : "new_remote",
      });
      const free = first.summary.probe.search!.strategicChoice!;
      validateCompetitionPriceReceipt(free);
      verifyReplay(opening, first.state);
      if (layer === 451) {
        const next = diagnose(
          first.state,
          "Maestro",
          corp,
          true,
          true,
          reverse,
        );
        const picked = next.summary.probe.search!.strategicChoice!;
        validateCompetitionPriceReceipt(picked);
        const kept = next.summary.legal.find(
          (a) => a.id === next.summary.choice,
        )!;
        expect(kept).toMatchObject({ definition: 424, target: "r2" });
        expect(picked.competition).toMatchObject({
          reason: "change",
          tieBreak: { method: "retained_plan", selected: picked.selected },
        });
        expect(first.summary.previousCommitment).toBeUndefined();
        expect(next.summary.previousCommitment?.corpForecastTie).toBeDefined();
        verifyReplay(opening, next.state);
        // Same legal agenda copies, but no confirmed plan history.
        const fresh = diagnose(first.state, "Maestro");
        expect(
          fresh.summary.legal.find((a) => a.id === fresh.summary.choice)!.type,
        ).toBe("draw_card");
      }
      const prepared = prescribedLayer(opening, layer);
      const second = diagnose(prepared, "Maestro", corp, true, true, reverse);
      const c = second.summary.probe.search!.strategicChoice!;
      const { rows } = validateCompetitionPriceReceipt(c);
      const actions = copies.map(
        (id) =>
          getLegalActions(prepared, "corp").find(
            (a) =>
              a.type === "install_card" &&
              a.source === id &&
              a.payload?.serverId === "r1",
          )!,
      );
      const slots = actions.map((a) =>
        c.bindings.findIndex((b) => b.action === a.actionId),
      );
      expect(new Set(slots.map((i) => c.bindings[i]!.root)).size).toBe(2);
      const prices = slots.map((i) => rows!.find((r) => r.index === i)!);
      expect(prices[0]!.total).toBe(prices[1]!.total);
      for (const row of prices)
        expect(row).toMatchObject({
          protected: layer === 451,
          schedule: { advance: 5, points: 3, access: layer === 451 ? 0 : 1 },
        });
      for (const a of actions) {
        const placed = play(prepared, a);
        expect(placed.corp.servers.find((s) => s.id === "r1")!.root).toContain(
          a.source,
        );
        expect(placed.corp.hq).toContain(copies.find((id) => id !== a.source));
        verifyReplay(opening, placed);
      }
      if (layer === 450) {
        const previews = first.summary.observation!.previews;
        // The fort comparison belongs to the reviewed r1 alternative.
        // The selected action installed the same ICE at HQ.
        const layerOffer = first.summary.legal.find((a) =>
          a.type === "install_card" && a.definition === layer && a.target === "r1",
        )!;
        expect(free.bindings[free.reference]!.action).toBe(layerOffer.id);
        const isBoundReview = (p: (typeof previews)[number]) =>
          !!p.fortComparison && p.option === free.reference &&
          p.followUps[0]?.server === "r1" && copies.includes(p.followUps[0].source);
        const reviews = previews.filter(isBoundReview);
        expect(reviews).toHaveLength(1);
        const bound = reviews[0]!.followUps[0]!.source;
        const offered = slots[actions.findIndex((a) => a.source === bound)]!;
        expect(c.bindings[offered]!.root).toBe(c.bindings[c.reference]!.root);
        expect(c.competition?.reason).toBe("change");
        expect(
          second.summary.legal.find((a) => a.id === second.summary.choice),
        ).toMatchObject({ definition: 567, target: "hq" });
      } else {
        expect(slots).toContain(c.selected);
      }
      verifyReplay(opening, second.state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { remote: false, hqMulti: false, reason: "contested_reference" },
  { remote: true, hqMulti: true, reason: "contested_increased_risk" },
])(
  "S prices only the agenda inside the fort built with this ICE %j",
  ({ remote, hqMulti, reason }) => {
    const opening = developmentPosition({
      cash: 14,
      clicks: 2,
      remote,
      hqMulti,
      cards: [424, 582, 567, 529, 450],
    });
    opening.turnSerial = 12;
    opening.corpDevelopment.turnSerial = 12;
    const { summary } = diagnose(opening, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    const obs = summary.observation!;
    const ice = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 450,
    )!;
    const offers = getLegalActions(opening, "corp");
    const iceOffer = offers.find(
      (a) =>
        a.type === "install_card" &&
        a.source === ice &&
        a.payload?.serverId === (remote ? "r1" : "new_remote"),
    )!;
    const isBuiltIceTrial = (p: (typeof obs.previews)[number]) =>
      !!p.fortComparison && c.bindings[p.option]?.action === iceOffer.actionId;
    const trials = obs.previews.filter(isBuiltIceTrial);
    if (!remote) {
      // The new fort now has a directly measured exposed installation.
      // It is distinct from a contested project in an existing fort.
      expect(trials).toHaveLength(0);
      const measured = obs.previews.filter(
        (p) =>
          c.bindings[p.option]?.action === iceOffer.actionId &&
          p.stop === "turn_complete" &&
          p.followUps[0]?.server === "r1",
      );
      expect(measured).toHaveLength(1);
      const built = play(opening, iceOffer);
      const agenda = opening.corp.hq.find(
        (id) => opening.cardInstances[id]!.definitionId === 424,
      )!;
      expect(
        measured[0]!.followUps.map(({ source, server }) => ({
          source,
          server,
        })),
      ).toEqual([{ source: agenda, server: "r1" }]);
      const install = getLegalActions(built, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.serverId === "r1",
      )!;
      const placed = play(built, install);
      expect(placed.corp.servers.find((s) => s.id === "r1")!.root).toContain(
        agenda,
      );
      verifyReplay(opening, placed);
      return;
    }
    expect(trials).toHaveLength(1);
    const path = trials[0]!;
    const b = c.bindings[path.option]!;
    const action = offers.find((a) => a.actionId === b.action)!;
    expect(action.payload?.serverId).toBe(remote ? "r1" : "new_remote");
    const built = play(opening, action);
    const site = built.corp.servers.find((s) =>
      s.ice.includes(action.source!),
    )!;
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    expect(
      path.followUps.map(({ source, server }) => ({ source, server })),
    ).toEqual([{ source: agenda, server: site.id }]);
    expect(path).toMatchObject({ stop: reason, value: null, preferred: false });
    expect(path.fortComparison!.schedule).toMatchObject({
      kind: "second",
      advance: 5,
      jointRez: 2,
      access: 1,
    });
    expect(path.fortComparison!.install > path.fortComparison!.bestHold).toBe(
      hqMulti,
    );
    const legal = getLegalActions(built, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === site.id,
    )!;
    const placed = play(built, legal);
    expect(placed.corp.servers.find((s) => s.id === site.id)!.root).toContain(
      agenda,
    );
    verifyReplay(opening, placed);
  },
);
