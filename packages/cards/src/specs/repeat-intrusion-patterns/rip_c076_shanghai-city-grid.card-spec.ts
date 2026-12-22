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
      "Roll as Runner passes this fort’s last ice. On 1, return to its first ice and pay [4] extra to jack out.\n\nRez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.",
    localizations: {
      de: {
        title: "Stadtnetz von Shanghai",
        rulesText:
          "Würfle, wenn der Runner das letzte ICE dieses Forts passiert. Bei 1 setzt er den Run am ersten ICE fort. Der Runabbruch kostet dann [4] mehr.\n\nRezze eine Region bei der Installation. Installiere eine Region nur, wenn du ihren Rez bezahlen kannst. In jedem Fort darf nur eine Region installiert sein. Trashe ältere Regionen.",
      },
      fr: {
        title: "Réseau de Shanghai",
        rulesText:
          "Lancez un dé lorsque le Runner franchit la dernière glace de ce fort. Sur 1, il revient à la première glace et doit payer [4] de plus pour se déconnecter.\n\nN’installez une Région que si vous pouvez payer son coût de rez. Rezzez-la à l’installation et effacez les anciennes Régions de ce fort.",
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
