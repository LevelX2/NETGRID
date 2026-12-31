import { expect, it } from "vitest";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { rankCorpPlans } from "./corp-plan-ranking";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  pairedIce,
  singleRunPair,
  defendRun,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

it.each(["single", "decoder", "interface"])(
  "measures both known ICE at the first free decision (%s)",
  (mode) => {
    const { start, scanner, corridor } = pairedIce(
      13,
      mode === "decoder",
      mode === "interface",
      mode === "single" ? 5 : 7,
    );
    const { summary, state } = diagnose(start, "Maestro");
    const c = summary.probe.search!.strategicChoice!;
    if (mode === "interface") {
      // Even in the double-access case, test what the first funded stop
      // actually does before allowing the planner to add another layer.
      expect(c.block).toBe("priority");
      expect(c.bindings[c.selected]?.site).toBe("rd");
      const layer = summary.legal.find((a) => a.id === summary.choice)!.source!;
      const end = play(state, read(state, "corp", "end_turn"));
      const run = play(end, read(end, "runner", "start_run", undefined, "rd"));
      try {
        verifyReplay(start, defendRun(run, layer));
      } finally {
        releaseAiMatchRuntime(start.matchId);
      }
      return;
    }
    const { rows } = validateCompetitionPriceReceipt(c);
    const prior = rows!.find((row) => row.index === c.reference)!;
    if (mode === "single") {
      // The preference belongs only to free comparisons. Neither a hard
      // central obligation nor the old plan-only ranking can borrow it.
      for (const [independent, priority] of [
        [false, false],
        [true, true],
      ] as const) {
        expect(
          rankCorpPlans(
            rows!,
            c.reference,
            7,
            c.options,
            String,
            independent,
            priority,
          ).reason,
        ).toBe("tie");
      }
      const copy = structuredClone(rows!);
      const leaders = copy.filter(
        (r) => r.schedule?.opportunity?.rdFollowUp?.status === "funded",
      );
      expect(leaders).toHaveLength(2);
      leaders[0]!.attack.maximum--;
      expect(
        rankCorpPlans(copy, c.reference, 7, undefined, undefined, true)
          .tieBreak,
      ).toBeUndefined();
    }
    for (const source of [scanner, corridor]) {
      for (const target of ["new_remote", "r1"]) {
        const legal = summary.legal.find(
          (a) => a.source === source && a.target === target,
        )!;
        expect(legal).toBeDefined();
        const measured = rows!.find(
          (row) => c.bindings[row.index]!.action === legal.id,
        )!;
        expect(measured).toBeDefined();
        if (mode === "decoder") {
          expect(measured.schedule?.opportunity?.rdFollowUp).toBeUndefined();
          expect(measured.hqTransfer).not.toBe("secured");
          continue;
        }
        expect(measured.hqTransfer).toBe("secured");
        expect(measured.total).toBeGreaterThan(prior.total);
        expect(measured.attack).toMatchObject({
          maximum: 4,
          rd: 1,
          terminal: false,
        });
        expect(measured.schedule).toMatchObject({
          kind: "second",
          access: 0,
          jointRez: source === scanner ? 7 : 4,
          opportunity: {
            spareClicks: 1,
            spareCredits:
              (source === scanner ? 5 : 8) - Number(target === "r1"),
            rdFollowUp: {
              install: 1,
              rez: source === scanner ? 4 : 7,
              margin: target === "r1" ? -1 : 0,
              status: target === "r1" ? "short" : "funded",
            },
            rdAfterSaving: { access: 1, maximum: 8, terminal: true },
          },
        });
      }
    }
  },
);

