import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(112),
    title: "Bel-Digmo Antibody",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Shuffle Bel-Digmo Antibody into R&D when it is rezzed. When Runner accesses Bel-Digmo Antibody from R&D, do 1 Net damage, and Runner must show it to you.",
    localizations: {
      fr: {
        title: "Anticorps Bel-Digmo",
        rulesText:
          "Lorsque vous rezzez Anticorps Bel-Digmo, mélangez-le dans la R&D. Lorsque le Runner accède à Anticorps Bel-Digmo depuis la R&D, infligez-lui 1 point de dégâts réseau ; il doit vous montrer cette carte.",
      },
      de: {
        title: "Bel-Digmo-Antikörper",
        rulesText:
          "Mische Bel-Digmo Antibody beim Rezzen in F&E. Greift der Runner aus F&E auf Bel-Digmo Antibody zu, verursache 1 Netzwerkschaden; der Runner muss dir die Karte zeigen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_054_bel-digmo-antibody",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["ambush", "node", "virus"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    lifecycle: {
      on_rez: [
        {
          kind: "shuffle_source_into_corp_rd",
          visibility: "hidden_info_barrier",
        },
      ],
    },
    accessEffects: [
      {
        capabilityKey: capabilityKey("rd_access_net_damage_one"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["rd"],
        revealIfAccessedFrom: ["rd"],
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "net",
            amount: 1,
            preventable: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "strategic_role",
        role: "rnd_access_punish",
      },
      { kind: "plan_role", role: "rnd_access_trap" },
      {
        kind: "tactic_interpretation",
        signal: "access.punish",
        use: "access.punish",
      },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_054_bel-digmo-antibody",
      setId: "proteus",
      collectorNumber: "P054",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
