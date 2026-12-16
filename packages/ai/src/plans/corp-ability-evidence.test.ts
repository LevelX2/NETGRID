import { describe, expect, it } from "vitest";
import type {
  AiDecisionInput,
  VisibleCard,
  LegalAction,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { corpDeckCombinations } from "../simulation/corp-deck-combinations";
import { corpDeckInventory } from "../simulation/corp-deck-tools";
import { corpAbilityEvidence } from "./corp-ability-evidence";
import type { CorpStrategicOffer } from "./corp-strategic-offers";

function pairs(...ids: number[]) {
  return corpDeckCombinations(
    corpDeckInventory({
      cards: ids.map((cardId) => ({ cardId, quantity: 1 })),
    }),
  );
}
const card = (id: number, extra: Partial<VisibleCard> = {}): VisibleCard => ({
  instanceId: "c" + id,
  definitionId: id,
  known: true,
  type: planningCardByDefinitionId(id)!.cardType,
  ...extra,
});
function inspect(
  id: number,
  other: VisibleCard,
  options: {
    second?: boolean;
    archived?: boolean;
    scored?: boolean;
    held?: boolean;
    preferred?: boolean;
    stale?: boolean;
    legal?: boolean;
    destroy?: boolean;
    operationTarget?: string;
  } = {},
) {
  const x = card(id),
    source = x.instanceId;
  const active = other.definitionId!;
  const op = options.operationTarget ? "play_operation" : "install_card";
  const action: LegalAction = {
    type: op,
    actionId: "a",
    label: op,
    visibility: "private_to_actor",
    targetRequirements: [],
    source,
    side: "corp",
    timingPoint: "corp_action.main",
    costs: [
      {
        clicks: 1,
        ...(options.destroy ? { trashInstalledCardId: other.instanceId } : {}),
      },
    ],
    expiresAtStateVersion: options.stale ? 2 : 3,
    payload: {
      cardId: source,
      ...(options.operationTarget
        ? { targetCardId: options.operationTarget }
        : {}),
      serverId: "s",
      placement: x.type === "ice" ? "ice" : "root",
    },
  };
  const ability = planningCardByDefinitionId(active)!.engine.abilities?.find(
    (a) => a.effects.some((e) => e.kind === "move_advancement_counters"),
  );
  const board = options.scored || options.held ? [] : [other];
  const input = {
    side: "corp",
    playerView: {
      own: {
        gripOrHq: options.held ? [x, other] : [x],
        scoreArea: options.scored ? [other] : [],
      },
      stateVersion: 3,
      timingPoint: "corp_action.main",
      servers: [
        {
          id: options.archived ? "archives" : options.second ? "q" : "s",
          ice: board.filter((r) => r.type === "ice"),
          root: board.filter((r) => r.type !== "ice"),
        },
      ],
    },
    legalActions: [
      action,
      ...(options.legal
        ? [
            {
              ...action,
              source: other.instanceId,
              actionId: "other",
              type: "activated_card_ability",
              payload: { cardImplementationAbilityKey: ability!.capabilityKey },
            },
          ]
        : []),
    ],
  } as unknown as AiDecisionInput;
  return corpAbilityEvidence(
    input,
    pairs(id, active),
    { action: "a", site: "s" },
    {
      immediate: { clicks: 1, credits: 0 },
      forecast: {
        remainingCredits: { minimum: 4 },
        remainingClicks: { minimum: 2 },
      },
    } as CorpStrategicOffer,
    options.preferred ? "transfer" : null,
  );
}
describe("Corp combination requirements at the bound offer", () => {
  it("binds a printed subtype to the right installed ICE", () => {
    expect(pairs(431, 449, 473)).toMatchObject([
      { source: 431, partner: 449, kind: "score_reveal" },
    ]);
    expect(pairs(406)).toEqual([]);
    expect(pairs(413, 406)).toContainEqual(
      expect.objectContaining({
        kind: "discount_scored",
        source: 413,
        partner: 406,
      }),
    );
    expect(inspect(406, card(413), { scored: true }).prepared).toContain(
      "discount_scored",
    );
    // Before scoring, the same pair instead lets Downsizing convert
    // Executive Extraction in HQ. It gives no discount at that time.
    expect(inspect(406, card(413), { held: true })).toMatchObject({
      prepared: ["convert_agendas"],
      held: ["discount_scored"],
      live: [],
    });
  });
  it("only credits the quoted target of an installment operation", () => {
    const ice = card(73, { rezzed: false });
    expect(inspect(109, ice, { operationTarget: ice.instanceId }).live).toEqual(
      ["installment"],
    );
    expect(inspect(109, ice, { operationTarget: "different" }).live).toEqual(
      [],
    );
    expect(
      inspect(
        109,
        { ...ice, rezzed: true },
        { operationTarget: ice.instanceId },
      ).live,
    ).toEqual([]);
  });
  it("requires opposite rez states for the two scoring effects", () => {
    for (const rezzed of [true, false]) {
      const ice = card(449, { rezzed });
      expect(inspect(424, ice).prepared).toEqual(rezzed ? [] : ["score_rez"]);
      expect(inspect(416, ice).prepared).toEqual(rezzed ? ["score_boost"] : []);
    }
    expect(
      inspect(424, card(449, { rezzed: false }), { held: true }).prepared,
    ).toEqual([]);
    expect(
      inspect(416, card(449, { rezzed: true }), { destroy: true }).prepared,
    ).toEqual([]);
  });
  it("binds to the same fort and preserves the installation restriction", () => {
    const bunker = card(130, { rezzed: true });
    expect(inspect(1110, bunker)).toMatchObject({
      prepared: ["discount_fort"],
      requiresPriorInstall: true,
    });
    expect(inspect(1110, bunker, { second: true }).prepared).toEqual([]);
    expect(inspect(1110, card(130, { rezzed: false })).prepared).toEqual([]);
    expect(() => inspect(1110, bunker, { stale: true })).toThrow(
      "action_binding",
    );
  });
  it("does not mistake the Archives discard pile for installed partners", () => {
    const agenda = card(424);
    expect(inspect(449, agenda).prepared).toEqual(["score_rez"]);
    expect(inspect(449, agenda, { archived: true }).prepared).toEqual([]);
  });
  it("only credits a reviewed transfer when the bank and action both exist", () => {
    const bank = card(559, { rezzed: true, advancementCounters: 2 });
    expect(inspect(415, bank, { legal: true, preferred: true })).toMatchObject({
      prepared: ["transfer"],
      reviewed: true,
    });
    expect(inspect(415, bank, { legal: true }).reviewed).toBe(false);
    expect(inspect(415, bank, { preferred: true }).prepared).toEqual([]);
    expect(
      inspect(
        415,
        { ...bank, advancementCounters: 0 },
        { legal: true, preferred: true },
      ).reviewed,
    ).toBe(false);
  });
});
