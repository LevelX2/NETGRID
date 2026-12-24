import { describe, expect, it } from "vitest";
import {
  capabilityKey,
  createCapabilityIdentityRegistry,
} from "./capability-identity";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "./card-spec-validation";
import type { CardSpec } from "./contracts";
import { cardSectionFingerprints } from "./fingerprints";
import {
  projectEngineCard,
  projectPlanningCard,
  projectPublicCard,
} from "./projections";
import { canonicalSerialize, SerializableContractError } from "./serializable";
import { minimalCardSpec } from "./test-fixtures";

const gainKey = capabilityKey("gain");
const resolveCapabilityId = createCapabilityIdentityRegistry([
  [901, "gain"],
]).idFor;

function bilingualCardSpec(): CardSpec {
  const spec = minimalCardSpec();
  spec.identity.title = "Nightjar";
  spec.text = {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Gain 1 credit.",
    subtitle: "Emergency route",
    flavorText: "A way through.",
    reminderText: "Resolve this effect once.",
    markCounterDisplay: {
      id: "maintenance",
      label: "Maintenance",
      ariaLabelName: "maintenance markers",
    },
    capabilityText: [{ capabilityKey: gainKey, actionLabel: "Gain credit" }],
    localizations: {
      de: {
        title: "Nachtschwalbe",
        rulesText: "Erhalte 1 Credit.",
        subtitle: "Notfallroute",
        flavorText: "Ein Weg führt hindurch.",
        reminderText: "Löse diesen Effekt einmal aus.",
        markCounterDisplay: {
          id: "maintenance",
          label: "Wartung",
          ariaLabelName: "Wartungsmarker",
        },
        capabilityText: [
          { capabilityKey: gainKey, actionLabel: "Credit erhalten" },
        ],
      },
    },
  };
  spec.engine.abilities = [
    {
      kind: "on_play",
      capabilityKey: gainKey,
      addressability: ["action"],
      costs: "printed",
      effects: [],
    },
  ];
  return spec;
}

function mutatePath(spec: CardSpec, path: string, value: unknown): void {
  const keys = path.split(".");
  let record = spec as unknown as Record<string, unknown>;
  for (const key of keys.slice(0, -1))
    record = record[key] as Record<string, unknown>;
  const key = keys.at(-1)!;
  if (value === undefined) delete record[key];
  else record[key] = value;
}

