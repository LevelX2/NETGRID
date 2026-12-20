import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1251),
    title: "Emergency Footbridge",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install this ICE from HQ using a normal install action, you may choose any position for it at the chosen data fort.\n→ If there is a piece of ICE immediately inward, gain 3 credits. The Runner bypasses that piece of ICE the next time they approach it during this run, provided it still protects this data fort at that time.",
    localizations: {
      fr: {
        title: "Passerelle de secours",
        rulesText:
          "Lorsque vous installez cette glace depuis le HQ au moyen d’une action d’installation normale, vous pouvez choisir n’importe quelle position sur le fort choisi.\n→ S’il y a une glace juste derrière celle-ci, gagnez 3 crédits. Le Runner contourne cette glace à sa prochaine approche pendant ce piratage, à condition qu’elle protège toujours ce fort.",
      },
      de: {
        title: "Notsteg",
        rulesText:
          "Wenn du dieses ICE mit einer normalen Installationsaktion aus HQ installierst, darfst du seine Position am gewählten Fort frei wählen.\n→ Falls unmittelbar weiter innen ein ICE liegt, erhalte 3 Credits. Der Runner umgeht das so bestimmte ICE bei der nächsten Annäherung an dieses ICE in diesem Run, sofern es dann noch dieses Fort schützt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-799100bc-c210-4e64-8dfa-48f41d86bf2b:2ac1c08c75b10b98067d2a911a7d0c42937d5d4662d1b02ad64f16898cf72cc4",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["code_gate"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 4 },
    },
    installCapabilities: [
      { kind: "choose_position_on_normal_hq_install", visibility: "public" },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("inner_ice_credit_bypass"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "gain_credits_and_bypass_inner_ice",
        amount: 3,
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c74",
      setId: "maintenance-window",
      collectorNumber: "MW-C74",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
