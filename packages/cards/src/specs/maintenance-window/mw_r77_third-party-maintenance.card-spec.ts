import { cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1257),
    title: "Third-Party Maintenance",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Immediately after you complete a normal maintenance action, you may trash this resource as a cost: Put 2 wear counters on 1 rezzed piece of ice of your choice.",
    localizations: {
      fr: {
        title: "Maintenance sous-traitée",
        rulesText:
          "Immédiatement après avoir terminé une action de Maintenance normale, vous pouvez effacer cette ressource pour placer 2 marqueurs de tension sur 1 glace rezzée de votre choix.",
      },
      de: {
        title: "Fremdwartung",
        rulesText:
          "Unmittelbar nach Abschluss einer normalen Wartungsaktion darfst du diese Ressource trashen, um 2 Verschleißmarker auf 1 gerezztes ICE deiner Wahl zu legen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "mw_r77_third_party_maintenance" },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 1,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_runner_normal_maintenance: { kind: "trash_source_strain_rezzed_ice", visibility: "public" },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "ice_sabotage" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r77",
      setId: "maintenance-window",
      collectorNumber: "MW-R77",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
