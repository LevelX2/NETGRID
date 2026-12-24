import { RandomPurposeCode, type RandomPurpose } from "@netgrid/shared";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { stableLegalActionPayload } from "../turn/action-builders";
import {
  buildCorpSpecialDamageAbilityActionsForCard,
  handleCorpSpecialDamageAbilityAction,
  type CorpSpecialDamageAbilityHost,
} from "./special-damage-abilities";

function definition(
  id: number,
  title: string,
  type: CardDefinition["type"] = "asset",
): CardDefinition {
  return { id: id as CardDefinitionId, title, type } as CardDefinition;
}

function instance(
  id: string,
  definitionId: number,
  zone: CardInstance["zone"] = {
    side: "corp",
    zone: "serverRoot",
    serverId: "r1",
  },
): CardInstance {
  return {
    id: id as CardInstanceId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    faceup: true,
    rezzed: true,
    zone,
  } as unknown as CardInstance;
}

function makeAction(payload: LegalAction["payload"]): LegalAction {
  return {
    side: "corp",
    type: "gain_credit",
    source: "source",
    costs: [{ clicks: 1 }],
    payload,
  } as LegalAction;
}

function makeHost(legalAction?: LegalAction) {
  const definitions: Record<string, CardDefinition> = {
    rock: definition(539, "I Got a Rock"),
    dog: definition(551, "Schlaghund"),
    agenda: definition(2974352677, "Agenda", "agenda"),
  };
  const cardInstances: Record<string, CardInstance> = {
    rock: instance("rock", definitions.rock!.id),
    dog: instance("dog", definitions.dog!.id),
    agenda: instance("agenda", definitions.agenda!.id, {
      side: "corp",
      zone: "scoreArea",
    }),
  };
  const state = {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 7,
    randomCounter: 2,
    corp: {
      scoreArea: ["agenda"],
    },
    runner: {
      tags: 2,
    },
    cardInstances,
  } as unknown as GameState;
  const calls = {
    builtActions: [] as LegalAction[],
    spentAgendaPointCosts: [] as number[],
    damages: [] as Array<{
      type: string;
      amount: number;
      source: CardDefinitionId;
    }>,
    rolls: [] as RandomPurpose[],
    trashedCorp: [] as CardInstanceId[],
  };
  const host: CorpSpecialDamageAbilityHost = {
    state,
    ...(legalAction ? { legalAction } : {}),
    cards: {
      definitionFor: (cardId) => definitions[cardId]!,
      uniqueDirectLongtailImplementationForCard: (cardId) =>
        cardId === "rock"
          ? {
              kind: "tagged_meat_damage",
              requiredRunnerTags: 2,
              agendaPointCost: 3,
              damageType: "meat",
              damageAmount: 15,
              visibility: "public",
            }
          : cardId === "dog"
            ? {
                kind: "tag_threshold_meat_damage_asset",
                damageType: "meat",
                damageAmount: 10,
                trashSourceOnSuccess: true,
                visibility: "public",
              }
            : undefined,
      uniqueDirectLongtailImplementationForDefinition: (definitionId) =>
        definitionId === definitions.rock!.id
          ? {
              kind: "tagged_meat_damage",
              requiredRunnerTags: 2,
              agendaPointCost: 3,
              damageType: "meat",
              damageAmount: 15,
              visibility: "public",
            }
          : definitionId === definitions.dog!.id
            ? {
                kind: "tag_threshold_meat_damage_asset",
                damageType: "meat",
                damageAmount: 10,
                trashSourceOnSuccess: true,
                visibility: "public",
              }
            : undefined,
      rezzedCorpRootCardIds: () => ["rock", "dog"] as CardInstanceId[],
    },
    actions: {
      buildLegalAction: (side, type, label, source, costs, payload) => {
        const action = {
          side,
          type,
          label,
          source,
          costs,
          payload,
        } as LegalAction;
        calls.builtActions.push(action);
        return action;
      },
    },
    agendaPoints: {
      total: () => 3,
      scoredForfeitTargets: () => ["agenda" as CardInstanceId],
      pointsForScoredCard: () => 3,
      forfeitCorpAgendaForPointCost: () => undefined,
      spendPointCost: (requiredPoints) => {
        calls.spentAgendaPointCosts.push(requiredPoints);
        return {
          paidPoints: requiredPoints,
          bonusPointsSpent: 0,
          spentAgendaIds: ["agenda" as CardInstanceId],
          spentAgendaDefinitionIds: [2974352677 as CardDefinitionId],
        };
      },
    },
    damage: {
      resolveDamageOperation: (type, amount, source) => {
        calls.damages.push({ type, amount, source });
        if (legalAction) {
          legalAction.payload = {
            ...(legalAction.payload ?? {}),
            damageResolved: true,
            damageType: type,
            damageAmount: amount,
          };
        }
      },
    },
    rng: {
      rollDie: (purpose) => {
        calls.rolls.push(purpose);
        state.randomCounter += 1;
        return 2;
      },
      randomCounter: () => state.randomCounter,
    },
    trash: {
      trashCorpInstalledCardToArchives: (cardId) =>
        calls.trashedCorp.push(cardId),
    },
  };
  return { host, calls };
}

