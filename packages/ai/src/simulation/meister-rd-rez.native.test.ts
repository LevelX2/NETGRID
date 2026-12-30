import { assessCorpTerminalAgendaDefense } from "../corp/defense/corp-terminal-agenda-defense";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  runner,
  diagnose,
  pairedIce,
  collectContract,
  lethalRdPair,
  projectedRdRisk,
  breakRdLayer,
  chooseRunDefense,
} from "./meister-money-clicks.test-support";

it.each([6, 7])(
  "compares both known ICE with two immediate single runs at %i credits",
  (credits) => {
    const { start, corridor } = pairedIce(13, false, false, credits);
    const { summary, state } = diagnose(start, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    expect(c.block).toBeNull();
    const { rows } = validateCompetitionPriceReceipt(c);
    expect(c.competition).toMatchObject({
      tieBreak: { method: "reference_ice" },
    });
    expect(c.bindings[c.reference]?.site).toBe("hq");
    expect(rows!.find((r) => r.index === c.reference)?.attack).toMatchObject({
      terminal: true,
      maximum: 8,
    });
    expect(rows!.find((r) => r.index === c.selected)?.attack).toMatchObject({
      terminal: false,
      maximum: 0,
      rd: 0,
    });
    expect(summary.legal.find((a) => a.id === summary.choice)).toMatchObject({
      source: corridor,
      target: "rd",
    });
    verifyReplay(start, state);
  },
);

it.each([
  { runner: 7, decoder: false, required: false },
  { runner: 3, decoder: true, required: true },
  { runner: 4, decoder: true, required: false },
])(
  "rechecks the second R&D priority after the Corridor %j",
  ({ runner, decoder, required }) => {
    const { start, corridor, scanner, income } = pairedIce(
      13,
      decoder,
      true,
      runner,
    );
    releaseAiMatchRuntime(start.matchId);
    try {
      const one = decoder
        ? play(start, read(start, "corp", "install_card", corridor, "rd"))
        : diagnose(start, "Maestro", corp, true, true).state;
      expect(one.corp.servers.find((s) => s.id === "rd")!.ice.at(-1)).toBe(
        corridor,
      );
      const { summary, state } = diagnose(one, "Maestro", corp, true, true);
      const c = summary.probe.search!.strategicChoice!;
      const scannerAtRd = summary.legal.find(
        (a) => a.source === scanner && a.target === "rd",
      )!;
      expect(scannerAtRd).toBeDefined();
      expect(c.block).toBe(required ? "priority" : null);
      if (required) {
        expect(summary.choice).toBe(scannerAtRd.id);
        expect(c.bindings[c.selected]?.priority).toBe("P2");
      } else {
        expect(c.bindings.some((b) => b.action === scannerAtRd.id)).toBe(true);
        expect(
          c.bindings.some(
            (b) => b.action === scannerAtRd.id && b.priority === "P2",
          ),
        ).toBe(false);
        if (!decoder)
          expect(
            summary.legal.find((a) => a.id === summary.choice)?.source,
          ).toBe(income);
      }
      const last = diagnose(state, "Maestro", corp, true, true);
      if (!decoder)
        expect(
          last.state.corp.servers.find((s) => s.id === "hq")!.ice.at(-1),
        ).toBe(scanner);
      verifyReplay(start, last.state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each([3, 4])(
  "reassesses the second R&D priority from a free start with Codecracker at %i",
  (runner) => {
    const { start, scanner, corridor, income } = pairedIce(
      13,
      true,
      true,
      runner,
    );
    // Only the fixture knows the order of the two agendas.
    const pair = lethalRdPair(start);
    releaseAiMatchRuntime(start.matchId);
    try {
      let board = start;
      for (const source of [runner === 3 ? income : corridor, scanner]) {
        const { summary, state } = diagnose(board, "Maestro", corp, true, true);
        expect(summary.legal.find((a) => a.id === summary.choice)?.source).toBe(
          source,
        );
        if (source === corridor) {
          const choice = summary.probe.search!.strategicChoice!;
          const { rows } = validateCompetitionPriceReceipt(choice);
          expect(choice.competition).toMatchObject({
            tieBreak: { method: "funded_turn", selected: choice.selected },
          });
          expect(choice.options[choice.selected]!.site).toBe("hq");
          const price = (i: number) => rows!.find((r) => r.index === i)!;
          expect(price(choice.selected).total).toBeGreaterThan(
            price(choice.reference).total,
          );
          expect(price(choice.reference).attack.exposure).toBe(3);
          expect(price(choice.selected).attack.exposure).toBe(1);
        }
        if (source === income && runner === 3) {
          const choice = summary.probe.search!.strategicChoice!;
          const { rows } = validateCompetitionPriceReceipt(choice);
          const funded = choice.options[choice.selected]!.outlook!;
          expect(funded.steps.map((s) => s.type)).toEqual([
            "play_operation",
            "install_card",
            "install_card",
          ]);
          expect(funded.after).toMatchObject({
            cash: 14,
            free: 3,
            defenseBudget: { required: 16 },
            attack: { rd: 0, rez: 11, terminal: false },
          });
          expect(
            rows!.find((r) => r.index === choice.selected)!.attack,
          ).toMatchObject({ rd: 0, terminal: false });
        }
        board = state;
      }
      const last = diagnose(board, "Maestro", corp, true, true);
      const c = last.summary.probe.search!.strategicChoice!;
      expect(c.block).toBe(runner === 3 ? "priority" : null);
      if (runner === 4) {
        expect(
          last.summary.legal.find((a) => a.id === last.summary.choice)?.type,
        ).toBe("gain_credit");
        expect(
          last.state.corp.servers.find((s) => s.id === "hq")!.ice.at(-1),
        ).toBe(corridor);
        expect(last.state.corp.credits).toBe(12);
        const { rows } = validateCompetitionPriceReceipt(c);
        expect(
          rows!.find((r) => r.index === c.reference)!.attack.exposure,
        ).toBe(1.5);
        expect(rows!.find((r) => r.index === c.selected)!.attack.exposure).toBe(
          1,
        );
      }
      const layers = last.state.corp.servers
        .find((s) => s.id === "rd")!
        .ice.slice(1);
      expect(layers).toEqual(runner === 3 ? [scanner, corridor] : [scanner]);
      expect(
        projectedRdRisk(last.state, true).rd.accessProbability.numerator > 0,
      ).toBe(runner === 4);
      let state = play(last.state, read(last.state, "corp", "end_turn"));
      for (let i = 0; i < 3; i++) state = collectContract(state);
      state = play(state, read(state, "runner", "start_run", undefined, "rd"));
      if (runner === 3) {
        expect(
          getPlayerView(state, "runner").servers.find((s) => s.id === "rd")
            ?.corpApproachRezComposition,
        ).toBeUndefined();
        const input = buildAiDecisionInput(state, "corp", {
          difficulty: "hard",
          ownDeckSnapshot: corp,
          profileId: "corp-maestro-v0.1-hard",
        });
        const pair = input.playerView.servers.find(
          (s) => s.id === "rd",
        )!.corpApproachRezComposition!;
        expect(pair).toMatchObject({
          stateVersion: state.stateVersion,
          serverId: "rd",
          runId: state.run!.runId,
          layers: [
            { ice: expect.any(String), credits: null },
            { ice: scanner, credits: 7 },
            { ice: corridor, credits: 4 },
          ],
        });
        const stops = (decision: typeof input) =>
          assessCorpTerminalAgendaDefense(decision, "rd", "native-pair")?.best
            .fundedProtection;
        expect(stops(input)).toBe(true);
        for (const change of [
          { runId: pair.runId + 1 },
          { stateVersion: pair.stateVersion - 1 },
          { layers: [...pair.layers].reverse() },
          {
            layers: pair.layers.map((l) =>
              l.ice === corridor ? { ...l, credits: 3 } : l,
            ),
          },
        ]) {
          const copy = structuredClone(input);
          Object.assign(
            copy.playerView.servers.find((s) => s.id === "rd")!
              .corpApproachRezComposition!,
            change,
          );
          expect(stops(copy)).not.toBe(true);
        }
        const short = structuredClone(input);
        short.playerView.own.credits = 10;
        expect(stops(short)).toBe(false);
      }
      for (const ice of layers.reverse()) {
        // The defender also chooses freely in the real encounter.
        const action = chooseRunDefense(state);
        if (runner === 3) expect(action.type).toBe("rez_ice");
        state = play(state, action);
        if (action.type === "rez_ice") {
          expect(action.source).toBe(ice);
          state = breakRdLayer(state, 226, ice === scanner ? 3 : 2);
        } else {
          expect(action.type).toBe("decline_rez");
          state = play(state, read(state, "runner", "continue_run"));
        }
      }
      state = breakRdLayer(state, 141, 5);
      expect(
        getLegalActions(state, "runner").some((a) => a.type === "access_card"),
      ).toBe(runner === 4);
      if (runner === 3) {
        expect(state.run).toBeUndefined();
        expect(state.corp.credits).toBe(3);
        expect(state.corp.rd.slice(0, 2)).toEqual(pair);
      } else {
        for (const agenda of pair) {
          expect(state.corp.rd[0]).toBe(agenda);
          state = play(state, read(state, "runner", "access_card"));
          state = play(state, read(state, "runner", "steal_agenda"));
        }
        expect(state.winner).toBe("runner");
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);
