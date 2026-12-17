import type { OpeningDefense } from "../corp/defense/corp-opening-defense";
import type { CorpTurnInput, CorpTurnRoute } from "./corp-turn-evaluation";
import type { CorpAllocationValues } from "./corp-allocation-evaluation";

export type CorpDefenseInput = Readonly<{
  schema: "corp-opening-defense-v1";
  turn: CorpTurnInput;
  score: OpeningDefense;
  central: OpeningDefense;
}>;
export type CorpDefenseTrial = {
  evaluateDefense: (input: CorpDefenseInput) => CorpAllocationValues;
  capture: (receipt: {
    input: CorpDefenseInput;
    values: CorpAllocationValues;
    confirmed: "central" | "score";
  }) => void;
};

// The full installation bill remains a stress test. Only use the funded
// runner-window assessment to credit an agenda or charge liquid resources.
export function evaluateDefenseTurn(
  input: CorpDefenseInput,
): CorpAllocationValues {
  function value(route: CorpTurnRoute, profile: OpeningDefense) {
    const a = route.agenda,
      hold = profile.keepingScore;
    function utility(
      choice: OpeningDefense["defenseFirst"],
      reserve: number,
      reward: number,
    ) {
      return (
        -choice.exposure -
        Number(choice.terminal) * 7 +
        reward +
        0.1 * Math.min(3, route.cash - choice.rez - reserve)
      );
    }
    const defense = utility(profile.defenseFirst, 0, 0);
    if (!a || !hold || hold.agendaAccess !== 0 || a.clicks > a.nextClicks)
      return defense;
    return Math.max(defense, utility(hold, a.requiredBeforeNextTurn, a.points));
  }
  return {
    central: value(input.turn.central, input.central),
    score: value(input.turn.score, input.score),
  };
}
