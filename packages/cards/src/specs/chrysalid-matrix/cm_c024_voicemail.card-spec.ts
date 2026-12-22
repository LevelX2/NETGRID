import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1024),
    title: "Voicemail",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ If you pay [1], Runner must jack out or approach the outermost ice on another random fort instead of passing Voicemail. The run now targets that fort. If it has no ice, Runner is considered to have passed its last ice.\n→ If you pay [1], end the run.\n→ End the run.\nOn rez, gain 1 Bad Publicity point.",
    localizations: {
      fr: {
        title: "Messagerie vocale",
        rulesText:
          "→ Si vous payez [1], au lieu de franchir Messagerie vocale, le Runner doit se déconnecter\nou approcher la glace la plus extérieure d’un autre fort aléatoire. Le piratage cible ce fort. Si ce fort n’a pas de glace, le Runner est considéré comme ayant franchi sa dernière glace.\n→ Si vous payez [1], mettez fin au piratage.\n→ Mettez fin au piratage.\nAu rez, gagnez 1 point de Mauvaise publicité.",
      },
      de: {
        title: "Sprachbox",
        rulesText:
          "→ Zahlst du [1], muss der Runner den Run abbrechen oder sich stattdessen dem äußersten ICE eines zufälligen anderen Forts nähern. Der Run zielt dann auf dieses Fort. Ohne ICE gilt dort das letzte ICE als passiert.\n→ Zahlst du [1], endet der Run.\n→ Beende den Run.\nBeim Rezzen erhältst du 1 Punkt schlechte Publicity.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=3",
        note: "CM-C024, Seite 3, Zeile 2, Spalte 3; implementiert gemäß dem zweisprachigen Quelltext in docs/spoiler/chrysalid-matrix.md.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["wall", "random", "bad_publicity"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 7,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "subroutine_corp_pay_to_redirect_or_jack_out",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_pay_to_redirect_or_jack_out",
        amount: 1,
      },
      {
        capabilityKey: capabilityKey("subroutine_corp_pay_to_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_pay_to_end_run",
        amount: 1,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
    lifecycle: {
      on_rez: [{ kind: "add_bad_publicity", amount: 1, visibility: "public" }],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      { kind: "plan_role", role: "protect_remote" },
      { kind: "strategic_role", role: "tax_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c024",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C024",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
