import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1249),
    title: "Prestage Relay",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install this ice from HQ using a normal install action, you may choose any position for it on the chosen fort.\n→ If there is ice immediately inward, your next rez of that specific ice during its next approach this run costs 2 credits less, to a minimum of 0 credits, provided it is then unrezzed and still protects this fort. This discount expires after that approach or when the run ends.\n→ End the run.",
    localizations: {
      fr: {
        title: "Relais de prépositionnement",
        rulesText:
          "Lors d’une action d’installation normale depuis le HQ, vous pouvez placer cette glace à toute position sur le fort choisi.\n→ Repérez la glace juste derrière celle-ci, s’il y en a une. À sa prochaine approche durant ce piratage, si elle n’est pas rezzée et protège toujours ce fort, son prochain rez coûte 2 crédits de moins (minimum 0). La réduction expire après cette approche ou en fin de piratage.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Vorschaltrelais",
        rulesText:
          "Wenn du dieses ICE mit einer normalen Installationsaktion aus HQ installierst, darfst du seine Position am gewählten Fort frei wählen.\n→ Falls unmittelbar weiter innen ein ICE liegt, kostet dein nächster Rez dieses bestimmten ICE bei seiner nächsten Annäherung in diesem Run 2 Credits weniger, mindestens 0 Credits, sofern es dann ungerezzt ist und noch dieses Fort schützt. Der Rabatt verfällt nach dieser Annäherung oder am Runende.\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-c5f8cf21-cdea-4165-8e66-9bed7b67bba0:b70adfaca46238bc0974cc2d800b81f730548366da483680115e95a95d740a7e",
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
        rezCost: 4,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    installCapabilities: [
      { kind: "choose_position_on_normal_hq_install", visibility: "public" },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "printed_subroutines_reduce_next_inner_ice_rez_cost",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "reduce_next_inner_ice_rez_cost",
        amount: 2,
      },
      {
        capabilityKey: capabilityKey("printed_subroutines_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c72",
      setId: "maintenance-window",
      collectorNumber: "MW-C72",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
