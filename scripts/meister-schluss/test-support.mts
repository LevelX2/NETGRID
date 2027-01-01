import type { evaluate, FinalRow } from "./evaluate.mts";

type Plan = Parameters<typeof evaluate>[0];
export type Winner = "corp" | "runner" | "draw" | "limit";
export function result(winner: Winner): FinalRow["reference"] {
  const limited = winner === "limit";
  return {
    kind: limited ? "action_limit" : "game_result",
    winner: limited ? "action_limit_reached" : winner,
    reason: limited ? undefined : "agenda_points",
    actions: limited ? 600 : 150,
    hash: "synthetic-" + winner,
    replay: true,
    points: {
      corp: winner === "corp" ? 7 : 0,
      runner: winner === "runner" ? 7 : 0,
    },
    ms: 100,
  };
}

// No real decks, seeds or journals. Build the declared 80 complete blocks
// independently of the private schedule and its preparation code.
export function sample(
  outcomes: (i: number, c: number, r: number) => [Winner, Winner],
) {
  const plan: Plan = {
    roster: {
      corp: ["c0", "c1", "c2", "c3"],
      runner: ["r0", "r1", "r2", "r3"],
    },
    starts: [],
    decks: {},
  };
  for (const side of ["corp", "runner"] as const) {
    for (const id of plan.roster[side]) {
      const metadata = {
        side,
        identityCardId: 1,
        deckHash: "deck-" + id,
        cardPoolSnapshotId: "test",
        formatProfileId: "unlimited",
      };
      plan.decks[id] = {
        ...metadata,
        name: id,
        deckSnapshotId: id,
        sourceDeckId: id,
        deckVersion: "1",
        immutable: true,
        rulesBaselineId: "test",
        cards: [],
        publicMetadata: { ...metadata, deckName: id },
        validation: {
          ok: true,
          issues: [],
          errors: [],
          warnings: [],
          agendaPoints: null,
          totalCards: 0,
        },
      };
    }
  }
  const rows = Array.from({ length: 1280 }, (_, i): FinalRow => {
    const c = Math.floor(i / 4) % 4,
      r = i % 4;
    const id = "test-" + i,
      corp = "c" + c,
      runner = "r" + r;
    plan.starts.push({
      start: {
        id,
        corp,
        runner,
        corpHash: "deck-" + corp,
        runnerHash: "deck-" + runner,
        seed: "game-" + i,
        simulationRngSeed: "choices-" + i,
      },
      order:
        (Math.floor(i / 16) + c + r) % 2
          ? ["reference", "pre_stage_2"]
          : ["pre_stage_2", "reference"],
    });
    const [a, b] = outcomes(i, c, r);
    return {
      id,
      corp,
      runner,
      pre_stage_2: result(a),
      reference: result(b),
      pairedMain: 1,
      first: a === b ? null : { index: 0, kind: "action", memoryChanges: [] },
      firstStateIndex: a === b ? null : 0,
      elapsed: { pre_stage_2: [], reference: [] },
    };
  });
  return { plan, rows };
}
