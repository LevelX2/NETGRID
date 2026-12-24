import { localizedCardText } from "../../../../../tests/fixtures/card-localizations";
import { apply, assertReplay, choose, chooseCards, corpFixture, offer } from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import * as registry from "../../card-implementations/registry";
import { cardSpec } from "../../../../cards/src/specs/maintenance-window/mw_c70_mika-noll-receiving-clerk.card-spec";
import {
  activateCorpDrawDiscard,
  assertCorpDiscardReplay,
  corpDrawDiscardFixture,
  exactCorpHand,
  topCorpDraws,
} from "../../test-fixtures/corp-draw-discard-fixture";
import {
  applyChoices,
  applyChoice,
  moveCorpCardCopyToHq,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { discardHandCard } from "../state/zone-mutation";

const parameters = vi.hoisted(() => ({
  drawCount: 3,
  discardCount: 2,
  iceDiscardCreditBonus: 1,
}));
vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  const { legacyCorpDrawDiscardCard, legacyCorpDrawDiscardDefinition } =
    await import("../../test-fixtures/legacy-corp-draw-discard-implementation");
  return {
    ...actual,
    cardSpecImplementations: () =>
      actual
        .cardSpecImplementations()
        .map((rule) =>
          legacyCorpDrawDiscardDefinition(rule, rule.cardDefinitionId),
        ),
    cardSpecImplementationById: (id: number) =>
      legacyCorpDrawDiscardDefinition(
        actual.cardSpecImplementationById(id),
        id,
        parameters,
      ),
    engineCardByDefinitionId: (id: number) =>
      legacyCorpDrawDiscardCard(
        actual.engineCardByDefinitionId(id),
        id,
        parameters,
      ),
  };
});
afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(parameters, {
    drawCount: 3,
    discardCount: 2,
    iceDiscardCreditBonus: 1,
  });
});

it("binds the approved identity, printing, language and ambush subtype", () => {
  expect(cardSpec.identity.cardDefinitionId).toBe(1245);
  expect(cardSpec.engine.characteristics).toMatchObject({
    subtypes: ["ambush"],
    numeric: { rezCost: 0, trashCost: 3 },
  });
  expect(cardSpec.engine).not.toHaveProperty("unique");
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c70",
    collectorNumber: "MW-C70",
    rarity: "uncommon",
  });
  expect(cardSpec.rules.references).toEqual([
    {
      source: "project_ruling",
      reference:
        "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-83663b83-b048-4018-bbf0-bf4746c1d862:13660944150ee52c436cec21fbca435d13b75d0ccf46ec629e1c010e952a38f6",
    },
  ]);
  expect(cardSpec.text.localizations).toMatchObject({
    de: localizedCardText,
    fr: localizedCardText,
  });
});

it.each([0, 1, 2])(
  "pays once for %s actually discarded ICE, without revealing HQ or Archives",
  (iceCount) => {
    const f = corpDrawDiscardFixture();
    const old = exactCorpHand(f.state, [635, 622, 628, 663]);
    discardHandCard(f.state, "corp", moveCorpCardCopyToHq(f.state, 635));
    topCorpDraws(f.state, [684, 684, 684]);
    const before = structuredClone(f.state);
    let state = activateCorpDrawDiscard(before, f.sourceId);
    expect(state.corp.hq).toHaveLength(7);
    expect(state.corp.clicks).toBe(before.corp.clicks - 1);
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(state.pendingChoice).toMatchObject({
      minSelections: 2,
      maxSelections: 2,
    });
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    const ids = [...old.slice(0, iceCount), ...old.slice(2, 4 - iceCount)];
    const offered = state.pendingChoice!.options;
    const selected = ids.map(id => {
      const option = offered.find(candidate => candidate.value === id);
      if (!option) throw new Error("Missing offered hand card");
      return option.id;
    });
    const hqBeforeDiscard = [...state.corp.hq];
    state = applyChoices(state, "corp", selected);
    expect(state.corp.hq).toEqual(hqBeforeDiscard.filter(id => !ids.includes(id)));
    expect(state.corp.credits).toBe(
      before.corp.credits + (iceCount > 0 ? 1 : 0),
    );
    for (const id of ids) {
      expect(state.corp.archives).toContain(id);
      expect(state.cardInstances[id]).toMatchObject({
        faceup: false,
        rezzed: false,
        zone: { side: "corp", zone: "archives" },
      });
      for (const side of ["corp", "runner"] as const)
        expect(
          JSON.stringify(
            getPlayerView(state, side).publicEvents.slice(
              before.eventLog.length,
            ),
          ),
        ).not.toContain(id);
    }
    expect(state.corpHandArchiveSequence).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 1245,
      movedCount: 2,
      corpDiscardCreditsGained: iceCount > 0 ? 1 : 0,
    });
    assertCorpDiscardReplay(before, state);
  },
);

