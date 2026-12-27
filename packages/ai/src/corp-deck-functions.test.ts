import { describe, expect, it } from "vitest";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { AI_HINTS_BY_CARD, RUNTIME_CARDS } from "./ai-hints";
import { buildDeckStrategyProfile } from "./deck-doctrine-strategy";
import {
  deckDoctrineRoleIsAgenda,
  rolesForDeckDoctrineCard,
} from "./deck-doctrine-card-roles";
import { corpDeckInventory, corpToolGroup } from "./simulation/corp-deck-tools";

const sets = [
  "originalset-v1",
  "proteus",
  "classic",
  "chrysalid-matrix",
  "repeat-intrusion-patterns",
];
const stable = Object.values(RUNTIME_CARDS).filter(
  (c) => c.side === "corp" && sets.includes(c.setId),
);
const rows = (...ids: number[]) =>
  ids.map((cardId) => ({ cardId, quantity: 1 }));
const deck = (...ids: number[]) =>
  buildDeckStrategyProfile({
    side: "corp",
    deckSnapshotId: "private",
    cards: rows(...ids),
  });
const tools = (...ids: number[]) => corpDeckInventory({ cards: rows(...ids) });

describe("Corp functions from CardSpec through deck doctrine", () => {
  it.each(sets)("includes supported Corp cards in %s", (set) =>
    expect(stable.some((c) => c.setId === set)).toBe(true),
  );
  it.each(stable)(
    "$setId / $title has a bound role and functional evidence",
    (c) => {
      const id = c.catalogCardId;
      const p = planningCardByDefinitionId(id)!;
      const h = AI_HINTS_BY_CARD.get(id)!;
      expect(h).toMatchObject({
        side: "corp",
        cardType: p.cardType,
        cardId: id,
        quality: { hintReviewed: true, needsHumanReview: false },
      });
      expect(h.roles).toContain(p.cardType);
      expect(rolesForDeckDoctrineCard(id).some(deckDoctrineRoleIsAgenda)).toBe(
        p.cardType === "agenda",
      );
      expect(JSON.stringify(h)).not.toContain("undefined_difficulty");
      expect(new Set(h.functionSignals).size).toBe(
        h.functionSignals?.length ?? 0,
      );
      const plain =
        p.cardType === "agenda" &&
        Object.keys(p.engine).every((k) =>
          ["schemaVersion", "characteristics"].includes(k),
        );
      expect(h.roles.includes("no_ability_agenda")).toBe(plain);
      if (!plain)
        expect(
          (h.functionSignals?.length ?? 0) +
            (h.effects?.length ?? 0) +
            (h.strategySupportPairs?.length ?? 0),
        ).toBeGreaterThan(0);
      const profile = deck(id);
      expect(profile.cardCount).toBe(1);
      expect(
        profile.corpProfile?.scoreProfile.scoreAcceleration,
      ).toBeLessThanOrEqual(1);
      expect(profile.corpProfile?.iceProfile.taxRunCost).toBeLessThanOrEqual(1);
      expect(
        profile.corpProfile?.economyProfile.assetEconomy,
      ).toBeLessThanOrEqual(Number(p.cardType === "asset"));
    },
  );
  it("describes Vault operations as hosted after scoring, not recovered to HQ", () => {
    const hint = AI_HINTS_BY_CARD.get(1003)!;
    expect(hint.functionSignals).toContain("corp.score_host_operations");
    expect(hint.functionSignals).not.toContain("archives.corp_recovery");
    expect(hint.effects).toContainEqual({
      kind: "card_recovery",
      scope: "score_area",
      timing: "when_scored",
      resource: "cards",
      target: "corp.score_host_operations_from_hq_or_archives",
      finite: true,
      amountKind: "dynamic",
    });
  });
  it("distinguishes scored draw control, run tolls and conditional RIP payoffs", () => {
    const signals = (id: number) => AI_HINTS_BY_CARD.get(id)!.functionSignals;
    expect(signals(1104)).toContain("draw.corp_skip_base_draw_for_counter");
    expect(signals(1104)).not.toContain("draw.corp_draw");
    expect(signals(1106)).toEqual(
      expect.arrayContaining(["tag.payoff", "run.corp_pay_or_end_run"]),
    );
    expect(deck(1106).corpProfile?.iceProfile.taxRunCost).toBe(1);
    expect(signals(1130)).toContain("corp_ice.future_damage");
    expect(deck(1130).corpProfile?.iceProfile).toMatchObject({
      damage: 1,
      futureEncounter: 1,
    });
    expect(signals(1145)).toEqual(
      expect.arrayContaining([
        "tag.payoff",
        "tag.cybernetics_trash",
        "damage.payoff",
      ]),
    );
    expect(signals(1150)).toEqual(
      expect.arrayContaining([
        "tag.payoff",
        "run.runner_quota",
        "damage.on_missed_run_quota",
      ]),
    );
    expect(signals(1150)).not.toContain("damage.payoff");
    expect(signals(1166)).toEqual(
      expect.arrayContaining([
        "draw.corp_draw_on_overwrite",
        "risk.hq_discard_on_runner_trash",
      ]),
    );
    expect(signals(1166)).not.toContain("draw.corp_draw");
  });
  it("separates scored action, run end, net click, restricted bank and refund", () => {
    expect(deck(5, 1153, 65).corpProfile?.scoreProfile.scoreAcceleration).toBe(
      0,
    );
    expect(
      deck(509, 546, 404).corpProfile?.scoreProfile.scoreAcceleration,
    ).toBe(3);
    const stock = tools(509, 1153, 546, 404, 5);
    expect(
      corpToolGroup(stock, "extraActions").sources.slice().sort((a, b) => a - b),
    ).toEqual([509, 546]);
    expect(corpToolGroup(stock, "scoredActions").sources).toEqual([404]);
    expect(corpToolGroup(stock, "actionRefund").sources).toEqual([1153]);
    expect(
      deck(1153).functionSignalCounts["action.corp_extra_action_support"],
    ).toBeUndefined();
    expect(
      deck(509).strategyScores["corp.fast_advance"]?.supportEvidence,
    ).toContainEqual(
      expect.objectContaining({
        signal: "score.net_extra_action",
        reason: "support:scoreAcceleration",
      }),
    );
  });
  it("matches compatible targets and keeps prior installation separate from low difficulty", () => {
    expect(deck(130, 415).corpProfile?.scoreProfile.scoreAcceleration).toBe(0);
    const remoteAnchor = (...ids: number[]) =>
      deck(...ids).strategyScores["corp.remote_scoring"]!.anchorEvidence.map(
        (e) => e.cardId,
      );
    expect(remoteAnchor(130, 415)).not.toContain(130);
    expect(remoteAnchor(130, 1110)).toContain(130);
    expect(
      deck(413).strategyScores["corp.fast_advance"]!.anchorEvidence,
    ).toEqual([]);
    expect(
      deck(413, 406).strategyScores["corp.fast_advance"]!.anchorEvidence,
    ).toContainEqual(expect.objectContaining({ cardId: 413 }));
    expect(
      tools(130, 1110).cards.find((c) => c.cardId === 130)?.agendaDiscounts,
    ).toEqual([
      {
        amount: 1,
        activeWhile: "rezzed",
        subtype: "research",
        sameServer: true,
      },
    ]);
    expect(deck(130, 1110).corpProfile?.scoreProfile.scoreAcceleration).toBe(1);
    expect(deck(123, 415).corpProfile?.scoreProfile.scoreAcceleration).toBe(1);
    expect(deck(586, 415).corpProfile?.scoreProfile.scoreAcceleration).toBe(1);
    expect(
      tools(130, 1110, 415).cards.find((c) => c.cardId === 130)
        ?.discountTargets,
    ).toEqual([1110]);
    expect(corpToolGroup(tools(1110, 415), "shortAgenda").sources).toEqual([
      415,
    ]);
    expect(AI_HINTS_BY_CARD.get(586)?.effects).toContainEqual(
      expect.objectContaining({ target: "score.agenda_difficulty_discount" }),
    );
  });
  it("retains competing functions without inventing another copy or liquid income", () => {
    const stock = tools(559, 521, 523, 542, 57, 90, 505, 500, 529, 503);
    expect(
      corpToolGroup(
        stock,
        "transfer",
        "counterIncome",
        "sharedAdvancement",
        "assetIncome",
      ).copies,
    ).toBe(3);
    expect(corpToolGroup(stock, "sharedAdvancement").sources).toEqual([559]);
    expect(corpToolGroup(stock, "clickPayout").sources).toEqual([521]);
    expect(corpToolGroup(stock, "turnPayout").sources).toEqual([523]);
    expect(corpToolGroup(stock, "rezIncome").sources).toEqual([90]);
    expect(corpToolGroup(stock, "operationIncome").sources).toEqual([500]);
    expect(corpToolGroup(stock, "moveCounters").sources).toEqual([503]);
    expect(deck(542, 57, 529).corpProfile?.economyProfile).toMatchObject({
      assetEconomy: 0,
      finite: 0,
    });
    expect(deck(521, 523, 559).corpProfile?.economyProfile).toMatchObject({
      assetEconomy: 3,
      finite: 2,
    });
  });
  it("a follow-up cannot supply the first tag, and a damage operation is not ICE", () => {
    expect(deck(499, 505).corpProfile?.punishProfile.tagSources).toBe(0);
    expect(deck(499, 505, 63).corpProfile?.punishProfile.tagSources).toBe(1);
    expect(deck(8).corpProfile?.remoteProfile.scoringProtection).toBe(0);
    expect(deck(103, 488).corpProfile?.iceProfile.programTrash).toBe(2);
    expect(deck(480).corpProfile?.iceProfile.futureEncounter).toBe(1);
    expect(
      deck(563, 570, 580).corpProfile?.remoteProfile.scoringProtection,
    ).toBe(3);
    const abilities =
      deck(514).strategyScores["corp.ice_tax_glacier"]!.supportEvidence;
    expect(abilities.filter((x) => x.reason === "support:ice")).toEqual([]);
    expect(
      deck(80, 89, 92, 96, 1125, 1135, 1144).corpProfile?.iceProfile.etr,
    ).toBe(7);
    expect(AI_HINTS_BY_CARD.get(1135)?.functionSignals).toContain(
      "corp_ice.breaker_counter_payoff",
    );
  });
});
