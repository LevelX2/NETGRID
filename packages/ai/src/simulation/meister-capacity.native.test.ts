import { expect, it } from "vitest";
import { validateGameState } from "@netgrid/engine";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { installRunnerHardwareForTest } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import {
  campaignOpening,
  chooseRunDefense,
  corp,
  diagnose,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { placementTie } from "./corp-plan-ranking";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";

// Independent game with the visible fork of the congested HQ. Neither
// the historical draw order nor the Runner hand is part of the fixture.
function congestion(
  clicks: number,
  cash: number,
  stage: "early" | "asset",
  runnerCash: number,
) {
  const state = campaignOpening();
  state.matchId = "meister-capacity";
  state.turnSerial = state.corpDevelopment.turnSerial = 27;
  state.corp.clicks = clicks;
  const b = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(cash)
    .withRunnerCredits(runnerCash)
    .withRezzedCorpIceOnServer("hq", 450)
    .withRezzedCorpIceOnServer("hq", 475)
    .withCorpIceOnServer("hq", 451)
    .withCorpRemoteRoot("hq", 578)
    .withCorpIceOnServer("rd", 491)
    .withRezzedCorpIceOnServer("rd", 444)
    .withRezzedCorpIceOnServer("rd", 442)
    .withCorpRemoteRoot("rd", 582, 0, { faceup: true, rezzed: true })
    .withCorpIceOnServer("r1", 490)
    .withCorpIceOnServer("r2", 457)
    .withRunnerProgramInstalled(141)
    .withRunnerProgramInstalled(252)
    .withRunnerResourceInstalled(378);
  state.runner.memoryUsed = 2;
  for (const id of [341, 336, 351]) installRunnerHardwareForTest(state, id);
  function take(def: number) {
    const id = state.corp.rd.find(
      (i) => state.cardInstances[i]!.definitionId === def,
    )!;
    expect(id).toBeDefined();
    removeFromAllZones(state, id);
    return id;
  }
  function stolen(def: number) {
    const id = take(def);
    state.runner.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }
  function hand(def: number) {
    const id = take(def);
    state.corp.hq.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    });
  }
  function wall(def: number, site: "r1" | "rd" | "r2") {
    const id = take(def);
    state.corp.servers
      .find((s) => s.id === site)!
      .ice.splice(site === "rd" ? 2 : 1, 0, id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "serverIce", serverId: site },
      faceup: false,
      rezzed: false,
    });
  }
  // Install the wall immediately inside the active scanner.
  wall(450, "rd");

  stolen(432);
  for (const def of [424, 432, 431, 424]) hand(def);
  if (stage === "asset") {
    wall(444, "r1");
    stolen(405);
    b.withCorpIceOnServer("r3", 477).withCorpRemoteRoot("hq", 572, 0, {
      faceup: true,
      rezzed: true,
    });
    wall(477, "r2");
    hand(529);
    hand(521);
  } else {
    hand(405);
    hand(541);
  }
  expect(validateGameState(state).errors).toEqual([]);
  return state;
}
it.each([2, 3])(
  "converts the proposed capacity project into five paid counters and a score after a pass (clicks %i)",
  (clicks) => {
    const start = congestion(clicks, 11 - clicks, "early", 8);
    const agenda = start.corp.hq.find(
      (i) => start.cardInstances[i]!.definitionId === 405,
    )!;
    releaseAiMatchRuntime(start.matchId);
    try {
      let state = start;
      const steps: string[] = [];
      for (
        let i = 0;
        i < clicks + 9 && !state.corp.scoreArea.includes(agenda);
        i++
      ) {
        if (state.activeSide === "runner") state = passRunnerAndDraw(state);
        // Isolate the module proposal up to placement. The free comparison
        // below prices the alternative of holding the same agenda in HQ.
        const placed = state.corp.servers.some((s) => s.root.includes(agenda));
        const r = diagnose(state, "Maestro", corp, placed, true);
        const s = r.summary,
          x = s.legal.find((a) => a.id === s.choice)!;
        if (x.definition === 405) {
          steps.push(x.type);
          if (x.type === "install_card") expect(x.target).toBe("r2");
        }
        state = r.state;
        if (clicks === 3 && i === 1) expect(x.type).toBe("gain_credit");
        if (i === clicks - 1)
          expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
            agenda,
          );
      }
      expect(steps).toEqual([
        "install_card",
        ...Array(5).fill("advance_card"),
        "score_agenda",
      ]);
      expect(state.corp.scoreArea).toContain(agenda);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it.each([false, true])(
  "prices the payable wall against holding the agenda with a visible breaker (reverse %s)",
  (reverse) => {
    const start = congestion(1, 10, "early", 8);
    // Score proposes the affordable conversion. In the full comparison
    // the visible breaker makes that installation worse than holding HQ.
    const recommended = diagnose(
      start,
      "Maestro",
      corp,
      false,
      false,
      reverse,
    ).summary;
    expect(
      recommended.legal.find((a) => a.id === recommended.choice),
    ).toMatchObject({
      type: "install_card",
      definition: 405,
      target: "r2",
    });
    const { summary: s } = diagnose(
      start,
      "Maestro",
      corp,
      true,
      false,
      reverse,
    );
    const c = s.probe.search!.strategicChoice!;
    const rows = validateCompetitionPriceReceipt(c).rows!;
    const offer = rows.find(
      (r) => c.bindings[r.index]!.action === recommended.choice,
    )!;
    const winner = rows.find((r) => r.index === c.selected)!;
    expect(offer.attack.exposure).toBe(2);
    expect(winner.attack.exposure).toBe(0);
    expect(winner.total).toBeGreaterThan(offer.total);
    expect(s.legal.find((a) => a.id === s.choice)!.type).toBe("gain_credit");
  },
);

it.each([8, 10])(
  "does not offer an unfunded or immediately winning steal (cash %i)",
  (cash) => {
    const start = congestion(1, cash, "early", 8);
    if (cash === 10) start.agendaPointsToWin = 6;
    expect(validateGameState(start).errors).toEqual([]);
    const { summary: s } = diagnose(start, "Maestro");
    const options = s.legal.filter(
      (a) => a.definition === 405 && a.type === "install_card",
    );
    expect(options.length).toBeGreaterThan(0);
    expect(options.some((a) => a.id === s.choice)).toBe(false);
  },
);

it("reassesses the actual run on the exposed agenda", () => {
  const start = congestion(1, 10, "early", 8);
  try {
    // Isolate the defensive response after the proposed placement.
    const laid = diagnose(start, "Maestro", corp, false).state;
    const wait = diagnose(laid, "Maestro", corp, true, true).state;
    const run = play(wait, read(wait, "runner", "start_run", undefined, "r2"));
    const response = chooseRunDefense(run);
    const ice = run.corp.servers.find((s) => s.id === "r2")!.ice[0]!;
    const rez = read(run, "corp", "rez_ice", ice);
    expect(response.actionId).toBe(rez.actionId);
    const defended = play(run, response);
    expect(defended.corp.credits).toBe(5);
    verifyReplay(start, defended);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it("releases all three stalled sites and compares their funded defenses", () => {
  const start = congestion(1, 10, "asset", 14);
  const { summary: s } = diagnose(start, "Maestro");
  const { rows } = validateCompetitionPriceReceipt(
    s.probe.search!.strategicChoice!,
  );
  const sites = rows!.flatMap((r) => (r.placement ? [r.placement] : []));
  expect(sites).toHaveLength(8);
  const wallSupport = rows!.filter(
    (r) => r.placement?.effort.trashCredits === 1,
  );
  const exposed = wallSupport.find((r) => r.placement!.server === "r4")!;
  const better = placementTie(wallSupport, exposed);
  expect(better?.comparisons[0]?.criterion).toBe("funded_break");
  expect(
    wallSupport.find((r) => r.index === better!.selected)?.placement,
  ).toMatchObject({ server: "r2", reserved: false });
  // A real reservation still rules that site out.
  const leased = wallSupport.map((r) =>
    r.index === better!.selected
      ? { ...r, placement: { ...r.placement!, reserved: true } }
      : r,
  );
  const next = placementTie(leased, exposed);
  expect(
    leased.find((r) => r.index === next!.selected)?.placement?.server,
  ).toBe("r3");
  expect([
    ...new Set(sites.filter((p) => p.reserved).map((p) => p.server)),
  ]).toEqual([]);
  expect(s.legal.find((a) => a.id === s.choice)).toMatchObject({
    type: "install_card",
    target: "r1",
  });
});

it("waits with an exposed passive modifier even with active ICE on other servers", () => {
  const start = congestion(1, 10, "asset", 14);
  const card = start.corp.hq.find(
    (i) => start.cardInstances[i]!.definitionId === 529,
  )!;
  const open = play(
    start,
    read(start, "corp", "install_card", card, "new_remote"),
  );
  const { summary: s, state } = diagnose(open, "Maestro");
  expect(
    s.legal.some((a) => a.type === "rez_card" && a.definition === 529),
  ).toBe(true);
  expect(s.legal.find((a) => a.id === s.choice)?.type).toBe("end_turn");
  expect(state.cardInstances[card]!.rezzed).toBe(false);
  expect(state.corp.credits).toBe(10);
  const run = play(state, read(state, "runner", "start_run", undefined, "rd"));
  expect(read(run, "corp", "rez_card", card)).toBeDefined();
  verifyReplay(start, run);
});
