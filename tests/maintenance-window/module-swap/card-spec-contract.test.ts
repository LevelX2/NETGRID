import { expect, it } from "vitest";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r29_module-swap.card-spec";
import { engineCardByDefinitionId } from "../../../packages/cards/src/engine";
import { planningCardByDefinitionId } from "../../../packages/cards/src/planning";

it("is the unchanged bilingual zero-cost Uncommon event in normal Maintenance Window discovery", () => {
  expect(cardSpec.identity).toMatchObject({
    cardDefinitionId: 653,
    title: "Module Swap",
    cardType: "event",
    side: "runner",
  });
  expect(cardSpec.text.localizations.de.title).toBe("Modulwechsel");
  expect(cardSpec.text.rulesText).toContain(
    "As an additional play cost, return the chosen installed program to your hand.",
  );
  expect(cardSpec.text.localizations.de.rulesText).toContain(
    "Als zusätzliche Spielkosten nimm das gewählte installierte Programm auf die Hand.",
  );
  expect(cardSpec.engine.characteristics.playCost).toEqual({
    kind: "fixed",
    credits: 0,
  });
  expect(cardSpec.printings[0]).toMatchObject({
    rarity: "uncommon",
    setId: "maintenance-window",
  });
  expect(
    engineCardByDefinitionId(653)?.engine.runnerEventTargetedEffect?.kind,
  ).toBe("return_installed_program_then_install_grip_program");
  expect(planningCardByDefinitionId(653)?.cardDefinitionId).toBe(653);
});
