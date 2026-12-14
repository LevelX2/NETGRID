import fs from "node:fs";
import path from "node:path";
import { cardSpecSetIdsForDefinitionId } from "../packages/cards/src/engine/index.ts";
import { CARD_DEFINITIONS_BY_ID } from "../packages/engine/src/index.ts";
import {
  checkIcebreakerSet,
  ICEBREAKER_SET_REGRESSIONS,
} from "./lib/icebreaker-set-regressions.mjs";

const root = process.cwd();
const cards = Object.values(CARD_DEFINITIONS_BY_ID).filter(
  (card) => card.type === "program" && card.subtypes?.includes("icebreaker"),
);
const activeRunPath = readSource(
  "packages/ai/src/run-analysis/visible-run-breaker-path.ts",
);
const forbiddenActiveRunFallbacks = [
  "textBreakSubroutineAbility",
  "textPumpStrengthAbility",
  "breakerProfile",
];
const failures = forbiddenActiveRunFallbacks
  .filter((symbol) => activeRunPath.includes(symbol))
  .map((symbol) => `aktiver Icebreaker-Run nutzt weiterhin ${symbol}`);
for (const regression of ICEBREAKER_SET_REGRESSIONS) {
  const setFailures = checkIcebreakerSet(
    regression,
    CARD_DEFINITIONS_BY_ID,
    cardSpecSetIdsForDefinitionId,
  );
  failures.push(...setFailures);
  if (setFailures.length === 0)
    console.log(
      `Icebreaker-Set ${regression.setId}: ${regression.cardDefinitionIds.length} erwartete Breaker vorhanden.`,
    );
}
if (failures.length > 0) {
  console.error(
    `Icebreaker-Run-Semantik fehlgeschlagen:\n${failures.map((item) => `- ${item}`).join("\n")}`,
  );
  process.exitCode = 1;
} else {
  console.log(
    `Icebreaker-Run-Semantik: ${cards.length} aktive Breaker ohne Text- oder Hint-Fallback im Runpfad.`,
  );
}

function readSource(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}
