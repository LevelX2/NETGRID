import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1298),
    title: "EBM License",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "While EBM License is in play, any hardware removed from play is returned to your hand instead of going to the trash.\n\nIf a Corp trashes EBM License, you may immediately install a hardware card at no cost.\n\nOnly one license can be in play at a time. You cannot play a license while you have one in play.",
    localizations: {
      de: {
        title: "EBM-Lizenz",
        rulesText:
          "Solange die EBM-Lizenz im Spiel ist, kehrt jede Hardware, die das Spiel verlässt, auf deine Hand zurück, anstatt in die Ablage zu gehen.\n\nTrasht eine Korp die EBM-Lizenz, darfst du sofort eine Hardwarekarte kostenlos installieren.\n\nEs darf nur eine Lizenz gleichzeitig im Spiel sein. Du kannst keine Lizenz spielen, solange du eine im Spiel hast.",
      },
      fr: {
        title: "Licence EBM",
        rulesText:
          "Tant que Licence EBM est en jeu, tout matériel qui quitte le jeu vous revient en main au lieu d’aller dans le tas.\n\nSi la Corpo efface Licence EBM, vous pouvez immédiatement installer gratuitement un matériel.\n\nUne seule Licence peut être en jeu à la fois. Vous ne pouvez pas jouer de Licence si vous en avez déjà une en jeu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r055--ebm-lizenz--ebm-license",
        note: "Original-PDF Runner S. 7, Zeile 2 Spalte 3. Ersetzt nur das Ziel Ablage eines tatsächlichen Übergangs aus der installierten Zone. Verbot, Prävention, Handabwurf und Entfernen aus dem Spiel sind keine ersetzten Trash-Ereignisse. Beim tatsächlichen Korp-Trash der Lizenz sofort ein kostenloses Installationsangebot aus dem Grip.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["license"],
      numeric: {
        installCost: 4,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerHardwareTrashReplacement: { kind: "return_hardware_to_grip" },
    runnerLicenseCorpTrash: {
      kind: "runner_may_install_hardware_from_grip_free",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "protect_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r055",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R055",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
