import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { cyberpunkBreachFixture, hitOnHqId } from "../cyberpunk-breach/fixture";

export const angelGibsonId = 1266;
export const discardedNinjaId = 1189;
export const printedFiveEvent = 1200;
export const printedZeroEvent = hitOnHqId;

export function angelGibsonFixture({
  seed = "angel-discard-hq",
  targetCards = [493, 432, 102, 493],
}: { seed?: string; targetCards?: number[] } = {}) {
  const f = cyberpunkBreachFixture({
    seed,
    target: "hq",
    targetCards,
    cops: 0,
    solos: 0,
    cardId: angelGibsonId,
  });
  const before = f.before;
  before.runner.credits = 6;
  before.runner.clicks = 3;
  const hand = [
    { definitionId: discardedNinjaId, id: "angel-priced-program" },
    { definitionId: printedFiveEvent, id: "angel-priced-prep" },
    { definitionId: printedZeroEvent, id: "angel-zero-prep" },
  ];
  for (const card of hand)
    addRunnerHandCard(before, card.id, card.definitionId);
  const installed = apply(
    before,
    "runner",
    (a) => a.type === "install_card" && a.source === f.source,
  );
  return { ...f, before: installed, hand };
}
