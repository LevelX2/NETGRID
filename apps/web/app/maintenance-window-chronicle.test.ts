import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import {
  fixture as recoverySetup,
  install as installRecovery,
  putInHeap,
  activation,
  submit,
} from "../../../tests/cards/acquisition-removal/fixture";
import { presentation } from "../test-utils/chronicle-run-start";
import { listPublicCardViews } from "@netgrid/cards/server";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import type { GameState, PublicGameEvent, Side } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";

import {
  fortFixture,
  encounter,
  assertReplay,
} from "../../../tests/maintenance-window/fort-strength-relay/fixture";
import { fixture as repairFixture } from "../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  fixture as traceFixture,
  beginRun,
  select,
} from "../../../tests/maintenance-window/reactive-trace/fixture";
import {
  removeEverywhere,
  putCorpRootInRemote,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import {
  corpFixture,
  toRunner,
  chooseCards,
  choose,
  apply as applyFixture,
  offer as fixtureOffer,
} from "../../../tests/maintenance-window/repair-reactive-group/fixture";

import { cardSpec as helix } from "../../../packages/cards/src/specs/maintenance-window/mw_c18_priority-relay.card-spec";
import { cardSpec as mailbox } from "../../../packages/cards/src/specs/maintenance-window/mw_r34_mailbox-zero.card-spec";
import { cardSpec as faultline } from "../../../packages/cards/src/specs/maintenance-window/mw_r07_faultline.card-spec";
import { cardSpec as exchange } from "../../../packages/cards/src/specs/maintenance-window/mw_c83_clearance-exchange.card-spec";

const cards = listPublicCardViews();
const activated = cards
  .filter((card) =>
    card.printings.some((printing) => printing.setId === "maintenance-window"),
  )
  .flatMap((card) =>
    (engineCardByDefinitionId(card.cardDefinitionId)?.engine.abilities ?? [])
      .filter((ability) => ability.kind === "activated")
      .map((ability) => ({ card, ability })),
  );
const messages = { de, en, fr };
function context(locale: keyof typeof messages) {
  return {
    translate: createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate,
    cardPresentationsById: Object.fromEntries(
      cards.map((card) => [
        card.cardDefinitionId,
        {
          title:
            locale === "de"
              ? (card.localizations?.de?.title ?? card.title)
              : card.title,
        },
      ]),
    ),
  };
}
function event(cardId: number, actor: Side): PublicGameEvent {
  return {
    eventId: 1,
    type: "activated_card_ability",
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    publicPayload: {
      actor,
      actionType: "activated_card_ability",
      cardDefinitionId: cardId,
      cardImplementationAbility: "activated",
    },
  };
}
function execute(
  state: GameState,
  side: Side,
  source: string,
  match: (action: ReturnType<typeof getLegalActions>[number]) => boolean = () =>
    true,
) {
  const action = getLegalActions(state, side).find(
    (action) =>
      action.type === "activated_card_ability" &&
      action.source === source &&
      match(action),
  );
  if (!action) throw new Error("Native activated ability offer missing");
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(result.error.message);
  return {
    state: result.state,
    event: result.state.eventLog[result.state.eventLog.length - 1]!,
  };
}
function installRunnerSource(state: GameState, definitionId: number) {
  const card = Object.values(state.cardInstances).find(
    (card) => card.definitionId === definitionId,
  );
  if (!card) throw new Error("Fixture source missing");
  removeEverywhere(state, card.instanceId);
  state.runner.rig.resources.push(card.instanceId);
  Object.assign(card, {
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "rig" },
  });
  return card.instanceId;
}

