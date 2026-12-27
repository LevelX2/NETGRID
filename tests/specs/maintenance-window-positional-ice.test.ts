import { expect, it } from "vitest";
import { assertCardSpecContract } from "../../packages/cards/src/index";
import { getPublicCardView } from "../../packages/cards/src/server/index";
import { cardSpec as monitor } from "../../packages/cards/src/specs/maintenance-window/mw_c13_monitor-lizard.card-spec";
import { cardSpec as wall } from "../../packages/cards/src/specs/maintenance-window/mw_c14_layered-wall.card-spec";
import { planningCardWithFactsByDefinitionId } from "../../packages/cards/src/planning/index";
import { deriveCardSpecAiHint } from "../../packages/ai/src/card-spec-ai-hint-compiler";

it.each([
  [
    monitor,
    654,
    "Waran",
    "Monitor Lizard",
    3,
    1,
    "uncommon",
    "7194201e-d108-4d08-a59b-dd8bc220e827",
    "233903958a480f3cea4a2be5fb32776d4093a497a93b3aa09eaa211fc5e3c4bd",
  ],
  [
    wall,
    655,
    "Schichtwall",
    "Layered Wall",
    6,
    2,
    "rare",
    "729d1d1a-911e-45ad-9491-7ea32de5cd60",
    "10c282601d1c1c74ada79aeb46fb321bc8a87ccb1638e1a37c39e1f22b820510",
  ],
] as const)(
  "discovers canonical active %s as a regular bilingual set card",
  (spec, id, de, en, rez, strength, rarity, revision, hash) => {
    expect(() => assertCardSpecContract(spec)).not.toThrow();
    expect(getPublicCardView(id)?.title).toBe(en);
    expect(spec.text.localizations.de.title).toBe(de);
    expect(spec.engine.characteristics.numeric.rezCost).toBe(rez);
    expect(spec.engine.characteristics.strength).toEqual({
      kind: "fixed",
      value: strength,
    });
    expect(spec.printings[0]).toMatchObject({
      setId: "maintenance-window",
      rarity,
    });
    expect(spec.publication.status).toBe("active");
    expect(spec.rules.references).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: "card_text",
          note: expect.stringContaining(revision),
        }),
        expect.objectContaining({
          source: "project_ruling",
          reference: expect.stringContaining(hash),
        }),
      ]),
    );
    expect(JSON.stringify(spec.text)).not.toContain("\uFFFD");
    const hint = deriveCardSpecAiHint(planningCardWithFactsByDefinitionId(id)!);
    expect(
      hint.effects?.some(
        (effect) =>
          effect.kind === "remote_protection" &&
          effect.target === "ice.corp_strength_support",
      ),
    ).not.toBe(true);
  },
);

it.each([
  "unknown field",
  "wrong kind",
  "wrong scope",
  "self included",
  "foreign source",
  "foreign target",
  "mixed condition",
  "negative amount",
  "fractional amount",
])("rejects a malformed positional repeat: %s", (drift) => {
  const spec = JSON.parse(JSON.stringify(wall));
  const modifier = spec.engine.modifiers[0];
  if (drift === "unknown field") modifier.repeat.rezzedOnly = true;
  if (drift === "wrong kind") modifier.repeat.kind = "for_each_rezzed_ice";
  if (drift === "wrong scope") modifier.repeat.scope = "all_forts";
  if (drift === "self included") modifier.repeat.excludeSource = false;
  if (drift === "foreign source") modifier.sourceZone = "runner_installed";
  if (drift === "foreign target") modifier.appliesTo.sourceCardOnly = false;
  if (drift === "mixed condition") modifier.appliesTo.position = "outermost";
  if (drift === "negative amount") modifier.amount = -1;
  if (drift === "fractional amount") modifier.amount = 0.5;
  expect(() => assertCardSpecContract(spec)).toThrow();
});

it("keeps the positional bonuses and separate printed subroutines in both languages", () => {
  expect(monitor.engine.modifiers).toMatchObject([
    {
      kind: "ice_strength",
      operation: "increase",
      amount: 3,
      appliesTo: { position: "only" },
    },
  ]);
  expect(monitor.engine.printedSubroutines).toMatchObject([
    { kind: "runner_lose_credits", amount: 2 },
    { kind: "end_the_run" },
  ]);
  expect(wall.engine.modifiers).toMatchObject([
    {
      kind: "ice_strength",
      operation: "increase",
      amount: 1,
      repeat: {
        kind: "for_each_installed_ice",
        scope: "outside_source_same_server",
        excludeSource: true,
      },
    },
  ]);
  expect(wall.engine.printedSubroutines).toMatchObject([
    { kind: "end_the_run" },
    { kind: "end_the_run" },
  ]);
  for (const { text, engine } of [monitor, wall]) {
    for (const language of [text, text.localizations.de]) {
      expect(language.rulesText.match(/^→/gmu)).toHaveLength(
        engine.printedSubroutines.length,
      );
    }
  }
});
