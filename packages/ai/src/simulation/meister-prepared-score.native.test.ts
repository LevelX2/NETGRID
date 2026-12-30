import { expect, it } from "vitest";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  projectedWindowRisk,
  scannerDecision,
  playNextCorpTurn,
  finishPreparedScore,
  defendRun,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

// With a Corridor at HQ as well, the two central rezzes cost 4 each.
// The Scanner costs 7, leaving exactly 5 only for the free installation.
it.each([
  { cash: 13, target: "new_remote", left: 5 },
  { cash: 17, target: "new_remote", left: 5 },
  { cash: 16, target: "new_remote", left: 4 },
  { cash: 17, target: "r1", left: 4 },
] as const)(
  "prices the protected HQ and the prepared fort together %j",
  ({ cash, target, left }) => {
    const { start, fork, place, agenda, scanner, corridor } = scannerDecision({
      cash,
      covered: true,
    });
    const site = target === "new_remote" ? "r2" : "r1";
    const gate = start.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
    releaseAiMatchRuntime(start.matchId);
    try {
      // H owns the entire successful line, including the decisive placement.
      // Keep the two near misses as controlled alternative first clicks.
      const placed =
        left === 5
          ? diagnose(fork, "Maestro", corp, true, true).state
          : place(target);
      expect(placed.corp.servers.find((s) => s.id === site)!.ice.at(-1)).toBe(
        scanner,
      );
      const { risk } = projectedWindowRisk(placed, false, site);
      expect(risk).toMatchObject({
        knowledge: "known",
        conditionalPointExposure: 0,
        jointRezCredits: 15,
      });
      let state = play(placed, read(placed, "corp", "end_turn"));
      if (cash !== 13)
        state = defendRun(
          play(state, read(state, "runner", "start_run", undefined, "hq")),
          gate,
        );
      state = defendRun(
        play(state, read(state, "runner", "start_run", undefined, "rd")),
        corridor,
      );
      expect(state.corp.credits - 7).toBe(left);
      state = playNextCorpTurn(state);
      expect(state.corp.servers.find((s) => s.id === site)!.root).toContain(
        agenda,
      );
      state = defendRun(
        play(state, read(state, "runner", "start_run", undefined, site)),
        scanner,
      );
      if (left === 5) {
        expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
        state = finishPreparedScore(state, agenda);
        expect(state.corp.credits).toBe(0);
      } else {
        state = playNextCorpTurn(state);
        expect(state.corp.scoreArea).not.toContain(agenda);
        expect(state.cardInstances[agenda]!.advancementCounters).toBeLessThan(
          5,
        );
      }
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

function preparedSixClickScore(cash: number) {
  const { start, place, corridor, scanner, agenda } = scannerDecision({ cash });
  const placed = place("new_remote");
  let state = play(placed, read(placed, "corp", "end_turn"));
  // Charge both activations even though the remote is still empty.
  for (const [site, ice] of [
    ["rd", corridor],
    ["r2", scanner],
  ] as const) {
    state = play(state, read(state, "runner", "start_run", undefined, site));
    state = play(state, read(state, "corp", "rez_ice", ice));
    state = play(state, read(state, "runner", "continue_run"));
    expect(state.run).toBeUndefined();
  }
  expect(state.corp.credits).toBe(cash - 8);
  return { start, agenda, initial: passRunnerAndDraw(state) };
}

it("keeps preparation eligible when the six-click score is one credit short", () => {
  const { start, initial, agenda } = preparedSixClickScore(12);
  const { summary, state } = diagnose(initial, "Maestro");
  const sibling = summary.legal.find(
    (a) => a.source === agenda && a.target === "r1",
  )!;
  const reason = summary.dispositions.find((d) => d.actionId === sibling.id)!;
  expect(reason.ownerModuleId).toBe("corp.score_agenda");
  expect(reason.evidenceCode).not.toContain(
    "corp_ready_score_sibling_dominates_preparation",
  );
  verifyReplay(start, state);
});

it("retains a six-click score after funding the R&D stop and the new fort", () => {
  const { start, agenda, initial } = preparedSixClickScore(13);
  let state = initial;
  // From here even the installation must be selected by H.
  releaseAiMatchRuntime(start.matchId);
  try {
    const placed = diagnose(state, "Maestro", corp, true, true);
    expect(placed.summary.owner).toBe("corp.score_agenda");
    const sibling = placed.summary.legal.find(
      (a) => a.source === agenda && a.target === "r1",
    )!;
    expect(
      placed.summary.dispositions.find((d) => d.actionId === sibling.id)
        ?.evidenceCode,
    ).toContain("corp_ready_score_sibling_dominates_preparation");
    state = placed.state;
    expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
      agenda,
    );
    for (let i = 0; i < 2; i++)
      state = diagnose(state, "Maestro", corp, true, true).state;
    expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
    state = play(state, read(state, "corp", "end_turn"));
    state = passRunnerAndDraw(state);
    for (let i = 0; i < 4; i++)
      state = diagnose(state, "Maestro", corp, true, true).state;
    expect(state.corp.scoreArea).toContain(agenda);
    expect(state.corp.credits).toBe(0);
    verifyReplay(start, state);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});
