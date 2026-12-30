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

it.each([
  { cash: 13, funding: 2, kind: "none" },
  { cash: 14, funding: 1, kind: "second" },
  { cash: 15, funding: 0, kind: "second" },
])(
  "R keeps both agenda prices beside a deferred defensive asset %j",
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
      const first = diagnose(opening, "Maestro", corp, true, true);
      expect(
        first.summary.legal.find((a) => a.id === first.summary.choice),
      ).toMatchObject({
        type: "install_card",
        definition: 451,
        target: "r1",
      });
      const second = diagnose(
        first.state,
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
      const quote = getLegalActions(first.state, "corp").find(
        (a) => a.actionId === move(asset).id,
      )!;
      const built = play(first.state, quote);
      expect(built.cardInstances[quote.source!]!.rezzed).toBe(false);
      expect(built.corp.credits).toBe(first.state.corp.credits);
      verifyReplay(opening, built);
      const prices = receipt.rows!;
      const placement = prices.find((r) => r.index === asset)!;
      expect(placement).toMatchObject({ optionalPlacement: true });
      expect(c.options[asset]!.outlook!.steps[0]).toMatchObject({
        inactiveRoot: true,
        cashAfter: built.corp.credits,
        clicksAfter: built.corp.clicks,
      });
      expect(
        prices.filter((r) => !c.bindings[r.index]!.directAction),
      ).toHaveLength(4);
      const agendas = prices.filter(
        (r) =>
          c.options[r.index]!.role === "score" &&
          move(r.index).type === "install_card",
      );
      expect(agendas).toHaveLength(2);
      expect(prices.some((r) => move(r.index).type === "gain_credit")).toBe(
        true,
      );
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
  "R measures both immediately active region sites on a full hand %j",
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
    expect(recommended.map((r) => move(r.index).target).sort()).toEqual([
      "hq",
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
    expect(move(c.selected)).toMatchObject({
      type: "play_operation",
      definition: 493,
    });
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
        target: "r1",
      });
      const second = diagnose(
        first.state,
        "Maestro",
        corp,
        true,
        true,
        reverse,
      );
      const c = second.summary.probe.search!.strategicChoice!;
      const { rows } = validateCompetitionPriceReceipt(c);
      const actions = copies.map(
        (id) =>
          getLegalActions(first.state, "corp").find(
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
        const placed = play(first.state, a);
        expect(placed.corp.servers.find((s) => s.id === "r1")!.root).toContain(
          a.source,
        );
        expect(placed.corp.hq).toContain(copies.find((id) => id !== a.source));
        verifyReplay(opening, placed);
      }
      if (layer === 450) {
        const reviews = first.summary.observation!.previews.filter(
          (p) => p.fortComparison,
        );
        expect(reviews).toHaveLength(1);
        const bound = reviews[0]!.followUps[0]!.source;
        const offered = slots[actions.findIndex((a) => a.source === bound)]!;
        expect(c.bindings[offered]!.root).toBe(c.bindings[c.reference]!.root);
        expect(c.competition?.reason).toBe("conditional_reference");
        expect(c.selected).toBe(c.reference);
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
  { remote: true, hqMulti: true, reason: "contested_tie" },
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
    const trials = obs.previews.filter((p) => p.fortComparison);
    expect(trials).toHaveLength(1);
    const path = trials[0]!;
    const b = c.bindings[path.option]!;
    const action = getLegalActions(opening, "corp").find(
      (a) => a.actionId === b.action,
    )!;
    expect(action.payload?.serverId).toBe(remote ? "r1" : "new_remote");
    const built = play(opening, action);
    const site = built.corp.servers.find((s) =>
      s.ice.includes(action.source!),
    )!;
    const agenda = opening.corp.hq.find(
      (id) => opening.cardInstances[id]!.definitionId === 424,
    )!;
    expect(path.followUps).toEqual([{ source: agenda, server: site.id }]);
    expect(path).toMatchObject({ stop: reason, value: null, preferred: false });
    expect(path.fortComparison!.schedule).toMatchObject({
      kind: "second",
      advance: 5,
      jointRez: 2,
      access: 1,
    });
    expect(path.fortComparison!.install === path.fortComparison!.bestHold).toBe(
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