it.each([false, true])(
  "preserves independent quantities and zero/other bonus through draw replacement=%s",
  (spg) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const rule = original(id);
        if (id !== 1245 || !rule) return rule;
        return {
          ...rule,
          abilities: rule.abilities!.map((a) => ({
            ...a,
            effects: a.effects.map((e) =>
              e.kind === "corp_draw_then_discard" ? { ...e, ...parameters } : e,
            ),
          })),
        };
      },
    );
    for (const p of [
      { drawCount: 2, discardCount: 1, iceDiscardCreditBonus: 0 },
      { drawCount: 4, discardCount: 3, iceDiscardCreditBonus: 3 },
      { drawCount: 1, discardCount: 4, iceDiscardCreditBonus: 2 },
    ]) {
      Object.assign(parameters, p);
      const f = corpDrawDiscardFixture({ spg });
      const [ice] = exactCorpHand(f.state, [635]);
      topCorpDraws(f.state, [628, 663, 684, 628, 663]);
      const before = structuredClone(f.state);
      let state = activateCorpDrawDiscard(before, f.sourceId);
      if (spg) {
        expect(state.pendingChoice?.source).toContain(
          "strategic_planning_group_draw",
        );
        state = applyChoice(state, "corp", state.pendingChoice!.options[0]!.id);
      }
      const count = Math.min(p.discardCount, 1 + p.drawCount);
      expect(state.corp.hq).toHaveLength(1 + p.drawCount);
      const drawResults = state.eventLog
        .slice(before.eventLog.length)
        .flatMap(
          (e) =>
            e.publicPayload.resolvedEffects?.filter(
              (effect) => effect.kind === "draw_cards",
            ) ?? [],
        );
      expect(drawResults).toHaveLength(1);
      expect(drawResults[0]).toMatchObject({
        kind: "draw_cards",
        amount: p.drawCount + (spg ? 1 : 0),
        sourceDefinitionId: 1245,
      });
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        corpDiscardDrawnCount: p.drawCount,
        corpDiscardSelectionCount: count,
      });
      expect(state.pendingChoice?.minSelections).toBe(count);
      const ids = [
        ice!,
        ...state.corp.hq.filter((id) => id !== ice).slice(0, count - 1),
      ];
      expect(
        state.pendingChoice!.options.find((o) => o.id === ice)?.metadata
          ?.discardCreditGain,
      ).toBe(p.iceDiscardCreditBonus);
      state = applyChoices(state, "corp", ids);
      expect(state.corp.credits).toBe(
        before.corp.credits + p.iceDiscardCreditBonus,
      );
      expect(state.corp.clicks).toBe(before.corp.clicks - 1);
      expect(state.corp.hq).toHaveLength(1 + p.drawCount - count);
      assertCorpDiscardReplay(before, state);
    }
  },
);

