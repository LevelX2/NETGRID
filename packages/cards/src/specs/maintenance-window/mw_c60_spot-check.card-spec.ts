import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1223),
    title: "Spot Check",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install this ICE from HQ using a normal install action, you may choose any position for it protecting the chosen fort.\n→ Roll a six-sided die: On 1–3, gain 2 credits; on 4–6, do 2 Net damage.\n→ End the run.",
    localizations: {
      fr: {
        title: "Contrôle inopiné",
        rulesText:
          "Lorsque vous installez cette glace depuis le HQ avec une action d’installation normale, vous pouvez choisir n’importe quelle position parmi les glaces du fort choisi.\n→ Lancez un dé à six faces. Sur 1–3, gagnez 2 crédits. Sur 4–6, infligez 2 dégâts réseau.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Stichprobe",
        rulesText:
          "Wenn du dieses ICE mit einer normalen Installationsaktion aus HQ installierst, darfst du seine Position am gewählten Fort frei wählen.\n→ Wirf einen W6: Bei 1–3 erhältst du 2 Credits; bei 4–6 verursache 2 Netzwerkschaden.\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-56f3d3ec-3b47-4dad-b799-a4ffc16c43a6:7781d13e97fe4938188c01872404eccd436c891b57e4cdef266741ed2629ce04",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["wall", "random"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 5,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    installCapabilities: [
      {
        kind: "choose_position_on_normal_hq_install",
        visibility: "public",
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_die_reward"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "random_damage",
        dieFaces: 6,
        damageOnResults: [4, 5, 6],
        damageType: "net",
        amount: 2,
        preventable: true,
        corpCreditsOnOtherResults: 2,
      },
      {
        capabilityKey: capabilityKey("printed_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c60",
      setId: "maintenance-window",
      collectorNumber: "MW-C60",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
