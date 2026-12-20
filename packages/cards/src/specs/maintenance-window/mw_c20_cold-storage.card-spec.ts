import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(675),
    title: "Cold Storage",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action: Put 1 face-up non-agenda from Archives under R&D.\n\nOverload: When the Runner trashes another installed node or upgrade during access, 2 credits: Return it from Archives to HQ.\n\nMaintenance: 1 action + 2 credits.\n\n(Overload counter: no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_corp_faceup_archives_card_to_rd_bottom",
        ),
        actionLabel: "Put a face-up non-agenda from Archives under R&D",
      },
    ],
    localizations: {
      fr: {
        title: "Stockage à froid",
        rulesText:
          "1 action : Placez sous la R&D 1 carte face visible des Archives qui n’est pas un Agenda.\n\nSurcharge : Lorsque le Runner efface un autre Node installé ou une autre mise à niveau installée lors d’un accès, 2 crédits : Renvoyez cette carte des Archives dans le HQ.\n\nMaintenance : 1 action + 2 crédits.\n\n(Pion Surcharge : aucune capacité active.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_corp_main_corp_faceup_archives_card_to_rd_bottom"),
            actionLabel: "Placer une carte face visible autre qu’un Agenda des Archives sous la R&D",
          },
        ],
      },
      de: {
        title: "Kaltarchiv",
        rulesText:
          "1 Aktion: Lege 1 offene Nichtagenda aus dem Archiv unter F&E.\n\nÜberlastung: Wenn der Runner beim Zugriff 1 anderen installierten Datenknoten oder 1 installiertes Upgrade trasht, 2 Credits: Nimm die Karte aus dem Archiv nach HQ.\n\nWartung: 1 Aktion + 2 Credits.\n\n(Überlastungsmarker: keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_corp_faceup_archives_card_to_rd_bottom",
            ),
            actionLabel:
              "Lege eine offene Nichtagenda aus dem Archiv unter F&E",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c20",
        note: "Revision 1882a383-04eb-43a0-9dab-42db1304ef7e",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c20:991004ad4afe33a87563fc25a5f537b9b47afd93ac765a262b46bd81dbb39106",
      },
    ],
  },
  engine: {
    accessHooks: [
      {
        capabilityKey: capabilityKey(
          "access_hooks_recover_other_node_or_upgrade",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "recover_other_node_or_upgrade_trashed_by_runner_during_access",
        cost: {
          credits: 2,
          enterMaintenance: true,
        },
        destination: "hq",
        visibility: "public",
      },
    ],
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    maintenance: {
      repair: {
        actions: 1,
        credits: 2,
        timing: "owner_main_outside_run",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_corp_faceup_archives_card_to_rd_bottom",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "corp_faceup_archives_card_to_rd_bottom",
            excludeAgendas: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c20",
      setId: "maintenance-window",
      collectorNumber: "MW-C20",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
