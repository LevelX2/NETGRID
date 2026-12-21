import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(661),
    title: "Ariadne’s Thread",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("search_nonbreaker_program_to_grip"),
        actionLabel: "Find a non-icebreaker program",
      },
    ],
    rulesText:
      "Your action phase, outside a run. No action required. Trash this program: Search your stack for up to 1 non-icebreaker program. Reveal it and add it to your hand. Shuffle even if you take none.",
    flavorText: "No hero waited at the other end. Just the right tool.",
    localizations: {
      fr: {
        title: "Fil d’Ariane",
        rulesText:
          "Pendant votre phase d’action, hors piratage, effacez cette carte sans dépenser d’action : Cherchez dans votre pile jusqu’à 1 programme qui n’est pas un brise-glace. Révélez-le et prenez-le en main. Mélangez votre pile même si vous n’en prenez aucun.",
        flavorText: "Aucun héros ne vous attendait au bout. Seulement le bon outil.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("search_nonbreaker_program_to_grip"),
            actionLabel: "Chercher un programme autre qu’un brise-glace",
          },
        ],
      },
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey("search_nonbreaker_program_to_grip"),
            actionLabel: "Programm ohne ICE-Brecher suchen",
          },
        ],
        title: "Ariadnes Faden",
        rulesText:
          "Eigene Aktionsphase, kein Run. Trash ohne Aktion: Suche im Stack bis zu 1 Programm (kein ICE-Brecher). Zeige es vor, nimm es auf die Hand. Mische stets den Stack.",
        flavorText:
          "Am anderen Ende wartete kein Held. Nur das richtige Werkzeug.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r09:5d52a5517468a3770659ab5e51c441a6feeca4a36a534fb2ea94358e22aedaf6",
        note: "Canonical revision 526eef50-5fa7-4cdd-a55f-f3d6e3337dc0",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("search_nonbreaker_program_to_grip"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "trash_source", amount: 1 }],
        effects: [
          {
            kind: "search_stack_to_grip",
            filter: "non_icebreaker_program",
            optional: true,
            revealToCorp: true,
            shuffleAfterwards: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "strategic_role", role: "enabler" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_r09_tool_index",
      setId: "maintenance-window",
      collectorNumber: "MW-R09",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