it("distinguishes spare funds behind both known ICE at the second click", () => {
  const { start, scanner, corridor, income } = singleRunPair();
  const state = play(
    start,
    read(start, "corp", "install_card", scanner, "new_remote"),
  );
  const { summary } = diagnose(state, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  const rows = validateCompetitionPriceReceipt(c).rows!;
  const price = (source: string, target?: string) => {
    const offer = summary.legal.find(
      (a) => a.source === source && a.target === target,
    )!;
    return rows.find((row) => c.bindings[row.index]!.action === offer.id)!;
  };
  const funding = price(income),
    hq = price(corridor, "hq"),
    rd = price(corridor, "rd");
  expect(funding.attack).toEqual(hq.attack);
  expect(hq.schedule?.opportunity?.rdFollowUp).toBeUndefined();
  expect(c.selected).toBe(funding.index);
  expect(c.competition).toMatchObject({
    reason: "change",
    tieBreak: { method: "funded_rd_followup" },
  });
  expect(funding.schedule).toMatchObject({
    kind: "second",
    jointRez: 7,
    opportunity: { spareCredits: 5 },
  });
  expect(hq.schedule).toMatchObject({
    kind: "second",
    jointRez: 7,
    opportunity: { spareCredits: 0 },
  });
  expect(rd.attack.rd).toBe(0);
  expect(rd.schedule).toMatchObject({ kind: "none", jointRez: 11, free: 1 });
});

it.each([
  { cash: 13, existing: false, swap: false },
  { cash: 13, existing: false, swap: true },
  { cash: 12, existing: false, swap: false },
  { cash: 13, existing: true, swap: false },
])(
  "checks both known ICE against the same deadline after funding %j",
  ({ cash, existing, swap }) => {
    const { start, scanner, corridor, agenda, income, top } = pairedIce(cash);
    const fortIce = swap ? corridor : scanner;
    const rdIce = swap ? scanner : corridor;
    const fort = existing ? "r1" : "r2";
    const funded = cash === 13 && !existing;
    releaseAiMatchRuntime(start.matchId);
    try {
      // Prescribe the fort and the operation. From this point H chooses
      // the installation, subsequent actions and every actual rez.
      let state = play(
        start,
        read(
          start,
          "corp",
          "install_card",
          fortIce,
          existing ? fort : "new_remote",
        ),
      );
      state = play(state, read(state, "corp", "play_operation", income));
      const step = () => diagnose(state, "Maestro", corp, true, true);
      state = step().state;
      expect(state.corp.servers.find((s) => s.id === fort)!.root).toContain(
        agenda,
      );
      expect(state.corp.credits).toBe(funded ? 17 : 16);
      state = play(state, read(state, "corp", "end_turn"));
      for (let i = 0; i < 4; i++)
        state = play(state, read(state, "runner", "gain_credit"));
      state = passRunnerAndDraw(state);
      expect(state.corp.hq).toContain(top);
      expect(state.runner.credits).toBe(11);
      const install = step();
      const c = install.summary.probe.search!.strategicChoice!;
      const chosen = validateCompetitionPriceReceipt(c).rows!.find(
        (row) => row.index === c.selected,
      )!;
      expect(install.summary.owner).toBe("corp.defend_servers");
      expect(
        install.state.corp.servers.find((s) => s.id === "rd")!.ice,
      ).toContain(rdIce);
      expect(chosen.schedule).toMatchObject({
        kind: funded ? "next" : "second",
        jointRez: 11,
        access: 0,
      });
      state = install.state;
      for (let i = 0; i < 2; i++) state = step().state;
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(
        funded ? 2 : 1,
      );
      const bothRuns = (s: typeof state, activate: boolean) => {
        s = play(s, read(s, "corp", "end_turn"));
        s = play(s, read(s, "runner", "start_run", undefined, fort));
        s = defendRun(s, fortIce);
        s = play(s, read(s, "runner", "start_run", undefined, "rd"));
        return defendRun(s, rdIce, activate);
      };
      state = bothRuns(state, true);
      if (funded) {
        expect(state.corp.credits).toBe(3);
        state = passRunnerAndDraw(state);
        for (let i = 0; i < 4; i++) state = step().state;
        expect(state.corp.scoreArea).toContain(agenda);
      } else {
        expect(state.corp.credits).toBe(4);
        verifyReplay(start, state);
        // Advancing twice instead of saving loses the second stop.
        releaseAiMatchRuntime(start.matchId);
        state = install.state;
        for (let i = 0; i < 2; ++i)
          state = play(state, read(state, "corp", "advance_card", agenda));
        state = bothRuns(state, false);
        expect(state.corp.credits).toBe(6);
        expect(state.cardInstances[rdIce]!.rezzed).toBe(false);
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);
