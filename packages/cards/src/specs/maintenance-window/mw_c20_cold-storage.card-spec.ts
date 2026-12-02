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
      "1 action: Put a face-up non-agenda from your Archives on the bottom of R&D.\n\nOverload: When the Runner trashes another installed node or upgrade during an access, 1 credit: Add that exact card from your Archives to your hand if it is still there.\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_corp_faceup_archives_card_to_rd_bottom",
        ),
        actionLabel: "Put a face-up non-agenda from Archives under R&D",
      },
    ],
    localizations: {
      de: {
        title: "Kaltarchiv",
        rulesText:
          "1 Aktion: Lege eine offene Nichtagenda aus deinen Archives unter R&D.\n\nÜberlastung: Wenn der Runner beim Zugriff eine andere installierte Node oder ein anderes installiertes Upgrade trasht, 1 Credit: Nimm genau diese Karte aus deinen Archives auf die Hand, sofern sie dort noch liegt.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_corp_faceup_archives_card_to_rd_bottom",
            ),
            actionLabel: "Lege eine offene Nichtagenda aus Archives unter R&D",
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
          credits: 1,
          enterMaintenance: true,
        },
        destination: "hq",
        visibility: "public",
      },
    ],
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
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
