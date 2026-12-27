import guides from "../data/decks/standard-deck-guides-2.0.0.json";
import catalog from "../data/decks/standard-deck-catalog-1.0.0.json";
import { bindEditorFacts } from "../apps/web/app/api/decks/strategy-profile/first-blood-editor";
import { deriveFirstBloodPaths } from "../packages/ai/src/first-blood";

// Triage only. Guide mentions (including negations and generic advice) are
// review prompts, never inputs to identification, confidence or AI support.
const mentions = {
  agenda_points: /\bagendas?\b|\bscor(?:e|es|ing)\b|multi[- ]?access/i,
  bad_publicity: /bad publicity/i,
  empty_rd_draw: /exhaustion|empty R&D|deck[- ]?out/i,
  flatline: /flatline|tag[- ]and[- ]bag|lethal|\bkill\b|meat damage/i,
};
type Goal = keyof typeof mentions;

const rows = catalog.decks
  .filter((d) => d.status === "active")
  .map((d) => {
    const id = d.standardDeckId;
    const matches = guides.guides.filter(
      (g) => g.standardDeckId === id && g.sourceDeckVersion === d.version,
    );
    if (matches.length !== 1 || (d.side !== "corp" && d.side !== "runner"))
      throw Error(id);
    const input = bindEditorFacts({
      ...d,
      side: d.side,
      deckVersion: d.version,
      deckId: id,
      createdAt: catalog.curatedAt,
      updatedAt: catalog.curatedAt,
    });
    if (input.status !== "ready") throw Error(id);
    const { strategy } = deriveFirstBloodPaths(input.calculate());
    const guide = matches[0]!.contentByLocale.en;
    const text = [guide.summary, guide.deckIdea, guide.gamePlan.endgame].join(
      " ",
    );
    const goals: Goal[] =
      d.side === "corp"
        ? ["agenda_points", "flatline"]
        : ["agenda_points", "bad_publicity", "empty_rd_draw"];
    const differences = [];
    for (const goal of goals) {
      const mentioned = mentions[goal].test(text);
      const paths = strategy.paths.filter(
        (p) => p.goal === goal && p.position !== "contribution",
      );
      if (mentioned && !paths.length)
        differences.push({ goal, reason: "no_route" });
      else if (mentioned && paths.every((p) => p.position === "secondary"))
        differences.push({ goal, reason: "secondary_only" });
      else if (!mentioned && paths.some((p) => p.position !== "secondary"))
        differences.push({ goal, reason: "no_explicit_mention" });
    }
    return {
      id,
      side: d.side,
      version: d.version,
      identification: strategy.identification,
      paths: strategy.paths.map(
        ({ id, goal, position, signal, sourceIds }) => ({
          id,
          goal,
          position,
          signal,
          sourceIds,
        }),
      ),
      open: strategy.cards
        .filter((c) => c.assignment === "open")
        .map((c) => c.cardId),
      differences,
    };
  });
console.log(JSON.stringify(rows, null, 2));
