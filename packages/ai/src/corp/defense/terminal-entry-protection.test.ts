import { describe, expect, it } from "vitest";
import {
  strongerFundedTerminalEntry,
  type TerminalEntryProtection,
} from "./terminal-entry-protection";

function access(credits: number, numerator = 1) {
  return {
    runnerAccessSuccessProbability: { numerator, denominator: 1 },
    runnerCreditsRemainingOnBestAccessPath: credits,
  };
}

function entrance(
  credits: number,
  rezCredits: number,
  rezAgendaPoints = 0,
): TerminalEntryProtection {
  return { access: access(credits), rezCredits, rezAgendaPoints };
}

function installation(
  serverId: string,
  path: ReturnType<typeof access>,
  creditsAfterDefense: number,
  agendaPointsAfterDefense = 3,
  scoreReserveCredits = 0,
) {
  return {
    serverId,
    access: path,
    creditsAfterDefense,
    agendaPointsAfterDefense,
    scoreReserveCredits,
  };
}

describe("joint protection for the entrances to the same terminal access", () => {
  const entrances = new Map([
    ["hq", entrance(3, 2, 1)],
    ["rd", entrance(5, 1)],
    ["archives", entrance(7, 0)],
  ]);
  const direct = installation("hq", access(0, 0), 5, 2);
  const archives = installation("archives", access(4), 7);
  const rd = installation("rd", access(0, 0), 6);

  it("addresses the weakest entrance even when a different installation stops its own path", () => {
    expect(strongerFundedTerminalEntry(entrances, direct, [rd, archives])).toBe(
      archives,
    );
    expect(strongerFundedTerminalEntry(entrances, direct, [archives, rd])).toBe(
      archives,
    );
  });

  it("retains the combined credit and agenda-point cost of the other defenses", () => {
    const tooFewCredits = installation("archives", access(0, 0), 6, 3);
    const tooFewAgendaPoints = installation("archives", access(0, 0), 7, 0);
    const competingReserve = installation("archives", access(0, 0), 7, 3, 5);
    for (const alternative of [
      tooFewCredits,
      tooFewAgendaPoints,
      competingReserve,
    ]) {
      expect(
        strongerFundedTerminalEntry(entrances, direct, [alternative]),
      ).toBeUndefined();
    }
  });

  it("compares the next weakest path when the worst path remains identical", () => {
    const sharedWorst = new Map(entrances).set("rd", entrance(7, 1));
    expect(strongerFundedTerminalEntry(sharedWorst, direct, [archives])).toBe(
      archives,
    );
  });
});
