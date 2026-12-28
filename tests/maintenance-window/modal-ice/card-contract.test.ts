import { expect, it } from "vitest";
import { assertCardSpecContract } from "../../../packages/cards/src/index";
import { planningCardWithFactsByDefinitionId } from "../../../packages/cards/src/planning/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { cardSpec as argus } from "../../../packages/cards/src/specs/maintenance-window/mw_c11_argus.card-spec";
import { cardSpec as iris } from "../../../packages/cards/src/specs/maintenance-window/mw_c12_iris.card-spec";
import { deriveCardSpecAiHint } from "../../../packages/ai/src/card-spec-ai-hint-compiler";

it.each([
  [
    658,
    argus,
    1,
    3,
    ["sentry", "bloodhound"],
    "9ac1c112-63b7-412a-bae3-79d8163092d5",
    "bbc6c6c444b7bdd229d69024482271e9903ab9cc140757ce370ad426da887352",
  ],
  [
    659,
    iris,
    2,
    4,
    ["code_gate"],
    "0806d8d5-dbb7-40cf-ab88-ed40e161cf80",
    "bc271f328f3d6c22d6c9e748467efeed60f523b262b8d7e4b3e2618f109f63ae",
  ],
] as const)(
  "normal discovery binds modal ICE %s to its exact bilingual canonical revision",
  (id, spec, rez, strength, subtypes, revision, hash) => {
    expect(() => assertCardSpecContract(spec)).not.toThrow();
    expect(getPublicCardView(id)?.title).toBe(spec.identity.title);
    expect(spec.publication.status).toBe("active");
    expect(spec.printings).toContainEqual(
      expect.objectContaining({
        printingId:
          id === 658
            ? "maintenance_window_mw-c11"
            : "maintenance_window_mw-c12",
        setId: "maintenance-window",
        rarity: "uncommon",
      }),
    );
    expect(spec.engine.characteristics.numeric.rezCost).toBe(rez);
    expect(spec.engine.characteristics.strength).toEqual({
      kind: "fixed",
      value: strength,
    });
    expect(spec.engine.characteristics.subtypes).toEqual(subtypes);
    expect(spec.engine.maintenance.repair).toEqual({
      actions: 1,
      credits: 2,
      timing: "owner_main_outside_run",
    });
    expect(spec.rules.references[0]!.note).toContain(revision);
    expect(spec.rules.references[1]!.reference).toContain(hash);
    expect(spec.text.rulesText).toContain("Overload:");
    expect(spec.text.rulesText).toContain("Maintenance:");
    expect(spec.text.localizations.de.rulesText).toContain("Überlastung:");
    expect(spec.text.localizations.de.rulesText).toContain("Wartung:");
    expect(JSON.stringify(spec)).not.toContain("\uFFFD");
    expect(spec.engine.printedSubroutines).toHaveLength(1);
    expect(
      spec.engine.printedSubroutines[0]!.modes.map((mode) => mode.costs),
    ).toEqual([[], [{ kind: "enter_maintenance", amount: 1 }]]);
    const hint = deriveCardSpecAiHint(planningCardWithFactsByDefinitionId(id)!);
    expect(hint.aiSupportStatus).toBe("ai_supported");
    expect(hint.roles).toContain("taxing_ice");
    expect(
      hint.targetProfiles?.some(
        (profile) =>
          "kind" in profile &&
          profile.kind === "mode_choice" &&
          profile.timing === "encounter_resolution",
      ),
    ).toBe(true);
    expect(hint.functionSignals).toContain("maintenance.cost_disables_source");
  },
);
it("keeps the two printed Iris fees as alternatives, not a five-credit aggregate", () => {
  expect(
    iris.engine.printedSubroutines[0]!.modes.map(
      (mode) => mode.subroutine.amount,
    ),
  ).toEqual([1, 4]);
  const hint = deriveCardSpecAiHint(planningCardWithFactsByDefinitionId(659)!);
  expect(
    hint.effects?.filter(
      (effect) => effect.target === "corp_ice.exclusive_pay_or_end_run_modes",
    ),
  ).toEqual([expect.objectContaining({ amountKind: "dynamic" })]);
});

it("publishes the accepted Argus text in all three languages with one unchanged maintenance cost", () => {
  const text = getPublicCardView(658)!.localizations!;
  expect(text.de.rulesText).toBe(argus.text.localizations.de.rulesText);
  expect(text.en.rulesText).toBe(argus.text.rulesText);
  expect(text.fr!.rulesText).toBe(argus.text.localizations.fr.rulesText);
  for (const edition of [text.de, text.en, text.fr!]) {
    expect(edition.rulesText.match(/\d+/gu)).toEqual(
      text.en.rulesText.match(/\d+/gu),
    );
    expect(edition.rulesText.trim()).toMatch(/\([^()]+\)$/u);
  }
  expect(argus.engine.maintenance.repair).toEqual({
    actions: 1,
    credits: 2,
    timing: "owner_main_outside_run",
  });
});