describe("corp special damage abilities", () => {
  it.each([1, 2, 3, 4, 5, 6])(
    "uses the actual die result %i without treating potential damage as guaranteed",
    (roll) => {
      const legalAction = makeAction({
        cardId: "dog",
        v1921AssetAbility: "schlaghund_tag_damage",
        gainCreditsAmount: 0,
        damageType: "meat",
        potentialDamageAmount: 10,
        randomTagThresholdDamage: true,
      });
      const { host, calls } = makeHost(legalAction);
      host.state.runner.tags = 3;
      host.rng.rollDie = (purpose) => {
        calls.rolls.push(purpose);
        host.state.randomCounter += 1;
        return roll;
      };
      const result = handleCorpSpecialDamageAbilityAction(host);
      expect(result.handled).toBe(true);
      expect(result.dieRoll).toBe(roll);
      expect(result.damageAmount).toBe(roll <= 3 ? 10 : 0);
      expect(calls.damages).toEqual(roll <= 3 ? [{ type: "meat", amount: 10, source: 551 }] : []);
      expect(calls.trashedCorp).toEqual(roll <= 3 ? ["dog"] : []);
      expect(host.state.randomCounter).toBe(3);
    },
  );

  it.each(["rock", "dog"])(
    "publishes zero liquid income for special damage source %s",
    (source) => {
      const { host, calls } = makeHost();
      const action = buildCorpSpecialDamageAbilityActionsForCard(
        host,
        source as CardInstanceId,
      ).actions[0]!;
      const payload = stableLegalActionPayload(
        action.type,
        action.payload!,
        action.visibility,
      );
      expect(payload).toMatchObject({
        gainCreditsAmount: 0,
        damageType: "meat",
        effectKind: "damage",
      });
      if (source === "dog") {
        expect(payload).toMatchObject({
          potentialDamageAmount: 10,
          randomTagThresholdDamage: true,
        });
        expect(payload.damageAmount).toBeUndefined();
      } else
        expect(payload).toMatchObject({ damageAmount: 15, agendaPointCost: 3 });
      expect(calls.rolls).toEqual([]);
      expect(calls.damages).toEqual([]);
    },
  );

  it("builds stable I Got a Rock and Schlaghund LegalActions", () => {
    const { host } = makeHost();

    const rock = buildCorpSpecialDamageAbilityActionsForCard(
      host,
      "rock" as CardInstanceId,
    );
    const dog = buildCorpSpecialDamageAbilityActionsForCard(
      host,
      "dog" as CardInstanceId,
    );

    expect(rock.actions[0]?.payload).toMatchObject({
      cardId: "rock",
      v1920AssetAbility: "tagged_meat_damage",
      agendaPointCost: 3,
      damageType: "meat",
      damageAmount: 15,
    });
    expect(dog.actions[0]?.payload).toEqual({
      cardId: "dog",
      v1921AssetAbility: "schlaghund_tag_damage",
      gainCreditsAmount: 0,
      damageType: "meat",
      damageRecipient: "runner",
      tagDamageHitFaces: 2,
      tagDamageDieFaces: 6,
      potentialDamageAmount: 10,
      randomTagThresholdDamage: true,
    });
  });

  it("executes I Got a Rock through agenda point spend and damage callbacks", () => {
    const legalAction = makeAction({
      cardId: "rock",
      v1920AssetAbility: "tagged_meat_damage",
    });
    const { host, calls } = makeHost(legalAction);

    const result = handleCorpSpecialDamageAbilityAction(host);

    expect(result).toMatchObject({ handled: true, sourceCardId: "rock", sourceDefinitionId: 539 });
    expect(calls.spentAgendaPointCosts).toEqual([3]);
    expect(calls.damages).toEqual([{ type: "meat", amount: 15, source: 539 }]);
    expect(legalAction.payload).toMatchObject({
      agendaPointCost: 3,
      agendaPointCostPaid: 3,
      spentAgendaDefinitionIds: "2974352677",
    });
    expect(legalAction.payload?.specialZoneReason).toBeUndefined();
  });

  it("does not spend agenda points or deal damage from a foreign source", () => {
    const legalAction = makeAction({
      cardId: "dog",
      v1920AssetAbility: "tagged_meat_damage",
    });
    const { host, calls } = makeHost(legalAction);
    const before = structuredClone(host.state);
    expect(() => handleCorpSpecialDamageAbilityAction(host)).toThrow(/passt nicht zur Karte/);
    expect(calls.spentAgendaPointCosts).toEqual([]);
    expect(calls.damages).toEqual([]);
    expect(calls.trashedCorp).toEqual([]);
    expect(host.state).toEqual(before);
  });

  it("executes Schlaghund with stable die purpose, threshold damage, and source trash", () => {
    const legalAction = makeAction({
      cardId: "dog",
      v1921AssetAbility: "schlaghund_tag_damage",
    });
    const { host, calls } = makeHost(legalAction);

    const result = handleCorpSpecialDamageAbilityAction(host);

    expect(result).toMatchObject({
      handled: true,
      damageAmount: 10,
      dieRoll: 2,
      sourceTrashed: true,
    });
    expect(calls.rolls).toEqual([[RandomPurposeCode.TagDamageDie, 551]]);
    expect(calls.damages).toEqual([{ type: "meat", amount: 10, source: 551 }]);
    expect(calls.trashedCorp).toEqual(["dog"]);
    expect(legalAction.payload).toMatchObject({
      v1921DieRoll: 2,
      runnerTags: 2,
      tagThresholdMet: true,
      randomCounterAfter: 3,
      selfTrashed: true,
    });
  });

  it("reports zero Schlaghund damage when the die exceeds the Runner tags", () => {
    const legalAction = makeAction({
      cardId: "dog",
      v1921AssetAbility: "schlaghund_tag_damage",
    });
    const { host, calls } = makeHost(legalAction);
    host.rng.rollDie = (purpose) => {
      calls.rolls.push(purpose);
      host.state.randomCounter += 1;
      return 6;
    };

    const result = handleCorpSpecialDamageAbilityAction(host);

    expect(result).toMatchObject({
      handled: true,
      damageAmount: 0,
      dieRoll: 6,
      sourceTrashed: false,
    });
    expect(calls.damages).toEqual([]);
    expect(calls.trashedCorp).toEqual([]);
    expect(legalAction.payload).toMatchObject({
      v1921DieRoll: 6,
      runnerTags: 2,
      tagThresholdMet: false,
    });
    expect(legalAction.payload).not.toHaveProperty("damageAmount");
    expect(legalAction.payload).not.toHaveProperty("selfTrashed");
  });
});