describe("complete bilingual card text", () => {
  it("roundtrips and deeply freezes one English source and its German edition", () => {
    const spec = bilingualCardSpec();
    const roundtripped = JSON.parse(canonicalSerialize(spec)) as CardSpec;
    expect(roundtripped).toEqual(spec);
    const frozen = finalizeCardSpec(roundtripped);
    expect(frozen.text.localizations).not.toHaveProperty("en");
    expect(Object.isFrozen(frozen.text.localizations)).toBe(true);
    expect(Object.isFrozen(frozen.text.localizations!.de)).toBe(true);
    expect(
      Object.isFrozen(frozen.text.localizations!.de.capabilityText![0]),
    ).toBe(true);
    expect(frozen.text.localizations!.de.flavorText).toContain("führt");
  });

  it("accepts identical proper names and bilingual cards without optional text", () => {
    const spec = minimalCardSpec();
    spec.text.localizations = {
      de: { title: spec.identity.title, rulesText: "Erhalte Credits." },
    };
    expect(() => assertCardSpecContract(spec)).not.toThrow();
  });

  it.each<[string, unknown]>([
    ["text.localizations.de", undefined],
    ["identity.title", undefined],
    ["text.rulesText", undefined],
    ["text.rulesText", " "],
    ["text.localizations.de.title", undefined],
    ["text.localizations.de.title", " "],
    ["text.localizations.de.rulesText", undefined],
    ["text.localizations.de.rulesText", ""],
    ["text.localizations.de.rulesText", 1],
    ["text.localizations.de.subtitle", undefined],
    ["text.subtitle", undefined],
    ["text.localizations.de.flavorText", undefined],
    ["text.reminderText", undefined],
    ["text.localizations.de.reminderText", " "],
    ["text.localizations.de.markCounterDisplay.label", ""],
    ["text.localizations.de.markCounterDisplay.id", "different_counter"],
    ["text.localizations.de.capabilityText", undefined],
    ["text.localizations.de.capabilityText", []],
    [
      "text.localizations.de.capabilityText.0.capabilityKey",
      "different_capability",
    ],
    ["text.localizations.de.capabilityText.0.actionLabel", ""],
    [
      "text.localizations.en",
      { title: "Duplicate source", rulesText: "Do something." },
    ],
    [
      "text.localizations.es",
      { title: "Extra language", rulesText: "Do something." },
    ],
    ["text.localizations.de.engine", {}],
  ])("rejects incomplete or noncanonical text at %s (%j)", (path, value) => {
    const spec = bilingualCardSpec();
    mutatePath(spec, path, value);
    expect(() => assertCardSpecContract(spec)).toThrow();
  });

  it("rejects nonserializable text inside a localized edition", () => {
    const spec = bilingualCardSpec();
    mutatePath(spec, "text.localizations.de.rulesText", () => "generated text");
    expect(() => assertCardSpecContract(spec)).toThrow(
      SerializableContractError,
    );
  });

  it("projects and freezes an authored French edition with complete text fields", () => {
    const spec = bilingualCardSpec();
    spec.text.localizations!.fr = {
      ...JSON.parse(JSON.stringify(spec.text.localizations!.de)),
      title: "Engoulevent",
      rulesText: "Gagnez 1 crédit.",
    };
    const view = projectPublicCard(
      finalizeCardSpec(spec),
      cardSectionFingerprints(spec),
    );
    expect(view.localizations!.fr!.title).toBe("Engoulevent");
    expect(Object.isFrozen(view.localizations!.fr)).toBe(true);
    const incomplete = JSON.parse(JSON.stringify(spec)) as CardSpec;
    delete incomplete.text.localizations!.fr!.reminderText;
    expect(() => assertCardSpecContract(incomplete)).toThrow(/reminderText/);
  });

  it("derives complete public editions from their own text sources", () => {
    const spec = finalizeCardSpec(bilingualCardSpec());
    const view = projectPublicCard(spec, cardSectionFingerprints(spec));
    expect(view.localizations).toEqual({
      en: {
        title: "Nightjar",
        rulesText: "Gain 1 credit.",
        subtitle: "Emergency route",
        flavorText: "A way through.",
        reminderText: "Resolve this effect once.",
        markCounterDisplay: {
          id: "maintenance",
          label: "Maintenance",
          ariaLabelName: "maintenance markers",
        },
        capabilityText: [
          { capabilityKey: gainKey, actionLabel: "Gain credit" },
        ],
      },
      de: spec.text.localizations!.de,
    });
    expect(view.title).toBe(view.localizations!.en.title);
    expect(view.subtitle).toBe(view.localizations!.en.subtitle);
    expect(view.rulesText).toBe(view.localizations!.en.rulesText);
    expect(view.localizations!.de).not.toBe(spec.text.localizations!.de);
    expect(Object.isFrozen(view.localizations!.en)).toBe(true);
    expect(Object.isFrozen(view.localizations!.de.capabilityText![0])).toBe(
      true,
    );
    expect(JSON.parse(JSON.stringify(view))).toEqual(view);
    expect(view.localizations!.en).not.toHaveProperty("localizations");
    expect(view.localizations!.de).not.toHaveProperty("schemaVersion");
  });

  it("preserves existing single-language public text without inventing editions", () => {
    const spec = finalizeCardSpec(minimalCardSpec());
    const view = projectPublicCard(spec, cardSectionFingerprints(spec));
    expect(view.title).toBe(spec.identity.title);
    expect(view.rulesText).toBe(spec.text.rulesText);
    expect(view).not.toHaveProperty("localizations");
  });

  it("adds a German edition without changing English text or mechanical views", () => {
    const bilingual = finalizeCardSpec(bilingualCardSpec());
    const englishOnly = bilingualCardSpec();
    delete englishOnly.text.localizations;
    const original = finalizeCardSpec(englishOnly);
    const baseline = cardSectionFingerprints(original);
    const actual = cardSectionFingerprints(bilingual);
    expect(actual.textFingerprint).not.toBe(baseline.textFingerprint);
    expect({ ...actual, textFingerprint: baseline.textFingerprint }).toEqual(
      baseline,
    );
    expect(projectEngineCard(bilingual, actual)).toEqual(
      projectEngineCard(original, baseline),
    );
    expect(projectPlanningCard(bilingual, actual, resolveCapabilityId)).toEqual(
      projectPlanningCard(original, baseline, resolveCapabilityId),
    );
    const publicOriginal = projectPublicCard(original, baseline);
    const publicBilingual = projectPublicCard(bilingual, actual);
    const {
      localizations: _localizations,
      textFingerprint: _bilingualTextFingerprint,
      ...publicFields
    } = publicBilingual;
    const { textFingerprint: _originalTextFingerprint, ...originalFields } =
      publicOriginal;
    expect(publicFields).toEqual(originalFields);
  });

  it("keeps independent mechanical price changes visible despite identical editions", () => {
    const original = finalizeCardSpec(bilingualCardSpec());
    const changed = bilingualCardSpec();
    changed.engine.characteristics.playCost = { kind: "fixed", credits: 2 };
    const revised = finalizeCardSpec(changed);
    const baseline = cardSectionFingerprints(original);
    const actual = cardSectionFingerprints(revised);
    expect(actual.cardRulesFingerprint).not.toBe(baseline.cardRulesFingerprint);
    expect({
      ...actual,
      cardRulesFingerprint: baseline.cardRulesFingerprint,
    }).toEqual(baseline);
    expect(projectPublicCard(revised, actual).localizations).toEqual(
      projectPublicCard(original, baseline).localizations,
    );
    for (const projected of [
      projectEngineCard(revised, actual),
      projectPlanningCard(revised, actual, resolveCapabilityId),
    ]) {
      expect(projected.engine.characteristics.playCost).toEqual({
        kind: "fixed",
        credits: 2,
      });
    }
  });

  it.each<[string, string]>([
    ["identity.title", "New primary name"],
    ["text.rulesText", "Gain one credit."],
    ["text.subtitle", "Another route"],
    ["text.localizations.de.title", "Nachtvogel"],
    ["text.localizations.de.rulesText", "Erhalte einen Credit."],
    ["text.localizations.de.subtitle", "Ausweichroute"],
    ["text.localizations.de.flavorText", "Ein anderer Weg."],
    ["text.localizations.de.reminderText", "Führe den Effekt einmal aus."],
    ["text.localizations.de.markCounterDisplay.label", "In Wartung"],
    ["text.localizations.de.capabilityText.0.actionLabel", "Erhalte Credit"],
  ])(
    "keeps text change %s out of mechanical fingerprints and views",
    (path, value) => {
      const original = finalizeCardSpec(bilingualCardSpec());
      const changed = bilingualCardSpec();
      mutatePath(changed, path, value);
      const revised = finalizeCardSpec(changed);
      const baseline = cardSectionFingerprints(original);
      const actual = cardSectionFingerprints(revised);
      expect(actual.textFingerprint).not.toBe(baseline.textFingerprint);
      expect({ ...actual, textFingerprint: baseline.textFingerprint }).toEqual(
        baseline,
      );
      expect(projectEngineCard(revised, actual)).toEqual(
        projectEngineCard(original, baseline),
      );
      expect(projectPlanningCard(revised, actual, resolveCapabilityId)).toEqual(
        projectPlanningCard(original, baseline, resolveCapabilityId),
      );
    },
  );
});
