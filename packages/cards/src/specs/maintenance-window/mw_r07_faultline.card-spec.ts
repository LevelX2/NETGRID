import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(666),
    title: "Faultline",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("reduce_current_encounter_ice_strength"),
        actionLabel: "Faultline: −2 ice strength for this encounter",
      },
    ],
    rulesText:
      "Trash Faultline: The ICE you are currently encountering gets −2 strength until the end of this encounter.",
    flavorText: "You did not have to push. You had to find the right spot.",
    localizations: {
      fr: {
        title: "Ligne de faille",
        rulesText:
          "Effacez Ligne de faille : la glace que vous rencontrez a −2 en force jusqu’à la fin de cette rencontre.",
        flavorText: "Inutile de pousser. Il fallait trouver le bon endroit.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("reduce_current_encounter_ice_strength"),
            actionLabel: "Ligne de faille : −2 en force à la glace pour cette rencontre",
          },
        ],
      },
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "reduce_current_encounter_ice_strength",
            ),
            actionLabel: "Bruchlinie: −2 ICE-Stärke für diese Begegnung",
          },
        ],
        title: "Bruchlinie",
        rulesText:
          "Trashe Bruchlinie: Das ICE, dem du gerade begegnest, erhält bis zum Ende dieser Begegnung −2 Stärke.",
        flavorText: "Du musstest nicht drücken. Du musstest die richtige Stelle finden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r07",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r07:18cd4c53c9bc2a9aa5b20eec9f77997c424802a197c8feee1791f68138e848bd",
      },
      {
        source: "project_ruling",
        reference: "studio-revision:5be9ed70-7f38-483d-bdfd-a861c15c8aa9",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 0,
        memoryCost: 1,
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
    abilities: [
      {
        capabilityKey: capabilityKey("reduce_current_encounter_ice_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "during_run",
        condition: {
          kind: "current_encounter_ice",
        },
        costs: [
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "add_current_encounter_ice_strength",
            target: "encountered_ice",
            amount: -2,
            expires: "encounter_end",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r07",
      setId: "maintenance-window",
      collectorNumber: "MW-R07",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