it("keeps the normal credit replacement open after discarding and quotes it as unknown", () => {
  for (const redirect of [0, 1]) {
    const f = corpDrawDiscardFixture({ investmentFirm: true });
    const ids = exactCorpHand(f.state, [635, 622]);
    topCorpDraws(f.state, [684, 684, 684]);
    const before = structuredClone(f.state);
    let state = activateCorpDrawDiscard(before, f.sourceId);
    for (const id of ids) {
      expect(
        state.pendingChoice!.options.find((o) => o.id === id)?.metadata,
      ).toMatchObject({
        discardCreditGainUnknown: true,
      });
      expect(
        state.pendingChoice!.options.find((o) => o.id === id)?.metadata,
      ).not.toHaveProperty("discardCreditGain");
    }
    state = applyChoices(state, "corp", ids);
    expect(state.corpHandArchiveSequence).toBeUndefined();
    expect(state.pendingCorpCreditGainReplacement).toMatchObject({
      requestedAmount: 1,
      sourceDefinitionId: 1245,
    });
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      corpDiscardCreditGainPending: true,
      corpDiscardCreditsGained: 0,
      movedCount: 2,
    });
    state = applyChoice(state, "corp", `redirect_${redirect}`);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.credits).toBe(before.corp.credits + 1 - redirect);
    const firm = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 541 && c.rezzed,
    )!;
    expect(firm.counters?.recurring_credit ?? 0).toBe(redirect * 2);
    assertCorpDiscardReplay(before, state);
  }
});

it("does not reward ICE returned by Strategic Planning Group and stops after R&D exhaustion", () => {
  const f = corpDrawDiscardFixture({ spg: true });
  exactCorpHand(f.state, []);
  topCorpDraws(f.state, [635, 628, 663, 684]);
  const before = structuredClone(f.state);
  let state = activateCorpDrawDiscard(before, f.sourceId);
  const ice = state.pendingCorpDraw!.drawnCardIds.find(
    (id) => state.cardInstances[id]!.definitionId === 635,
  )!;
  const option = state.pendingChoice!.options.find(
    (o) => o.value === ice || o.id === ice,
  )!;
  expect(option).toBeDefined();
  state = applyChoice(state, "corp", option.id);
  expect(state.corp.rd.at(-1)).toBe(ice);
  state = applyChoices(state, "corp", state.corp.hq.slice(0, 2));
  expect(state.corp.credits).toBe(before.corp.credits);
  assertCorpDiscardReplay(before, state);

  const short = corpDrawDiscardFixture();
  exactCorpHand(short.state, []);
  for (const id of short.state.corp.rd.splice(1)) {
    short.state.corp.archives.push(id);
    short.state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
  const shortBefore = structuredClone(short.state);
  state = activateCorpDrawDiscard(short.state, short.sourceId);
  expect(state.winner).toBe("runner");
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corpHandArchiveSequence).toBeUndefined();
  expect(state.corp.credits).toBe(shortBefore.corp.credits);
  assertCorpDiscardReplay(shortBefore, state);
});

it("revalidates timing, source and exact choices without repeating draw or costs", () => {
  const f = corpDrawDiscardFixture();
  const source = f.state.cardInstances[f.sourceId]!;
  source.rezzed = false;
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "activated_card_ability" && a.source === f.sourceId,
    ),
  ).toBe(false);
  source.rezzed = true;
  const maintained = corpDrawDiscardFixture({ source: 674 });
  maintained.state.cardInstances[maintained.sourceId]!.maintenance = true;
  expect(
    getLegalActions(maintained.state, "corp").some(
      (a) =>
        a.type === "activated_card_ability" && a.source === maintained.sourceId,
    ),
  ).toBe(false);
  let state = activateCorpDrawDiscard(f.state, f.sourceId);
  const hash = hashState(state);
  const pending = structuredClone(state);
  const foreign = state.corp.rd[0];
  if (!foreign) throw new Error("Missing R&D counterexample");
  const a = getLegalActions(state, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  for (const ids of [
    [state.corp.hq[0]!, state.corp.hq[0]!],
    ["missing", "missing2"],
    [state.corp.hq[0]!, foreign],
  ]) {
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: ids,
      },
    });
    expect(result).toMatchObject({ ok: false, error: { code: "ERR_INVALID_CHOICE" } });
    expect(result.state).toEqual(pending);
    expect(state).toEqual(pending);
    expect(hashState(state)).toBe(hash);
  }
  const stale = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: a.actionId,
    clientKnownStateVersion: state.stateVersion - 1,
  });
  expect(stale.ok).toBe(false);
  state = applyChoices(state, "corp", state.corp.hq.slice(0, 2));
  expect(state.corp.clicks).toBe(f.state.corp.clicks - 1);
});

