import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

/** Canonical mw-c04 revision 4f59afb1-372c-45c2-a693-235dbfacfd74; normal Maintenance Window card. */
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(646),
    title: "Restoration Blueprint",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score Restoration Blueprint, put 3 rebuild counters on this agenda.\n\nAction, remove 1 rebuild counter from this agenda: Install a face-up node or upgrade from your Archives. Pay its normal installation costs. Then you may rez that card, paying its normal rez costs. Use this ability only during your own action phase.",
    localizations: {
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_install_corp_root_from_faceup_archives",
            ),
            actionLabel:
              "Offene Node oder offenes Upgrade aus Archives installieren",
          },
        ],
        title: "Wiederaufbauplan",
        rulesText:
          "Wenn du Wiederaufbauplan wertest, lege 3 Wiederaufbaumarker auf diese Agenda.\n\nEine Aktion, entferne 1 Wiederaufbaumarker von dieser Agenda: Installiere eine offenliegende Node oder ein offenliegendes Upgrade aus deinen Archives. Bezahle die normalen Installationskosten. Danach darfst du diese Karte rezzen und bezahlst dafür die normalen Rezkosten. Verwende diese Fähigkeit nur in deinem eigenen Hauptzug.",
      },
    },
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_install_corp_root_from_faceup_archives",
        ),
        actionLabel: "Install a face-up node or upgrade from Archives",
      },
    ],
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c04:c722c78070cf047c8b6e78df125aa3889789017fc1589d4b276c3a6b94044d33",
        note: "Canonical Set 7; normal Maintenance Window card.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 5,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey(
        "scored_agenda_add_counters_on_score_rebuild",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "add_counters_on_score",
      counterType: "rebuild",
      amount: 3,
      visibility: "public",
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_install_corp_root_from_faceup_archives",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          { kind: "action", amount: 1 },
          {
            kind: "source_counter",
            counterType: "rebuild",
            amount: 1,
            source: "source",
          },
        ],
        effects: [
          {
            kind: "install_corp_root_from_faceup_archives",
            allowedTypes: ["asset", "upgrade"],
            installPayment: "normal",
            optionalRez: "normal",
            visibility: "private_to_side",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "strategic_role", role: "payoff_anchor" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_c04_restoration_blueprint",
      setId: "maintenance-window",
      collectorNumber: "MW-C04",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
