import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1305),
    title: "Roanoke City Grid",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Subsidiary fort only.\nA, [1]: Install a card here at normal cost, then roll. 1–2: You may place 1 advancement counter on it if eligible. 6: Trash this grid.\n\nRez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.",
    capabilityText: [{ capabilityKey: capabilityKey("roanoke_install_and_roll"), actionLabel: "Install in this fort and roll" }],
    localizations: {
      de: {
        title: "Stadtnetz von Roanoke",
        capabilityText: [{ capabilityKey: capabilityKey("roanoke_install_and_roll"), actionLabel: "In diesem Fort installieren und würfeln" }],
        rulesText:
          "Installiere nur in einem Neben-Datenfort.\nA, [1]: Installiere hier eine Karte zu normalen Kosten und würfle. Bei 1–2 darfst du 1 Entwicklungsmarker auf sie legen, falls sie entwickelbar ist. Bei 6 trashe diese Region.\n\nRezze eine Region bei der Installation. Installiere eine Region nur, wenn du ihren Rez bezahlen kannst. In jedem Fort darf nur eine Region installiert sein. Trashe ältere Regionen.",
      },
      fr: {
        title: "Réseau de Roanoke",
        rulesText:
          "N’installez cette carte que dans un fort secondaire.\nA, [1] : Installez une carte ici au coût normal, puis lancez un dé. Sur 1 ou 2, vous pouvez y placer 1 pion Avancement si elle peut être avancée. Sur 6, effacez Réseau de Roanoke.\n\nN’installez une Région que si vous pouvez payer son coût de rez. Rezzez-la à l’installation et effacez les anciennes Régions de ce fort.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("roanoke_install_and_roll"),
            actionLabel: "Installer dans ce fort et lancer le dé",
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
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=10",
        note: "RIP-C074; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Transcribed text from the curated project spoiler.",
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
        rezCost: 1,
        trashCost: 4,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [
      { kind: "rez_on_install", installOnlyIfRezAffordable: true, visibility: "public" },
      { kind: "install_only_inside_subsidiary_data_fort", visibility: "public" },
    ],
    abilities: [{
      kind: "activated",
      capabilityKey: capabilityKey("roanoke_install_and_roll"),
      addressability: ["action", "choice", "plan", "debug"],
      timing: "corp_main",
      costs: [{ kind: "action", amount: 1 }, { kind: "credit", amount: 1 }],
      effects: [{
        kind: "corp_install_hq_in_sequence",
        count: 1,
        sameFortThenRoll: true,
        visibility: "hidden_info_barrier",
      }],
    }],
  },
  planningAnnotations: { schemaVersion: "card-planning-annotations-v1", card: [], capabilities: [] },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c074",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C074",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
