import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1049),
    title: "Surge Suppressor",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you are about to suffer any amount of Net damage coming from a Corp source, that damage is automatically prevented. At the end of each turn, suffer as much Net damage as the total amount of Net damage prevented by Surge Suppressor this turn.\nOnly one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.",
    localizations: {
      fr: {
        title: "Parasurtenseur",
        rulesText:
          "Chaque fois qu’une source de la Corpo est sur le point de vous infliger des dégâts réseau, ces dégâts sont automatiquement prévenus. À la fin de chaque tour, subissez autant de dégâts réseau que Parasurtenseur en a prévenus au total pendant ce tour.\nUne seule carte unique de chaque titre peut être en jeu. Si plusieurs exemplaires sont en jeu, effacez-les tous sauf un.",
      },
      de: {
        title: "Überspannungsschutz",
        rulesText:
          "Verhindere automatisch allen Netzwerkschaden aus Korp-Quellen. Erleide am Ende jedes Zuges so viel Netzwerkschaden, wie diese Karte in diesem Zug verhindert hat.\nNur eine einzigartige Karte je Titel im Spiel. Trashe alle überzähligen Kopien.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=2",
        note: "CM-R012; Chrysalid Matrix v1.1e2, Seite 2, Zeile 1, Spalte 3. Abgleich: docs/spoiler/chrysalid-matrix.md (DE/EN).",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    runnerDamageDeferral: {
      capabilityKey: capabilityKey("residual_runner_damage_turn_end_deferral"),
      addressability: ["plan", "quote", "debug"],
      damageType: "net",
      incomingController: "corp",
      timing: "end_of_turn",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "survive_net_damage" }],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r012",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R012",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
