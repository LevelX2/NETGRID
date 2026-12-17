import { getLegalActions } from "@netgrid/engine";
import { expect, it } from "vitest";
import { insideInformationFixture, preventSubroutine } from "../../../tests/cards/inside-information/fixture";
import { rifleBoost, riflePass, rifleRoll } from "../../../tests/cards/rifle/fixture";
import { actionButtonLabel } from "./action-board/action-label";

it.each([
  ["de", "Subroutine 1 verhindern", "Subroutine 2 verhindern", "Würfeln", "Stärke"],
  ["en", "Prevent subroutine 1", "Prevent subroutine 2", "Roll", "strength"],
  ["fr", "Neutraliser la sous-routine 1", "Neutraliser la sous-routine 2", "Lancer le dé", "force"],
] as const)("keeps the exact prevention target and distinct Rifle modes visible in %s", (locale, first, second, roll, boost) => {
  const { encountered } = insideInformationFixture({ temporary: false, target: "mixed" });
  const offers = getLegalActions(encountered, "runner").filter((a) => a.payload?.runnerAbility === preventSubroutine);
  expect(offers.map((a) => actionButtonLabel(a, undefined, locale))).toEqual([first, second]);
  const { encounter } = rifleRoll(4);
  const modes = getLegalActions(encounter, "runner");
  expect(actionButtonLabel(modes.find((a) => a.payload?.runnerAbility === riflePass)!, undefined, locale)).toContain(roll);
  expect(actionButtonLabel(modes.find((a) => a.payload?.runnerAbility === rifleBoost)!, undefined, locale)).toContain(boost);
});
