import { isScoreFortLayer } from "../plans/corp-strategic-offers";
import { acceptsRdRace, scoreRaceAdjustment } from "./corp-plan-ranking";
import type { compareCorpStrategies } from "../plans/corp-strategy-choice";

type Choice = ReturnType<typeof compareCorpStrategies>["receipt"];

// An ordinary block still forbids changing the winner. Match the private
// evidence to the exact comparison or the newly quoted, same-turn install.
export function provesRdPriorityChange(c: Choice) {
  const proof = c.protectedFortPrices,
    option = c.options[c.selected];
  const base = c.options[c.reference],
    priority = c.bindings[c.selected]?.priority;
  if (
    c.block !== "priority" ||
    c.values ||
    !proof?.scoreRace ||
    !option ||
    c.selected === c.reference ||
    c.bindings[c.reference]?.priority !== "P2" ||
    base?.site !== "rd" ||
    base.defense?.kind !== "generic" ||
    base.defense.pressure !== "terminal" ||
    option.role !== "score"
  )
    return false;
  const follow = proof.followUp;
  if (follow) {
    const adjustment = scoreRaceAdjustment(follow.schedule);
    const end = option.outlook;
    return (
      !c.competition &&
      proof.reason === "single_known" &&
      priority === "P3" &&
      base.defense.phase === "draw_for_ice" &&
      option.provider === "score" &&
      follow.index === c.selected &&
      end?.stop === "turn_complete" &&
      end.steps.length === 2 &&
      end.steps[0]?.type === "install_card" &&
      end.steps[1]?.type === "advance_card" &&
      !!adjustment &&
      adjustment.price === follow.price &&
      adjustment.timing === follow.timing &&
      follow.timing > follow.price + 1e-9
    );
  }
  const receipt = c.competition,
    rows = receipt?.rows;
  const prior = rows?.find((row) => row.index === c.reference);
  const winner = rows?.find((row) => row.index === c.selected);
  return (
    proof.soleRd &&
    proof.reason === "change" &&
    priority === "P4" &&
    base.defense.phase === "install_ice" &&
    isScoreFortLayer(option) &&
    receipt?.reason === "change" &&
    "rdRace" in receipt &&
    !!receipt.rdRace &&
    receipt.leaders.length === 1 &&
    receipt.leaders[0] === c.selected &&
    !!prior &&
    !!winner &&
    acceptsRdRace(winner, prior)
  );
}
