import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(354),
    title: "Record Reconstructor",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Make a run on the Archives. If run is successful, do not access cards from the Archives; instead, shuffle the face-up pile of the Archives and then put the top two cards from that pile on R&D.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_make_run",
        ),
        actionLabel: "Run Archives",
      },
    ],
    localizations: {
      fr: {
        title: "Reconstructeur de dossiers",
        rulesText:
          "A: Effectuez un piratage des Archives. S’il réussit, n’accédez à aucune carte des Archives. À la place, mélangez leur pile de cartes face visible, puis placez les deux cartes du dessus de cette pile au-dessus de la R&D.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_make_run",
            ),
            actionLabel: "Pirater les Archives",
          },
        ],
      },
      de: {
        title: "Datenrekonstruktor",
        rulesText:
          "A: Führe einen Run auf das Archiv durch. Ist er erfolgreich, greife nicht auf Karten zu. Mische stattdessen den offenen Archivstapel und lege die obersten beiden Karten dieses Stapels auf F&E.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_make_run",
            ),
            actionLabel: "Run auf das Archiv",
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
        reference: "onr_v1_142_record-reconstructor",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 0,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_make_run",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "central_server",
              server: "archives",
            },
            successfulRunAccessReplacement: "archives_faceup_to_rd",
            successfulRunArchivesMoveCount: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "pressure_rnd",
      },
      {
        kind: "plan_role",
        role: "run_pressure",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_142_record-reconstructor",
      setId: "originalset-v1",
      collectorNumber: "142",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
