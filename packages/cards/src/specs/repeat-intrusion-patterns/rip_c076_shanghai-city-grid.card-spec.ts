import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1309),
    title: "Shanghai City Grid",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Roll as Runner passes this fort’s last ice. On 1, return to its first ice and pay [4] extra to jack out.\nRegion: Pay rez on install and trash older regions here.",
    localizations: {
      de: {
        title: "Stadtnetz von Shanghai",
        rulesText:
          "Würfle beim Passieren des letzten ICE hier. Bei 1 zurück zum ersten ICE. Um den Run abzubrechen, zahlt der Runner dann [4] zusätzlich.\nRegion: Beim Einbau Rez zahlen, ältere Regionen hier trashen.",
      },
      fr: {
        title: "Réseau de Shanghai",
        rulesText:
          "Lancez un dé lorsque le Runner franchit la dernière glace de ce fort. Sur 1, revenez à sa première glace, et le Runner doit payer [4] de plus pour se déconnecter.\nRégion : Payez le coût de rez à l’installation et effacez les Régions plus anciennes ici.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=10",
        note: "RIP-C076; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Transcribed text from the curated project spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["region", "random"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 7,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [{ kind: "rez_on_install", installOnlyIfRezAffordable: true, visibility: "public" }],
    corpFortLastIceLoop: { hit: 1, extraJackOutCredits: 4 },
  },
  planningAnnotations: { schemaVersion: "card-planning-annotations-v1", card: [], capabilities: [] },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c076",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C076",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
