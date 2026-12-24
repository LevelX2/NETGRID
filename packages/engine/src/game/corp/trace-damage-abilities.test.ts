import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  buildCorpTraceDamageAbilityActionsForCard,
  corpTraceDamageAbilityProfileForDefinition,
  handleCorpTraceDamageActivatedAbility,
  type CorpTraceDamageAbilityHost,
} from "./trace-damage-abilities";
import type { CardImplementationDefinition } from "../../card-implementations/types";

function definition(
  id: number,
  title = String(id),
  type: CardDefinition["type"] = "agenda",
): CardDefinition {
  return {
    id: id as CardDefinitionId,
    title: String(title),
    type,
  } as CardDefinition;
}

function instance(
  cardId: CardInstanceId,
  definitionId: number,
  zone: CardInstance["zone"] = { side: "corp", zone: "scoreArea" },
): CardInstance {
  return {
    id: cardId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    faceup: true,
    rezzed: true,
    zone,
  } as unknown as CardInstance;
}

function traceTagImplementation(
  definitionId: CardDefinitionId,
  traceBase: number,
): CardImplementationDefinition {
  return {
    cardDefinitionId: definitionId,
    abilities: [
      {
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "trace",
            traceLimit: traceBase,
            onSuccess: [
              {
                kind: "add_tags",
                recipient: "runner",
                amount: 1,
                visibility: "public",
              },
            ],
            visibility: "public",
          },
        ],
      },
    ],
  };
}

function taggedMeatDamageImplementation(
  definitionId: CardDefinitionId,
  amount: number,
): CardImplementationDefinition {
  return {
    cardDefinitionId: definitionId,
    abilities: [
      {
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        condition: { kind: "runner_is_tagged" },
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "meat",
            amount,
            preventable: true,
            visibility: "public",
          },
        ],
      },
    ],
  };
}

type HostInput = {
  legalAction?: LegalAction;
  scoreArea?: CardInstanceId[];
  definitions?: Record<string, CardDefinition>;
  instances?: Record<string, CardInstance>;
  resolveResult?: boolean;
};

