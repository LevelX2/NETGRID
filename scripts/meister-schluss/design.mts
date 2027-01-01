// Offline preparation only. There is deliberately no game runner here.
// Family names, native deck snapshots and both seed streams stay private.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import catalog from "../../data/decks/standard-deck-guides-2.0.0.json";
import { familySimilarity } from "../corp-g2-design.mts";
import { design, hash, prepare } from "../corp-paired-decks.mts";
import { source } from "../meister-zwischen/design.mts";
import type { Start } from "../meister-c3/development.mts";
import type { Method } from "../meister-zwischen/capture.mts";

type Roster = { corp: string[]; runner: string[] };
export const arms = [
  "pre_stage_2",
  "reference",
] as const satisfies readonly Method[];
export const repetitions = 80;
export const families = 4;
export const size = families * families * repetitions;

function describe(id: string) {
  const d = prepare(id);
  const guide = catalog.guides.find((g) => g.standardDeckId === id);
  assert(
    guide && guide.sourceDeckVersion === d.version,
    "missing or stale deck guide: " + id,
  );
  return {
    ...d,
    id,
    guideHash: hash(guide),
    strategyIds: guide.analysis.primaryStrategyIds,
    keyCardIds: guide.contentByLocale.de.keyCards.map((k) => k.cardId),
  };
}

// Reserve even the older paired study's holdouts. The additional three
// lists appeared in the technical counterexamples before stage four.
const known = () =>
  [
    ...new Set([
      ...Object.keys(design().decks),
      "standard_corp_neon_escrow",
      "standard_runner_deep_market_engine",
      "standard_runner_redline_riot",
    ]),
  ].map(describe);

export function schedule(roster: Roster, salt: string) {
  assert(salt.length >= 16);
  const earlier = known();
  const reserved: ReturnType<typeof describe>[] = [];
  const comparisons = [];
  for (const side of ["corp", "runner"] as const) {
    const ids = roster[side];
    assert.equal(ids.length, families);
    for (const id of ids) {
      const row = describe(id);
      assert.equal(row.side, side);
      for (const other of [...earlier, ...reserved].filter(
        (d) => d.side === side,
      )) {
        const similarity = familySimilarity(row, other);
        assert(
          row.contentHash !== other.contentHash && !similarity.near,
          "overlapping family: " + id + " / " + other.id,
        );
        comparisons.push({ id, other: other.id, ...similarity });
      }
      reserved.push(row);
    }
  }
  const decks = Object.fromEntries(reserved.map((d) => [d.id, d.snapshot]));
  const starts: { start: Start; order: (typeof arms)[number][] }[] = [];
  for (let block = 0; block < repetitions; block++) {
    // Every block covers the whole cross. Each deck plays twice per
    // order per block. Each cell reverses order on its next occurrence.
    for (let c = 0; c < families; c++)
      for (let r = 0; r < families; r++) {
        const corp = roster.corp[c]!,
          runner = roster.runner[r]!;
        const id =
          "meister-final-" +
          salt.slice(0, 8) +
          "-" +
          String(starts.length + 1).padStart(4, "0");
        const order = [...arms];
        if ((block + c + r) % 2) order.reverse();
        starts.push({
          order,
          start: {
            id,
            corp,
            runner,
            corpHash: decks[corp]!.deckHash,
            runnerHash: decks[runner]!.deckHash,
            seed: hash([salt, id, "engine"]),
            simulationRngSeed: hash([salt, id, "ai"]),
          },
        });
      }
  }
  assert.equal(
    new Set(
      starts.flatMap(({ start }) => [start.seed, start.simulationRngSeed]),
    ).size,
    2 * size,
  );
  return {
    stage: "preparation" as const,
    candidate: arms[1],
    baseline: arms[0],
    roster,
    decks,
    comparisons,
    familyGuides: reserved.map(
      ({ id, guideHash, strategyIds, keyCardIds }) => ({
        id,
        guideHash,
        strategyIds,
        keyCardIds,
      }),
    ),
    salt,
    starts,
    pairs: size,
    limit: 600,
    difficulty: "hard",
    format: "unlimited",
    agendaPointsToWin: 7,
    details: false,
  };
}
export type Schedule = ReturnType<typeof schedule>;

if (import.meta.main) {
  const [rosterPath, file] = process.argv.slice(2);
  assert(
    rosterPath && file,
    "design.mts <private roster.json> <private draft.json>",
  );
  const code = source();
  assert.equal(code.files.length, 0, "use a clean production tree");
  const draft = {
    base: code.base,
    ...schedule(JSON.parse(readFileSync(rosterPath, "utf8")), randomUUID()),
  };
  const digest = hash(draft);
  writeFileSync(file, JSON.stringify({ ...draft, digest }), { flag: "wx" });
  console.log({
    base: code.base,
    pairs: size,
    checks: draft.comparisons.length,
    digest,
  });
}
