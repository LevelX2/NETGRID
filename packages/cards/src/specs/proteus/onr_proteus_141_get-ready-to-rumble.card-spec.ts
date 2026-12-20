import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(199),
    title: "Get Ready to Rumble",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[T]: The Corp discards two cards at random from HQ. Use this ability only when the Corp successfully does meat damage.\n\n(Hidden resources are installed face down and enter the heap face up.)",
    localizations: {
      fr: {
        title: "Place à la bagarre !",
        rulesText:
          "[T]: La Corpo défausse deux cartes au hasard du HQ. N’utilisez cette capacité que lorsque la Corpo inflige effectivement des dégâts physiques.\n\n(Les ressources cachées sont installées face cachée et arrivent dans le tas face visible.)",
      },
      de: {
        title: "Auf zum Schlagabtausch",
        rulesText:
          "[T]: Die Korp wirft zufällig zwei Karten aus HQ ab. Nur wenn die Korp erfolgreich Fleischschaden verursacht.\n\n(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_141_get-ready-to-rumble",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["connection", "hidden"],
      numeric: {
        installCost: 0,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("post_meat_damage_random_hq_discard"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "hidden_resource_post_meat_damage_random_hq_discard",
      cost: {
        kind: "trash_source",
      },
      amount: 2,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "pressure_hq",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_141_get-ready-to-rumble",
      setId: "proteus",
      collectorNumber: "P141",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
