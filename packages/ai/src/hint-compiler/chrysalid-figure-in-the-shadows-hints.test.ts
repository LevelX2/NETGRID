import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import { deriveCardSpecAiHint } from "../card-spec-ai-hint-compiler";

it("describes normal-cost HQ installation at either window and a distinct, repeatable Sysop move", () => {
  const entry = listPlanningCardsWithFacts().find((e) => e.facts.id === 1010);
  expect(entry).toBeDefined();
  const hint = deriveCardSpecAiHint(entry!);
  expect(hint.planRoles).toEqual(
    expect.arrayContaining(["protect_hq", "protect_remote"]),
  );
  expect(hint.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "install",
        timing: "action",
        target: "sysop_from_hq",
        installCost: "normal",
      }),
      expect.objectContaining({
        kind: "install",
        timing: "start_of_run",
        target: "sysop_from_hq",
        installCost: "normal",
      }),
      expect.objectContaining({
        kind: "rez",
        timing: "start_of_run",
        target: "installed_sysop_from_hq",
      }),
      expect.objectContaining({
        kind: "remote_protection",
        timing: "action",
        target: "move_other_rezzed_sysop_then_optional_rez",
        repeatable: true,
      }),
    ]),
  );
  expect(hint.requiredMechanics).toEqual(
    expect.arrayContaining([
      "install_sysop_from_hq_then_rez",
      "move_rezzed_sysop_to_other_fort",
      "optional_rez",
    ]),
  );
});
