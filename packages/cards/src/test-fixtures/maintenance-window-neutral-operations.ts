// Isolated authoring fixture. Intentionally outside specs/ and the generated product registry.
import { capabilityKey, cardDefinitionId } from "../capability-identity";
import type { CardSpec, SetSpec } from "../contracts";
import type { OnPlayCardAbilityImplementation } from "../engine/definition-ability-contracts";

export const NEUTRAL_OPERATION_SOURCE = {
  "mw-c26": {
    artifactId: "card:mw-c26",
    revisionId: "60dc1bd8-141e-4ffe-8484-3ddefa5c5101",
    contentHash:
      "608078d12088258e82e9f64955db0a85f33d484765039d376072de005ddae4d6",
    definitionId: 627,
    texts: {
      de: {
        title: "Überbrückungszahlung",
        subtitle: null,
        rulesText:
          "Spiele Überbrückungszahlung nur, wenn du höchstens 1 Credit hast. Erhalte 4 Credits.",
      },
      en: {
        title: "Bridge Funding",
        subtitle: null,
        rulesText:
          "Play Bridge Funding only if you have no more than 1 credit. Gain 4 credits.",
      },
    },
  },
  "mw-c27": {
    artifactId: "card:mw-c27",
    revisionId: "aebb67c0-ad0c-4c14-930d-2c594349caab",
    contentHash:
      "a9ef470b14aba06cedc8f21a562f25f77f090c528e4c596549c53dec29850a2b",
    definitionId: 628,
    texts: {
      de: {
        title: "Materialanforderung",
        subtitle: null,
        rulesText: "Ziehe 4 Karten.",
      },
      en: {
        title: "Supply Requisition",
        subtitle: null,
        rulesText: "Draw 4 cards.",
      },
    },
  },
} as const;
export const NEUTRAL_OPERATION_INPUT_HASH =
  "54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275";
export const NEUTRAL_OPERATION_SET = {
  schemaVersion: "set-spec-v1",
  setId: "maintenance-window-neutral-operations-prototype",
  name: "Maintenance Window – isolated neutral operations",
  sortOrder: 999,
  publication: { status: "experimental" },
} satisfies SetSpec;

function operation(
  source: (typeof NEUTRAL_OPERATION_SOURCE)[keyof typeof NEUTRAL_OPERATION_SOURCE],
  playCost: number,
  ability: OnPlayCardAbilityImplementation & {
    capabilityKey: ReturnType<typeof capabilityKey>;
    addressability: readonly ["plan", "action", "quote", "debug"];
  },
): CardSpec {
  return {
    schemaVersion: "card-spec-v1",
    identity: {
      cardDefinitionId: cardDefinitionId(source.definitionId),
      title: source.texts.en.title,
      side: "corp",
      cardType: "operation",
    },
    text: {
      schemaVersion: "canonical-card-text-v1",
      rulesText: source.texts.en.rulesText,
    },
    rules: {
      schemaVersion: "card-rules-v1",
      references: [
        {
          source: "card_text",
          reference: source.artifactId,
          note:
            "Revision " +
            source.revisionId +
            "; content SHA256 " +
            source.contentHash +
            "; AgentInput " +
            NEUTRAL_OPERATION_INPUT_HASH,
        },
      ],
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
        playCost: { kind: "fixed", credits: playCost },
        strength: { kind: "not_applicable" },
      },
      abilities: [ability],
    },
    printings: [
      {
        schemaVersion: "printing-spec-v1",
        printingId: "maintenance_window_" + source.definitionId,
        setId: NEUTRAL_OPERATION_SET.setId,
        collectorNumber: source.artifactId.slice(5),
        rarity: "common",
      },
    ],
    publication: {
      schemaVersion: "card-publication-v1",
      status: "experimental",
    },
  };
}
export const BRIDGE_FUNDING_SPEC = operation(
  NEUTRAL_OPERATION_SOURCE["mw-c26"],
  0,
  {
    capabilityKey: capabilityKey("abilities_on_play_gain_credits"),
    addressability: ["plan", "action", "quote", "debug"],
    kind: "on_play",
    costs: "printed",
    condition: { kind: "corp_general_credits_at_most", amount: 1 },
    effects: [
      {
        kind: "gain_credits",
        recipient: "controller",
        amount: 4,
        visibility: "public",
      },
    ],
  },
);
export const SUPPLY_REQUISITION_SPEC = operation(
  NEUTRAL_OPERATION_SOURCE["mw-c27"],
  1,
  {
    capabilityKey: capabilityKey("abilities_on_play_draw_cards"),
    addressability: ["plan", "action", "quote", "debug"],
    kind: "on_play",
    costs: "printed",
    effects: [
      {
        kind: "draw_cards",
        recipient: "controller",
        amount: 4,
        visibility: "public",
      },
    ],
  },
);
export const NEUTRAL_OPERATION_SPECS = [
  BRIDGE_FUNDING_SPEC,
  SUPPLY_REQUISITION_SPEC,
] as const;
