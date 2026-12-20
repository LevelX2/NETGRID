import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(487),
    title: "Vacuum Link",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[Subroutine] Roll a die. If you roll a 1, 2, or 3, Runner resumes the run from that many pieces of rezzed ice back, or jacks out. If there are not that many pieces of ice, Runner returns to the first piece of ice.",
    localizations: {
      fr: {
        title: "Link à vide",
        rulesText:
          "[Subroutine] Lancez un dé. Si vous obtenez 1, 2 ou 3, le Runner recule d’autant de glaces rezzées pour reprendre le piratage, ou se déconnecte. S’il n’y a pas assez de glaces, le Runner revient à la première glace.",
      },
      de: {
        title: "Vakuumverbindung",
        rulesText:
          "[Subroutine] Wirf einen Würfel. Bei 1, 2 oder 3 muss der Runner entsprechend viele gerezzte ICE zurückgehen oder den Run abbrechen. Gibt es nicht so viele ICE, setzt er den Run am ersten ICE fort.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_275_vacuum-link",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["random", "sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 5,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "printed_subroutines_random_resume_from_rezzed_ice_back_or_jack_out",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "random_resume_from_rezzed_ice_back_or_jack_out",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "random_run_rewind_tax_ice",
        confidence: "medium",
        rationale:
          "v2: Run-Rewind kann bereits passierte ICE erneut erzwingen oder Jackout provozieren; random outcome begrenzt die Verlässlichkeit.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_275_vacuum-link",
      setId: "originalset-v1",
      collectorNumber: "275",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
