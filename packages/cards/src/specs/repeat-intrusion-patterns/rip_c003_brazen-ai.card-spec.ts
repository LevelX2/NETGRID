import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1103),
    title: "Brazen AI",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Expose Brazen AI when you install it.\nThe Runner may access Brazen AI without stealing it. If they access it but do not steal it, they gain [5].\nThe Runner must show you Brazen AI if they access it from R&D.",
    localizations: {
      de: {
        title: "Dreiste KI",
        rulesText:
          "Exponiere diese Agenda bei der Installation.\nDer Runner darf auf sie zugreifen, ohne sie zu stehlen. Stiehlt er sie beim Zugriff nicht, erhält er [5].\nGreift er aus F&E auf diese Agenda zu, muss er sie dir zeigen.",
      },
      fr: {
        title: "IA effrontée",
        rulesText:
          "Vous devez exposer IA effrontée lorsque vous l’installez.\nSi le Runner accède à cet Agenda sans le voler, il gagne [5]. Le Runner peut accéder à IA effrontée et choisir de ne pas le voler.\nS’il y accède depuis la R&D, il doit vous montrer cette carte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c003--dreiste-ki--brazen-ai",
        note: "RIP-C003; Original-PDF S. 1. „Score“ durch Runner bezeichnet reguläres Stehlen; bei abgeschlossenem Zugriff ohne Stehlen gewinnt der Runner Credits.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["research", "ai"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 3,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [
      { kind: "expose_corp_root_on_install", visibility: "public" },
    ],
    accessEffects: [
      {
        capabilityKey: capabilityKey(
          "access_optional_steal_for_decline_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed", "hq", "rd", "archives"],
        installedSourceActivation: "any_rez_state",
        revealIfAccessedFrom: ["rd"],
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "allow_agenda_decline_for_credits",
            amount: 5,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c003",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C003",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