function makeHost(input: HostInput = {}) {
  const definitions: Record<string, CardDefinition> = {
    netwatch: definition(419, "Netwatch Operations Office"),
    private: definition(425, "Private Cybernet Police"),
    on_call: definition(420, "On-Call Solo Team"),
    kali: definition(429, "Strike Force Kali"),
    blood_cat: definition(522, "Blood Cat", "asset"),
    solo_squad: definition(554, "Solo Squad", "asset"),
    i_got_a_rock: definition(539, "I Got a Rock", "asset"),
    schlaghund: definition(551, "Schlaghund", "asset"),
    ...input.definitions,
  };
  const scoreArea =
    input.scoreArea ??
    (["netwatch", "private", "on_call", "kali"] as CardInstanceId[]);
  const implementations: Record<string, CardImplementationDefinition> = {
    [definitions.netwatch!.id]: traceTagImplementation(
      definitions.netwatch!.id,
      2,
    ),
    [definitions.private!.id]: traceTagImplementation(
      definitions.private!.id,
      5,
    ),
    [definitions.on_call!.id]: taggedMeatDamageImplementation(
      definitions.on_call!.id,
      1,
    ),
    [definitions.kali!.id]: taggedMeatDamageImplementation(
      definitions.kali!.id,
      2,
    ),
    [definitions.blood_cat!.id]: traceTagImplementation(
      definitions.blood_cat!.id,
      5,
    ),
    [definitions.solo_squad!.id]: taggedMeatDamageImplementation(
      definitions.solo_squad!.id,
      1,
    ),
  };
  const defaultInstances: Record<string, CardInstance> = {
    netwatch: instance("netwatch" as CardInstanceId, definitions.netwatch!.id),
    private: instance("private" as CardInstanceId, definitions.private!.id),
    on_call: instance("on_call" as CardInstanceId, definitions.on_call!.id),
    kali: instance("kali" as CardInstanceId, definitions.kali!.id),
    blood_cat: instance(
      "blood_cat" as CardInstanceId,
      definitions.blood_cat!.id,
      { side: "corp", zone: "serverRoot", serverId: "r1" },
    ),
    solo_squad: instance(
      "solo_squad" as CardInstanceId,
      definitions.solo_squad!.id,
      { side: "corp", zone: "serverRoot", serverId: "r1" },
    ),
    i_got_a_rock: instance(
      "i_got_a_rock" as CardInstanceId,
      definitions.i_got_a_rock!.id,
      { side: "corp", zone: "serverRoot", serverId: "r1" },
    ),
    schlaghund: instance(
      "schlaghund" as CardInstanceId,
      definitions.schlaghund!.id,
      { side: "corp", zone: "serverRoot", serverId: "r1" },
    ),
  };
  const state = {
    corp: { scoreArea } as GameState["corp"],
    cardInstances: { ...defaultInstances, ...input.instances },
  } as CorpTraceDamageAbilityHost["state"];
  const calls = {
    pushed: [] as CardInstanceId[],
    resolved: 0,
  };
  const host: CorpTraceDamageAbilityHost = {
    state,
    ...(input.legalAction ? { legalAction: input.legalAction } : {}),
    cards: {
      definitionFor: (cardId) => definitions[cardId]!,
      implementationForDefinition: (cardDefinition) =>
        implementations[cardDefinition.id],
    },
    callbacks: {
      pushActivatedCardImplementationActions: (
        actions,
        cardId,
        cardDefinition,
      ) => {
        calls.pushed.push(cardId);
        const profile = corpTraceDamageAbilityProfileForDefinition(
          cardDefinition,
          implementations[cardDefinition.id],
        );
        actions.push({
          actionId: `activated_card_ability:corp:${cardId}`,
          side: "corp",
          type: "activated_card_ability",
          label: `${cardDefinition.title}: Fähigkeit nutzen`,
          source: cardId,
          timingPoint: "corp_action.main",
          stateVersion: 1,
          costs: [{ clicks: 1 }],
          abilityRef: {
            sourceCardInstanceId: cardId,
            abilityId: "ability_0",
          },
          payload: {
            cardId,
            cardImplementationAbility: "activated",
            cardImplementationAbilityIndex: 0,
            cardImplementationAbilityTiming: "corp_main",
            ...(profile?.family === "trace_tag"
              ? { traceBase: profile.traceBase }
              : {}),
            ...(profile?.family === "tagged_meat_damage"
              ? {
                  damageType: profile.damageType,
                  damageAmount: profile.damageAmount,
                }
              : {}),
          },
        } as unknown as LegalAction);
      },
      resolveActivatedCardImplementationAbility: () => {
        calls.resolved += 1;
        const legalAction = input.legalAction;
        if (legalAction?.payload) {
          legalAction.payload = {
            ...legalAction.payload,
            delegatedToCardImplementationRuntime: true,
          };
        }
        return input.resolveResult ?? true;
      },
    },
  };
  return { host, calls };
}

function activatedAction(sourceCardId: CardInstanceId): LegalAction {
  return {
    side: "corp",
    type: "activated_card_ability",
    abilityRef: { sourceCardInstanceId: sourceCardId, abilityId: "ability_0" },
    payload: { cardId: sourceCardId },
  } as unknown as LegalAction;
}