describe("Maintenance Window ability chronicle", () => {
  it.each(["pass", 0, 1, 2, "pending"] as const)(
    "describes the real HQ choice and result %s in both views and all locales",
    (count) => {
      const f = corpFixture([674], count === "pending");
      let state = toRunner(f.state);
      state = applyFixture(
        state,
        fixtureOffer(
          state,
          "runner",
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        ),
      );
      const before = structuredClone(state);
      expect(
        state.eventLog.at(-1)!.publicPayload.corpHqBottomSelectionStarted,
      ).toBe(true);
      const targets =
        count === "pass"
          ? []
          : count === 0
            ? ["overload_zero"]
            : state.corp.hq.slice(0, count === "pending" ? 1 : count);
      expect(state.pendingChoice?.sourceCardInstanceId).toBe(f.installed[674]![0]);
      const after = chooseCards(state, targets);
      const moved = typeof count === "number" ? count : count === "pending" ? 1 : 0;
      for (const target of targets.filter(id => id !== "overload_zero")) {
        expect(after.corp.hq).not.toContain(target);
        expect(after.corp.rd.slice(-moved)).toContain(target);
      }
      if (moved === 0) expect([...after.corp.hq].sort()).toEqual([...before.corp.hq].sort());
      const key =
        count === "pass"
          ? "hqBottomPassed"
          : count === 0
            ? "hqBottomZero"
            : count === "pending"
              ? "hqBottomMoved"
              : "hqBottomUsed";
      const done = count === "pending" ? choose(after, after.pendingChoice!.options[0]!.id) : undefined;
      for (const locale of ["de", "en", "fr"] as const)
        for (const side of ["corp", "runner"] as const) {
          const ctx = presentation(cards, locale, side),
            subject = ctx.translate(
              side === "corp" ? "actor.you" : "actor.corp",
            ),
            source = ctx.cardPresentationsById[674]!.title;
          const first = getPlayerView(state, side).publicEvents.at(-1)!;
          const opened = ctx.show(first);
          expect(opened.title).toBe(
            ctx.translate("details.hqBottomStarted", { subject, source }),
          );
          const publicResult = getPlayerView(after, side).publicEvents.at(-1)!;
          expect(publicResult.publicPayload).toMatchObject({
            sourceDefinitionId: 674,
            movedCount: moved,
            corpHqBottomUsed: count !== "pass",
            corpHqBottomDrawPending: count === "pending",
          });
          if (locale === "de") for (const event of [first, publicResult])
            expect(formatChronicleEvent(event, side, { cardPresentationsById: ctx.cardPresentationsById }))
              .toEqual(ctx.show(event));
          const result = ctx.show(publicResult);
          const movement = ctx.translate(`details.${key}`, { subject, source, count: moved });
          if (done) {
            const question = ctx.translate("details.corpDrawPending", {
              source: ctx.cardPresentationsById[29]!.title, count: moved + 1,
            });
            expect(result.title).toBe(movement + " " + question);
            const end = getPlayerView(done, side).publicEvents.at(-1)!;
            const panel = ctx.render([publicResult, end], "full");
            expect(panel).toContain(movement);
            expect(panel).not.toContain(question);
            expect(panel).toContain(ctx.show(end).title);
          } else expect(result.title).toBe(movement);
          expect(result.title).not.toMatch(/unknown|inconnu|unbekannt/u);
        }
      assertReplay(before, after);
    },
  );
  it.each(activated)(
    "describes use rather than a generic resolution for $card.title / $ability.capabilityKey",
    ({ card }) => {
      for (const locale of ["de", "en", "fr"] as const) {
        const ctx = context(locale);
        const input = event(card.cardDefinitionId, card.side);
        const original = structuredClone(input);
        const item = formatChronicleEvent(input, card.side, ctx);
        expect(item.title).toBe(
          ctx.translate("event.abilityUsed", {
            subject: ctx.translate("actor.you"),
            card: ctx.cardPresentationsById[card.cardDefinitionId]!.title,
          }),
        );
        expect(item.title).not.toMatch(/aufgelöst|resolved|résolution/u);
        expect(input).toEqual(original);
      }
    },
  );

  it("reports Helix R-4's actual credit action as one concrete, perspective-aware line", () => {
    const gain = helix.engine.abilities[0]!.effects[0]!.amount;
    const state = fortFixture().corpMainState;
    const source = putCorpRootInRemote(state, 671);
    Object.assign(state.cardInstances[source]!, { rezzed: true, faceup: true });
    const { event } = execute(state, "corp", source);
    const original = structuredClone(event);
    for (const [locale, title] of [
      ["de", `Du: Helix R-4 genutzt: ${gain} Credits erhalten.`],
      ["en", `You: used Helix R-4: gained ${gain} credits.`],
      ["fr", `Vous : utilisation de Helix R-4 : ${gain} crédits reçus.`],
    ] as const) {
      const ctx = context(locale);
      const item = formatChronicleEvent(event, "corp", ctx);
      expect(item.title).toBe(title);
      expect(
        withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", ctx.cardPresentationsById, ctx.translate),
      ).toEqual([]);
      expect(formatChronicleEvent(event, "runner", ctx).title).not.toContain(
        ctx.translate("actor.you"),
      );
      expect(item.description ?? "").not.toContain("Credits erhalten");
    }
    expect(event).toEqual(original);
  });

  it.each([634, 651])(
    "uses actual draw/credit outcomes for source %i",
    (definitionId) => {
      const state = fortFixture([], 635, [], [634, 651]).state;
      const source = installRunnerSource(state, definitionId);
      const { event } = execute(
        state,
        "runner",
        source,
        (action) => !action.payload?.serverId,
      );
      const item = formatChronicleEvent(event, "runner", context("de"));
      expect(item.title).toBe(
        definitionId === 634
          ? "Du: Die Stadt schläft nie genutzt: 2 Karten gezogen."
          : "Du: Vorschuss genutzt: 2 Credits erhalten.",
      );
      expect(
        item.title.match(/Die Stadt schläft nie|Vorschuss/gu),
      ).toHaveLength(1);
      if (definitionId === 634) {
        for (const [locale, outcome] of [
          ["de", ": Die Stadt schläft nie genutzt: 2 Karten gezogen."],
          ["en", ": used The City Never Sleeps: drew 2 cards."],
          [
            "fr",
            " : utilisation de The City Never Sleeps : 2 cartes piochées.",
          ],
        ] as const) {
          const ctx = context(locale);
          for (const viewer of ["runner", "corp"] as const) {
            const subject = ctx.translate(
              viewer === "runner" ? "actor.you" : "actor.runner",
            );
            expect(formatChronicleEvent(event, viewer, ctx).title).toBe(
              subject + outcome,
            );
          }
        }
      }
    },
  );

  it("reports Mailbox Zero's actual draw and maintenance in both views and all locales", () => {
    const draw = mailbox.engine.abilities[0]!.effects[0]!.amount;
    let state = fortFixture([], 635, [], [689]).state;
    state.runner.credits = 20;
    state.runner.clicks = 8;
    const source = moveRunnerCardToGrip(state, 689);
    state = applyFixture(
      state,
      fixtureOffer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      ),
    );
    const activated = execute(state, "runner", source);
    state = activated.state;
    const repair = fixtureOffer(
      state,
      "runner",
      (a) => a.type === "repair_card" && a.source === source,
    );
    state = applyFixture(state, repair);
    for (const [locale, outcome] of [
      ["de", `: Briefkasten Null genutzt: ${draw} Karten gezogen.`],
      ["en", `: used Mailbox Zero: drew ${draw} cards.`],
      ["fr", ` : utilisation de Mailbox Zero : ${draw} cartes piochées.`],
    ] as const) {
      const ctx = context(locale);
      for (const viewer of ["runner", "corp"] as const) {
        const subject = ctx.translate(
          viewer === "runner" ? "actor.you" : "actor.runner",
        );
        const events = getPlayerView(state, viewer).publicEvents;
        const drawEvent = events.find(
          (e) => e.stateVersionAfter === activated.event.stateVersionAfter,
        )!;
        expect(formatChronicleEvent(drawEvent, viewer, ctx).title).toBe(
          subject + outcome,
        );
        const repairEvent = events.at(-1)!;
        const repairText = formatChronicleEvent(repairEvent, viewer, ctx).title;
        expect(repairText).toContain(ctx.cardPresentationsById[689]!.title);
        expect(repairText).not.toMatch(
          /unknown|inconnu|unbekannt|aufgelöst|resolved|résolution/u,
        );
      }
    }
  });

  it("publishes both cards actually repaired by Pit Crew", () => {
    const count = 2;
    const fixture = repairFixture([677, 651, 660]);
    const source = fixture.installed[677]![0]!;
    fixture.state.cardInstances[fixture.installed[651]![0]!]!.maintenance =
      true;
    fixture.state.cardInstances[fixture.installed[660]![0]!]!.maintenance =
      true;
    const before = structuredClone(fixture.state);
    const { event, state: after } = execute(
      fixture.state,
      "runner",
      source,
      (action) =>
        Boolean(action.payload?.maintenanceRepairSecondTargetId) === true,
    );
    expect(event.publicPayload.repairedCardCount).toBe(count);
    expect(event.publicPayload.paidRepairCredits).toBe(2);
    assertReplay(before, after);
    for (const locale of ["de", "en", "fr"] as const) {
      const ctx = context(locale);
      const item = formatChronicleEvent(event, "runner", ctx);
      if (locale === "de")
        expect(formatChronicleEvent(event, "runner", { cardPresentationsById: ctx.cardPresentationsById })).toEqual(item);
      expect(item.title).toBe(
        ctx.translate("details.activatedRepair", {
          subject: ctx.translate("actor.you"),
          source: ctx.cardPresentationsById[677]!.title,
          count,
        }),
      );
    }
  });

  it("reports Faultline's executed ICE-strength reduction from its public result", () => {
    const fixture = fortFixture([666], 635);
    const state = encounter(fixture);
    const before = structuredClone(state);
    const { event, state: after } = execute(state, "runner", fixture.ids[0]!);
    assertReplay(before, after);
    const change = faultline.engine.abilities[0]!.effects[0]!.amount;
    expect(change).toBeLessThan(0);
    expect(event.publicPayload.iceStrengthBonusApplied).toBe(change);
    expect(event.publicPayload.targetCardDefinitionId).toBe(635);
    expect(after.runner.heap).toContain(fixture.ids[0]);
    expect(formatChronicleEvent(event, "runner", context("de")).title).toBe(
      `Du: mit Bruchlinie die Stärke von Bastion für diese Begegnung um ${-change} gesenkt. Bruchlinie wurde getrasht.`,
    );
  });

  it("reports the real heap install and source removal to both players", () => {
    const f = installRecovery(recoverySetup(), 662);
    putInHeap(f.state, 223);
    const action = activation(f.state, f.id)!;
    const result = submit(f.state, action);
    if (!result.ok) throw Error(result.error.message);
    for (const side of ["corp", "runner"] as const)
      for (const locale of ["de", "en", "fr"] as const) {
        const event = getPlayerView(result.state, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          heapProgramInstalled: true,
          installedProgramDefinitionId: 223,
        });
        const ctx = context(locale);
        const item = formatChronicleEvent(event, side, ctx);
        expect(item.title).toBe(ctx.translate("resultList.activated", { source: ctx.cardPresentationsById[662]!.title }));
        expect(item.resultLines).toEqual([
          { key: "direct:sourceRemoved", text: ctx.translate("resultList.directSourceRemoved"), cardDefinitionIds: [] },
          { key: "direct:installPayment", text: ctx.translate("details.installCost", { total: 5 }), cardDefinitionIds: [] },
          { key: "direct:installed", text: ctx.translate("resultList.directHeapInstalled", { program: ctx.cardPresentationsById[223]!.title }), cardDefinitionIds: [223] },
        ]);
        const ordinal = (f.state.turnActionsSpent ?? 0) + 1;
        expect(item.actionUse).toMatchObject({ clicks: 1, start: ordinal, end: ordinal });
        expect(item.diagnostic).toBeUndefined();
      }
  });
  it.each([exchange.identity.cardDefinitionId, 675])(
    "describes source %i's real archive/hand choice only after confirmation",
    (definitionId) => {
      const state = fortFixture([], 635, [
        exchange.identity.cardDefinitionId,
        675,
        28,
      ]).corpMainState;
      const payout = exchange.engine.abilities[0]!.effects[0]!;
      if (definitionId === 675) {
        const card = Object.values(state.cardInstances).find(
          (card) => card.definitionId === 28,
        )!;
        removeEverywhere(state, card.instanceId);
        state.corp.archives.push(card.instanceId);
        Object.assign(card, {
          faceup: true,
          rezzed: false,
          zone: { side: "corp", zone: "archives" },
        });
      }
      const source = putCorpRootInRemote(state, definitionId);
      Object.assign(state.cardInstances[source]!, {
        rezzed: true,
        faceup: true,
      });
      const activated = execute(state, "corp", source);
      const ctx = context("de");
      const opened = formatChronicleEvent(activated.event, "corp", ctx);
      if (definitionId === exchange.identity.cardDefinitionId) {
        expect(activated.state.corp.hq).toEqual(state.corp.hq);
        expect(activated.state.corp.credits).toBe(state.corp.credits);
        expect(opened.title).not.toMatch(/gezogen|erhalten/);
        const prompt = ctx.translate("details.corpDiscardStarted", {
          source: "Restpostenbörse",
          draw: "",
          count: 1,
        });
        expect(opened.title).toBe(prompt);
        const runnerEvent = getPlayerView(activated.state, "runner").publicEvents.at(-1)!;
        expect(formatChronicleEvent(runnerEvent, "runner", ctx).title).toBe(
          prompt,
        );
      } else
        expect(opened.title).toBe(
          "Mit Kaltarchiv eine offene Nichtagenda aus dem Archiv zum Unterlegen unter F&E auswählen.",
        );
      if (definitionId === 675)
        expect(activated.state.corp.archives).toEqual(state.corp.archives);
      const choice = activated.state.pendingChoice;
      if (!choice) throw new Error("Actual Corp card choice missing");
      const action = getLegalActions(activated.state, "corp").find(
        (action) => action.type === "resolve_choice",
      )!;
      const result = applyAction(activated.state, {
        matchId: activated.state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: activated.state.stateVersion,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [choice.options[0]!.id],
        },
      });
      if (!result.ok) throw new Error(result.error.message);
      const completed =
        result.state.eventLog[result.state.eventLog.length - 1]!;
      expect(formatChronicleEvent(completed, "corp", ctx).title).toBe(
        definitionId === exchange.identity.cardDefinitionId
          ? `Du: mit Restpostenbörse 1 Karte aus HQ verdeckt ins Archiv abgeworfen und ${payout.gainCredits} Credits erhalten. Korp: durch Restpostenbörse ${payout.drawCount} Karte gezogen.`
          : `Du: mit Kaltarchiv ${ctx.cardPresentationsById[28]!.title} offen aus dem Archiv unter F&E gelegt.`,
      );
      if (definitionId === exchange.identity.cardDefinitionId) {
        expect(result.state.corp.credits).toBe(
          state.corp.credits + payout.gainCredits,
        );
        expect(result.state.corp.rd).toHaveLength(
          state.corp.rd.length - payout.drawCount,
        );
        expect(result.state.corp.archives).toHaveLength(
          state.corp.archives.length + 1,
        );
        const discarded = choice.options[0]!.value;
        expect(result.state.corp.archives).toContain(discarded);
        const runnerEvent = getPlayerView(result.state, "runner").publicEvents.at(-1)!;
        expect(JSON.stringify(runnerEvent)).not.toContain(discarded);
      } else {
        expect(result.state.corp.archives).toHaveLength(
          state.corp.archives.length - 1,
        );
        expect(result.state.corp.rd.at(-1)).toBe(
          state.corp.archives.find(
            (id) => state.cardInstances[id]!.definitionId === 28,
          ),
        );
      }
      for (const locale of ["en", "fr"] as const)
        expect(
          formatChronicleEvent(completed, "corp", context(locale)).title,
        ).not.toMatch(/resolved|résolution|unknown|inconnu/u);
    },
  );

  it("describes Tessa Ried, Dispatch's opening without claiming cards have already been arranged or drawn", () => {
    const state = fortFixture([], 635, [683]).corpMainState;
    const source = putCorpRootInRemote(state, 683);
    Object.assign(state.cardInstances[source]!, { rezzed: true, faceup: true });
    const { event } = execute(state, "corp", source);
    expect(formatChronicleEvent(event, "corp", context("de")).title).toBe(
      "Du: mit Tessa Ried, Disposition die Neuordnung der F&E-Spitze vorbereitet.",
    );
  });

  it("names Phantom Transmitter's actual trace cancellation without inventing bids or card contents", () => {
    const fixture = traceFixture();
    let state = beginRun(fixture);
    const option = state.pendingChoice!.options.find(
      (option) => option.value === fixture.transmitter,
    )!;
    state = select(state, option.id);
    const event = state.eventLog[state.eventLog.length - 1]!;
    expect(event.publicPayload.traceResolvedBeforePayments).toBe(true);
    expect(formatChronicleEvent(event, "runner", context("de")).title).toBe(
      "Du: Phantomsender getrasht und den Aufspürversuch von Jäger vor den Geboten erfolglos beendet.",
    );
    expect(event.publicPayload.corpBid).toBeUndefined();
    expect(event.publicPayload.runnerBid).toBeUndefined();
  });
});
