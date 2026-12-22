import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1160),
    title: "Gravekeeper",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may advance Gravekeeper before or after rezzing it.\nWhen the Runner accesses it, choose an installed icebreaker. Put 1 RIP counter on it for each advancement counter on Gravekeeper.\nRunner, 1 action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "Grabwächter",
        rulesText:
          "Du darfst diese Node vor und nach dem Rezzen entwickeln.\nGreift der Runner auf sie zu, wähle einen installierten Icebreaker. Lege für jeden Entwicklungsmarker auf dieser Node 1 RIP-Marker auf den gewählten Icebreaker.\nRunner, 1 Aktion + [1]: Entferne 1 RIP-Marker.",
      },
      fr: {
        title: "Gardien des tombes",
        rulesText:
          "Vous pouvez avancer cette carte avant et après son rez.\nLorsque le Runner y accède, choisissez un brise-glace installé. Placez-y 1 pion RIP par pion Avancement sur cette carte.\nRunner, 1 action + [1] : Retirez 1 pion RIP.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c060--grabwächter--gravekeeper",
        note: "RIP-C060; Original-PDF S. 8; der Controller der Quelle wählt das Ziel.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "ai", "ambush"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    advanceable: { while: "installed_before_and_after_rez" },
    accessEffects: [
      {
        capabilityKey: capabilityKey("access_choose_icebreaker_to_mark"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        installedSourceActivation: "any_rez_state",
        condition: { kind: "source_has_advancement_counters", minimum: 1 },
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "choose_installed_icebreaker_counter",
            chooser: "corp",
            counterType: "rip",
            amount: 1,
            scaleBy: "source_advancement_counters",
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c060",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C060",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