it("keeps the existing no-bonus caller and separate activations isolated", () => {
  for (const source of [674, 1245]) {
    const f = corpDrawDiscardFixture({ source });
    exactCorpHand(f.state, [635, 622, 628, 663]);
    topCorpDraws(f.state, [684, 684, 684]);
    const before = structuredClone(f.state);
    let state = activateCorpDrawDiscard(before, f.sourceId);
    const count = state.pendingChoice!.minSelections;
    const ice = state.corp.hq.find(
      (id) => state.cardInstances[id]!.definitionId === 635,
    )!;
    state = applyChoices(state, "corp", [
      ice,
      ...state.corp.hq.filter((id) => id !== ice).slice(0, count - 1),
    ]);
    const paid = state.corp.credits;
    state = activateCorpDrawDiscard(state, f.sourceId);
    const nonIce = state.corp.hq.filter(
      (id) => ![635, 622].includes(state.cardInstances[id]!.definitionId),
    );
    state = applyChoices(state, "corp", nonIce.slice(0, count));
    expect(state.corp.credits).toBe(paid);
    expect(paid).toBe(before.corp.credits + (source === 1245 ? 1 : 0));
    assertCorpDiscardReplay(before, state);
  }
});

it("Synthetic legacy draw/discard pays a real action, draws 2 then privately discards exactly 1", () => {
  const f = corpFixture([674]),
    source = f.installed[674]![0]!,
    before = structuredClone(f.state),
    hand = before.corp.hq.length;
  let state = apply(
    before,
    offer(
      before,
      "corp",
      (a) => a.source === source && a.type === "activated_card_ability",
    ),
  );
  expect(state.corp.clicks).toBe(before.corp.clicks - 1);
  expect(state.corp.hq).toHaveLength(hand + 2);
  expect(state.pendingChoice?.minSelections).toBe(1);
  expect(state.pendingChoice?.maxSelections).toBe(1);
  const target = state.corp.hq[0]!;
  state = chooseCards(state, [target]);
  expect(state.corp.hq).toHaveLength(hand + 1);
  expect(state.corp.archives).toContain(target);
  expect(state.cardInstances[source]!.maintenance).toBeUndefined();
  assertReplay(before, state);
});
it("The legacy base draw finishes Strategic Planning Group before its exact discard", () => {
  const f = corpFixture([674], true),
    source = f.installed[674]![0]!,
    before = structuredClone(f.state),
    hand = before.corp.hq.length;
  let state = apply(
    before,
    offer(
      before,
      "corp",
      (a) => a.source === source && a.type === "activated_card_ability",
    ),
  );
  expect(state.pendingChoice?.source).toContain(
    "strategic_planning_group_draw",
  );
  state = choose(state, state.pendingChoice!.options[0]!.id);
  expect(state.pendingChoice?.source).toContain(
    "corp_hand_archive.draw_discard",
  );
  expect(state.corp.hq).toHaveLength(hand + 2);
  state = chooseCards(state, [state.corp.hq[0]!]);
  expect(state.corp.hq).toHaveLength(hand + 1);
  expect(state.pendingCorpDraw).toBeUndefined();
  assertReplay(before, state);
});