describe("corp trace/damage activated abilities", () => {
  it("builds scored agenda trace LegalActions with stable trace bases", () => {
    const { host, calls } = makeHost();

    const netwatch = buildCorpTraceDamageAbilityActionsForCard(
      host,
      "netwatch" as CardInstanceId,
    );
    const privateCybernet = buildCorpTraceDamageAbilityActionsForCard(
      host,
      "private" as CardInstanceId,
    );

    expect(calls.pushed).toEqual(["netwatch", "private"]);
    expect(netwatch).toMatchObject({
      handled: true,
      sourceDefinitionId: 419,
      traceBase: 2,
    });
    expect(privateCybernet).toMatchObject({
      handled: true,
      sourceDefinitionId: 425,
      traceBase: 5,
    });
    expect(netwatch.actions[0]?.actionId).toBe(
      "activated_card_ability:corp:netwatch",
    );
    expect(privateCybernet.actions[0]?.payload).toMatchObject({
      cardId: "private",
      traceBase: 5,
    });
  });

  it("builds scored agenda tagged meat damage LegalActions", () => {
    const { host } = makeHost();

    const onCall = buildCorpTraceDamageAbilityActionsForCard(
      host,
      "on_call" as CardInstanceId,
    );
    const kali = buildCorpTraceDamageAbilityActionsForCard(
      host,
      "kali" as CardInstanceId,
    );

    expect(onCall).toMatchObject({
      handled: true,
      damageType: "meat",
      damageAmount: 1,
      requiresRunnerTagged: true,
    });
    expect(kali).toMatchObject({
      handled: true,
      damageType: "meat",
      damageAmount: 2,
      requiresRunnerTagged: true,
    });
  });

  it("handles scored trace execution through the existing runtime callback", () => {
    const action = activatedAction("netwatch" as CardInstanceId);
    const { host, calls } = makeHost({ legalAction: action });

    const result = handleCorpTraceDamageActivatedAbility(host);

    expect(result).toMatchObject({
      handled: true,
      stateChanged: true,
      sourceCardId: "netwatch",
      sourceDefinitionId: 419,
      traceStarted: true,
      traceBase: 2,
    });
    expect(calls.resolved).toBe(1);
    expect(action.payload).toMatchObject({
      delegatedToCardImplementationRuntime: true,
    });
  });

  it("handles scored damage execution through the existing runtime callback", () => {
    const action = activatedAction("kali" as CardInstanceId);
    const { host, calls } = makeHost({ legalAction: action });

    const result = handleCorpTraceDamageActivatedAbility(host);

    expect(result).toMatchObject({
      handled: true,
      stateChanged: true,
      sourceCardId: "kali",
      sourceDefinitionId: 429,
      damageType: "meat",
      damageAmount: 2,
      requiresRunnerTagged: true,
    });
    expect(calls.resolved).toBe(1);
  });

  it("moves same-path installed trace and damage nodes into the boundary", () => {
    const { host } = makeHost();

    const bloodCat = buildCorpTraceDamageAbilityActionsForCard(
      host,
      "blood_cat" as CardInstanceId,
    );
    const soloSquad = buildCorpTraceDamageAbilityActionsForCard(
      host,
      "solo_squad" as CardInstanceId,
    );

    expect(bloodCat).toMatchObject({
      handled: true,
      sourceDefinitionId: 522,
      traceBase: 5,
    });
    expect(soloSquad).toMatchObject({
      handled: true,
      sourceDefinitionId: 554,
      damageType: "meat",
      damageAmount: 1,
    });
  });

  it("leaves broad random or agenda-point-cost damage families outside", () => {
    const { host } = makeHost();

    expect(
      buildCorpTraceDamageAbilityActionsForCard(
        host,
        "i_got_a_rock" as CardInstanceId,
      ).handled,
    ).toBe(false);
    expect(
      buildCorpTraceDamageAbilityActionsForCard(
        host,
        "schlaghund" as CardInstanceId,
      ).handled,
    ).toBe(false);
  });

  it("does not execute an agenda ability from the Runner score area", () => {
    const source = "netwatch" as CardInstanceId;
    const action = activatedAction(source);
    const { host, calls } = makeHost({
      legalAction: action,
      scoreArea: ["private", "on_call", "kali"] as CardInstanceId[],
      instances: {
        netwatch: { ...instance(source, 419, { side: "runner", zone: "scoreArea" }), controller: "runner" },
      },
    });
    const before = structuredClone(host.state);
    const payload = structuredClone(action.payload);
    expect(handleCorpTraceDamageActivatedAbility(host)).toEqual({ handled: false });
    expect(calls.resolved).toBe(0);
    expect(host.state).toEqual(before);
    expect(action.payload).toEqual(payload);
  });

  it("rejects stale revalidation when the existing runtime callback fails", () => {
    const action = activatedAction("on_call" as CardInstanceId);
    const { host } = makeHost({ legalAction: action, resolveResult: false });

    expect(() => handleCorpTraceDamageActivatedAbility(host)).toThrow(
      "Die Trace-/Damage-Kartenfaehigkeit ist nicht gueltig.",
    );
  });
});
