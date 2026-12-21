import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1256),
    title: "Material Sample",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose a data fort and make a run on it. If the run is successful on that fort, before accessing cards you may search your stack for 1 piece of hardware with an installation cost of 2 credits or less and install it for free. If you search, shuffle your stack afterwards.",
    localizations: {
      fr: {
        title: "Échantillon de matériel",
        rulesText:
          "Choisissez un fort de données et effectuez un piratage contre ce fort. Si le piratage réussit contre ce fort, avant d’accéder aux cartes, vous pouvez chercher dans votre pile 1 carte de matériel dont le coût d’installation est de 2 ou moins et l’installer gratuitement. Si vous effectuez cette recherche, mélangez ensuite votre pile.",
      },
      de: {
        title: "Materialprobe",
        rulesText:
          "Wähle ein Fort und beginne einen Run auf dieses Fort. Ist der Run dort erfolgreich, darfst du vor den Zugriffen deinen Stack nach 1 Hardwarekarte mit Installationskosten von höchstens 2 Credits durchsuchen und sie kostenlos installieren. Mische deinen Stack nach der Suche.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [{ source: "card_text", reference: "mw_r76_material_sample" }],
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
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("successful_run_search_install_hardware"),
        addressability: ["plan", "action", "choice", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            successfulRunMustMatchChosenTarget: true,
            successfulRunHardwareInstallMaxCost: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "safe_probe_run" },
      { kind: "plan_role", role: "contest_remote" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r76",
      setId: "maintenance-window",
      collectorNumber: "MW-R76",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
