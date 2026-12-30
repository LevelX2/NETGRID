import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import { add, choose, play, taxedFixture } from "../../../../tests/maintenance-window/look-what-turned-up/fixture";
import { fixture as mandate } from "../../../../tests/maintenance-window/emergency-mandate/fixture";
import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { presentation } from "../../test-utils/chronicle-run-start";
import { freeBankSupport } from "../../test-utils/chronicle-support";
import { poolPump } from "../../test-utils/chronicle-pump";
import { getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
  putCorpIceOnServer,
  toRunnerTurn,
  v181CardReleaseGame,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { addAllAtOnceGripCard } from "../../../../packages/engine/src/test-fixtures/all-at-once-fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  markupAttributes,
  markupText,
} from "../../test-utils/markup";
import type { CatalogCardDetail } from "../catalog/catalog-types";
import { ReadingPosition } from "../match-rail/reading-position";
import { counterTitle, installedCounterLocation } from "./model/counter-detail";
import { ChroniclePanel } from "./ChroniclePanel";
import { shouldSuppressChronicleEventItem, type ChronicleTranslate } from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const taxSource = listPublicCardViews().find((card) => card.cardDefinitionId === 544)!;

function detail(cardId: number): CatalogCardDetail {
  return {
    catalogCardId: cardId,
    title: String(cardId),
    side: "corp",
    type: "ice",
    subtypes: [],
    faction: "test",
    setId: "test",
    statuses: {
      imported: true,
      validated: true,
      catalog_ready: true,
      implemented: true,
      engine_supported: true,
      playable: true,
      human_playable: true,
      ai_supported: true,
      deck_legal: true,
      format_legal: true,
      blocked: false,
    },
    blockReasons: [],
    setName: "Test",
    collectorNumber: "1",
    text: "",
    numeric: { rezCost: 1, strength: 1 },
    engineCardId: cardId,
  };
}

function elementsWithClasses(html: string, tag: string, ...classes: string[]) {
  type Element = DefaultTreeAdapterTypes.Element;
  const result: Element[] = [];
  function visit(node: DefaultTreeAdapterTypes.ChildNode) {
    if (!("tagName" in node)) return;
    if (node.tagName === tag) {
      const tokens = node.attrs.find((a) => a.name === "class")?.value.split(/\s+/u);
      if (classes.every((name) => tokens?.includes(name))) result.push(node);
    }
    node.childNodes.forEach(visit);
  }
  parseFragment(html).childNodes.forEach(visit);
  return result;
}

function runnerClickLabels(html: string) {
  return elementsWithClasses(html, "span", "turnActionBadge", "side-runner").map((badge) => {
    const labels = badge.childNodes.filter(
      (child): child is DefaultTreeAdapterTypes.Element =>
        "tagName" in child &&
        child.attrs.some((a) => a.name === "aria-hidden" && a.value === "true") &&
        child.childNodes.some((n) => "value" in n && /^\d+$/u.test(n.value)),
    );
    expect(labels).toHaveLength(1);
    return labels[0]!.childNodes.map((n) => ("value" in n ? n.value : "")).join("");
  });
}

function render(
  events: PublicGameEvent[],
  context: PublicGameEvent[],
  locale: keyof typeof messages,
  side: Side,
  groups: Set<string>,
  loaded: boolean,
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="UTC"
      onError={(e) => {
        throw e;
      }}
    >
      <ChroniclePanel
        events={events}
        turnContextEvents={context}
        side={side}
        cardPresentationsById={{ 544: taxSource }}
        cardDetailsById={loaded ? { 434: detail(434) } : {}}
        displayMode="text-card"
        detailMode="simple"
        cardLanguage={locale}
        onFocusCard={() => {}}
        rail={{
          header: () => null,
          collapsed: false,
          groups: [groups, () => {}],
          reading: new ReadingPosition("top"),
        }}
      />
    </IntlProvider>,
  );
}

it.each([true, false])(
  "keeps one Runner turn and independent controls across languages and delayed card details, HQ run = %s",
  (run) => {
    const initial = toRunnerTurn(v181CardReleaseGame("chronicle-navigation"));
    initial.corp.credits = 20;
    const ice = putCorpIceOnServer(initial, "hq", 434);
    let state = apply(initial, "runner", (a) => a.type === "gain_credit");
    if (run) {
      state = apply(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      );
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_ice" && a.source === ice,
      );
      state = apply(state, "runner", (a) => a.type === "continue_run");
      state = apply(state, "runner", (a) => a.type === "jack_out");
      expect(state.run).toBeUndefined();
    }
    state = apply(state, "runner", (a) => a.type === "gain_credit");
    assertReplay(initial, state);
    for (const side of ["corp", "runner"] as const) {
      const context = getPlayerView(state, side).publicEvents;
      const events = context.slice(initial.eventLog.length);
      const start = events.find(
        (e) => e.publicPayload.actionType === "start_run",
      );
      const runClosed = new Set([`run:0:${start?.eventId}`]);
      const turnClosed = new Set(["turn:runner:2"]);
      const credits = events.filter(
        (e) => e.publicPayload.actionType === "gain_credit",
      );
      expect(credits).toHaveLength(2);
      for (const locale of ["fr", "en", "de"] as const) {
        const t = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
        });
        const turnGroup = t("group.turn", {
          side: t("side.runner"),
          number: 2,
        });
        const runGroup = t("group.run", { server: t("server.hq") });
        const collapse = (group: string) => t("panel.collapseGroup", { group });
        const expand = (group: string) => t("panel.expandGroup", { group });
        const labels = (html: string) =>
          markupAttributes(html, "button", "aria-label");
        const ids = (html: string) =>
          markupAttributes(html, "div", "data-read-key");
        for (const loaded of [false, true]) {
          const show = (keys: Set<string>) =>
            render(events, context, locale, side, keys, loaded);
          const open = show(new Set());
          expect(labels(open)).toEqual(
            run
              ? [collapse(turnGroup), collapse(runGroup)]
              : [collapse(turnGroup)],
          );
          const closed = show(turnClosed);
          expect(labels(closed)).toEqual([expand(turnGroup)]);
          expect(ids(closed)).toEqual([]);
          const creditIds = credits.map((e) => String(e.eventId)).reverse();
          expect(ids(open)).toEqual(expect.arrayContaining(creditIds));
          if (run) {
            expect(ids(open)).toContain(String(start!.eventId));
            expect(markupText(open).split(t("server.hq"))).toHaveLength(2);
            const exit = events.find(e => e.publicPayload.actionType === "jack_out")!;
            const isolated = render([exit], context, locale, side, new Set(), loaded);
            expect(markupText(isolated)).toContain(t("server.hq"));
            expect(labels(isolated)).not.toContain(collapse(runGroup));
            // The public excerpt has a real opening but no turn number.
            const partial = (keys: Set<string>) =>
              render(events, events, locale, side, keys, loaded);
            const excerpt = partial(new Set());
            const parent = t("group.partialTurn", { side: t("side.runner") });
            expect(labels(excerpt)).toEqual([collapse(parent), collapse(runGroup)]);
            expect(ids(excerpt)).toEqual(ids(open));
            const opponent = events.find(e => e.publicPayload.actionType === "rez_ice")!;
            expect(ids(excerpt)).toContain(String(opponent.eventId));
            expect(markupText(excerpt)).toContain(t(side === "corp" ? "actor.you" : "actor.corp"));
            expect(ids(partial(runClosed))).toEqual(creditIds);
            const hidden = partial(new Set(["turn:runner:window-0"]));
            expect(labels(hidden)).toEqual([expand(parent)]);
            expect(ids(hidden)).toEqual([]);
            const onlyTurn = show(runClosed);
            expect(labels(onlyTurn)).toEqual([
              collapse(turnGroup),
              expand(runGroup),
            ]);
            expect(ids(onlyTurn)).toEqual(creditIds);
          }
        }
      }
    }
  },
);
it("keeps the paid tag and its draw source beside the next damage window", () => {
  const start = mandate(1, true);
  addRezzedCorpRootForTest(start, 525, "r1", "tax");
  add(start, 1054, "shield");
  installRunnerHardwareForTest(start, 1054);
  const drawn = apply(start, "runner", a => a.type === "draw_card");
  const tax = choose(drawn, ["take_tag"]);
  const damage = choose(tax, ["buy_through_1"]);
  expect(damage.corp.credits).toBe(tax.corp.credits - 1);
  expect(damage.runner.tags).toBe(1);
  const prevent = damage.pendingChoice!.options.find(o => o.id.endsWith("__prevent_amount_2"))!.id;
  const avoided = choose(damage, [prevent]);
  const passed = choose(damage, ["pass"]);
  expect(avoided.runner.grip.length).toBe(damage.runner.grip.length);
  expect(passed.runner.grip.length).toBe(damage.runner.grip.length - 2);
  for (const end of [passed, avoided]) assertReplay(start, end);
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(damage, side).publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({
      drawTaxDecision: "tag", drawTaxTagsAdded: 1, sourceDefinitionId: 525,
      tagShieldDefinitionId: 1054, tagShieldCreditsPaid: 1,
      imminentEventType: "damage", eventModificationCauseDefinitionId: 724,
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const view = presentation(listPublicCardViews(), locale, side);
      const text = view.render([event], "simple");
      const source = testCardTitle(525, locale);
      expect(text.split(source)).toHaveLength(2);
      expect(text.split(testCardTitle(724, locale))).toHaveLength(2);
      expect(text).toContain(view.translate("details.tagShieldResolved", {
        source: testCardTitle(1054, locale), paid: 1, passed: 1, avoided: 0,
      }));
      expect(text).not.toContain(view.translate("details.tagPreventionOpened", { source, amount: 1 }));
    }
  }
});

it("keeps the original cause when a paid tag passes from Corp to Runner prevention", () => {
  const start = taxedFixture();
  add(start, 1054, "shield");
  add(start, 373, "protection");
  installRunnerHardwareForTest(start, 1054);
  const protector = installRunnerResourceForTest(start, 373);
  const draw = apply(start, "runner", a => a.type === "draw_card");
  const offer = choose(draw, ["take_tag"]);
  const second = choose(offer, ["buy_through_1"]);
  expect(second.corp.credits).toBe(offer.corp.credits - 1);
  expect(second.runner.tags).toBe(0);
  expect(second.pendingChoice!.side).toBe("runner");
  const use = choose(second, [second.pendingChoice!.options.find(o => o.id.includes(protector))!.id]);
  const pass = choose(second, ["pass"]);
  expect(pass.runner.tags).toBe(1);
  expect(use.runner.tags).toBe(0);
  for (const end of [use, pass]) assertReplay(start, end);
  for (const viewer of ["corp", "runner"] as const) {
    const event = getPlayerView(second, viewer).publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({
      eventModificationCauseDefinitionId: 525, tagShieldDefinitionId: 1054,
      tagShieldCreditsPaid: 1, eventModificationWindowOpened: true, imminentTagAmount: 1,
    });
    expect(event.publicPayload.sourceDefinitionId).toBeUndefined();
    for (const locale of ["de", "en", "fr"] as const) {
      const view = presentation(listPublicCardViews(), locale, viewer);
      const text = view.render([event], "simple");
      expect(text).toContain(view.translate("details.tagShieldResolved", {
        source: testCardTitle(1054, locale), paid: 1, passed: 1, avoided: 0,
      }));
      expect(text).toContain(view.translate("details.tagPreventionOpened", {
        source: testCardTitle(525, locale), amount: 1,
      }));
      expect(text).not.toContain(testCardTitle(373, locale));
    }
  }
});


it.each([347, 373, 1054])("keeps the actual draw-tax question and its result with %i", protection => {
  for (const drawing of [false, true]) {
    const start = taxedFixture();
    add(start, protection, "protection");
    const install = protection === 373 ? installRunnerResourceForTest : installRunnerHardwareForTest;
    const id = install(start, protection);
    const drawn = drawing ? play(start) : apply(start, "runner", a => a.type === "draw_card");
    const pending = choose(drawn, ["take_tag"]);
    expect(pending.runner.tags).toBe(0);
    expect(pending.pendingChoice!.side).toBe(protection === 1054 ? "corp" : "runner");
    const avoid = protection !== 1054
      ? pending.pendingChoice!.options.find(option => option.id.includes(id))!.id
      : "buy_through_0";
    const avoided = choose(pending, [avoid]);
    const tagged = choose(pending, [protection === 1054 ? "buy_through_1" : "pass"]);
    expect(avoided.runner.tags).toBe(0);
    expect(tagged.runner.tags).toBe(1);
    if (protection === 373) expect(avoided.runner.heap).toContain(id);
    else if (protection === 347) expect(avoided.runner.credits).toBe(pending.runner.credits - 3);
    else expect(tagged.corp.credits).toBe(pending.corp.credits - 1);
    for (const end of [avoided, tagged]) assertReplay(start, end);
    for (const locale of ["de", "en", "fr"] as const) {
      for (const viewer of ["corp", "runner"] as const) {
        const view = presentation(listPublicCardViews(), locale, viewer);
        const t = view.translate;
        const tax = testCardTitle(525, locale);
        const defender = view.cardPresentationsById[protection]!.title;
        const subject = t(viewer === "runner" ? "actor.you" : "actor.runner");
        const visible = (state: typeof start) => {
          const events = getPlayerView(state, viewer).publicEvents.slice(-1);
          expect(events[0]!.publicPayload.eventModificationCauseDefinitionId).toBe(525);
          if (state === avoided && protection !== 1054)
            expect(events[0]!.publicPayload.sourceDefinitionId).toBe(protection);
          const text = view.render(events, "simple");
          expect(text).toContain(tax);
          expect(text).not.toContain(t("event.choiceResolved", { subject }));
          if (drawing) expect(text).toContain(testCardTitle(719, locale));
          const item = view.show(events[0]!);
          expect(item.description ?? "").not.toContain(t("details.citySurveillance", { credits: 0, tags: 0 }));
          return text;
        };
        const open = visible(pending);
        const runnerQuestion = t("details.tagPreventionOpened", { source: tax, amount: 1 });
        expect(open.split(runnerQuestion)).toHaveLength(protection === 1054 ? 1 : 2);
        expect(open).not.toContain(t("details.drawTaxChoice", { subject, source: tax, credits: 0, tags: 0 }));
        const paid = visible(tagged);
        const prevented = visible(avoided);
        if (protection !== 1054) {
          expect(paid).toContain(t("details.tagPreventionDeclined", { subject, source: tax, final: 1 }));
          if (protection === 373)
            expect(prevented.split(t("details.sourceTrashed", { source: defender }))).toHaveLength(2);
          else expect(prevented).toContain(t("details.preventionCreditsPaid", { amount: 3 }));
          expect(prevented).toContain(t("details.tagPrevention", {
            subject, source: defender, decision: t("details.used"), prevented: 1, final: 0,
          }));
        } else {
          expect(open).toContain(t("details.tagShieldOpened", { source: defender, incoming: 1, price: 1 }));
          for (const [result, amount] of [[paid, 1], [prevented, 0]] as const) {
            expect(result).toContain(t("details.tagShieldResolved", {
              source: defender, paid: amount, passed: amount, avoided: 1 - amount,
            }));
          }
        }
      }
    }
  }
});

it.each(["de", "en", "fr"] as const)(
  "keeps a public marker and a protected effect without their empty confirmations in %s",
  locale => {
    // Controlled public marker and two bare confirmations, one with a separate protected effect.
    const marker: PublicGameEvent = {
      type: "resolve_choice", eventId: 5, stateVersionBefore: 4, stateVersionAfter: 5,
      publicPayload: {
        actor: "runner", actionType: "resolve_choice", abilityId: "broken_ice_virus_counter",
        targetCardDefinitionId: 434,
      },
    };
    const plain: PublicGameEvent = {
      ...marker, eventId: 6, stateVersionBefore: 5, stateVersionAfter: 6,
      publicPayload: { actor: "corp", actionType: "resolve_choice" },
    };
    const protectedChoice: PublicGameEvent = {
      ...plain, eventId: 7, stateVersionBefore: 6, stateVersionAfter: 7,
      publicPayload: {
        ...plain.publicPayload,
        resolvedEffects: [{
          kind: "counter_change", side: "runner", effectId: 0, visibility: "hidden_info_barrier",
          counterType: "link_reduction_counter", addedCounterAmount: 1, remainingCounters: 1,
          sourceDefinitionId: 115, sourceTitle: "Doppelganger Antibody",
        }],
      },
    };
    const pending: PublicGameEvent = {
      ...plain, eventId: 8, stateVersionBefore: 7, stateVersionAfter: 8,
      publicPayload: {
        actor: "runner", actionType: "resolve_choice", hackCounterDecayTargetCount: 2,
      },
    };
    const t = createTranslator({ locale, messages: messages[locale], namespace: "Chronicle" });
    const translate = t as unknown as ChronicleTranslate;
    for (const viewer of ["corp", "runner"] as const) {
      const view = presentation(listPublicCardViews(), locale, viewer);
      for (const added of [0, 1, 2]) {
        const remaining = added + 1;
        const scope = { kind: "installed_corp_card", serverId: "rd", area: "ice", positionKey: "ice:0" } as const;
        const result: PublicGameEvent = {
          ...marker,
          publicPayload: {
            ...marker.publicPayload, brokenIceVirusCounterAdded: added, remainingCounters: remaining,
            brokenIceVirusCounterAssignmentCount: 1,
            resolvedEffects: [{
              effectId: 0, kind: "counter_change", side: "runner", visibility: "public",
              reason: "runner_virus_successful_run", runId: 1, serverId: "rd",
              sourceCardInstanceId: "pattel-copy", sourceDefinitionId: 258, targetCardDefinitionId: 434,
              counterType: "pattel", addedCounterAmount: added, remainingCounters: remaining,
              fortVirusCounter: { pending: added ? 0 : 1, prevented: 0, creditsPaid: 0, chargesSpent: 0, targetScope: scope },
              ...(added ? { counterMutation: {
                schemaVersion: "public-counter-mutation-v1", operation: "add", counterType: "pattel",
                scope, before: 1, amount: added, after: remaining,
              } as const } : {}),
            }],
          },
        };
        const html = view.renderMarkup([result, plain, protectedChoice, pending], "simple");
        const ids = markupAttributes(html, "div", "data-read-key");
        expect(ids).toEqual(["8", "7:effect:0", "5:effect:0"]);
        const text = markupText(html);
        expect(text).toContain(t("details.hackCounterDecayChoiceOpened", { count: 2 }));
        expect(text).not.toContain(t("event.choiceResolved", {
          subject: t(viewer === "runner" ? "actor.you" : "actor.runner"),
        }));
        expect(text).not.toContain("Doppelganger Antibody");
        expect(text).toContain(t("details.fortVirusCounterResult", {
          source: testCardTitle(258, locale),
          fort: t("details.counterTargetNamed", {
            card: testCardTitle(434, locale), location: installedCounterLocation(scope, translate),
          }),
          counter: counterTitle("pattel", translate, added), added, remaining,
        }));
        expect(text).not.toContain(t("event.choiceResolved", {
          subject: t(viewer === "corp" ? "actor.you" : "actor.corp"),
        }));
      }
    }
  },
);

it("distinguishes a concrete public choice from a generic acknowledgement regardless of source wording", () => {
  // Synthetic public receipts keep the old German filter phrase in the source itself.
  const choice: PublicGameEvent = {
    type: "resolve_choice",
    eventId: 5,
    stateVersionBefore: 4,
    stateVersionAfter: 5,
    publicPayload: { actor: "corp", actionType: "resolve_choice" },
  };
  expect(withChroniclePresentationForTest(choice, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(true);
  expect(
    withChroniclePresentationForTest({
      ...choice,
      publicPayload: {
        ...choice.publicPayload,
        strategicPlanningGroupChoiceResolved: true,
        drawReplacementSourceDefinitionId: 29,
        strategicPlanningGroupBaseDrawCount: 1,
        strategicPlanningGroupAdditionalDrawCount: 1,
        strategicPlanningGroupDrawnCardCount: 2,
        strategicPlanningGroupNetDrawCount: 1,
        bottomedCardCount: 1,
        destinationZone: "rd_bottom",
      },
    }, presentation => {
      expect(presentation.item.title).toContain("eine Entscheidung beantwortet");
      return shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome);
    }, "corp", { 29: { title: "eine Entscheidung beantwortet" } }),
  ).toBe(false);
});

it("binds support and an ICE reaction to the actual start across revisions and late details", () => {
  // Synthetic receipts isolate the public association independently of the card catalogue.
  const event = (
    eventId: number,
    actionType: string,
    data: Record<string, unknown>,
  ): PublicGameEvent => ({
    eventId,
    type: actionType,
    stateVersionBefore: eventId - 1,
    stateVersionAfter: eventId,
    historyRevision: eventId < 3 ? 0 : 7,
    publicPayload: {
      actor: "runner",
      chronicleTurnSide: "runner",
      chronicleTurnNumber: 2,
      actionType,
      ...data,
    },
  });
  const pending = event(1, "start_run", {
    runnerCostPenaltySupportWindowOpened: true,
    serverId: "hq",
  });
  const support = event(2, "activated_card_ability", freeBankSupport());
  const start = event(3, "start_run", { serverId: "hq" });
  const reaction = event(4, "trigger_ability", {
    actor: "corp",
    sourceDefinitionId: 434,
    runPhase: "encounter",
  });
  const abort = event(5, "jack_out", { jackOutBeforeAccess: true });
  const earlier = event(1, "activated_card_ability", support.publicPayload);
  const events = [earlier, support, start, reaction, abort];
  for (const locale of ["de", "en", "fr"] as const) {
    for (const loaded of [false, true]) {
      const ids = (keys: Set<string>) =>
        markupAttributes(
          render(events, events, locale, "runner", keys, loaded),
          "div",
          "data-read-key",
        );
      expect(ids(new Set(["run:0:3"]))).toEqual(["5", "4", "3", "2", "1"]);
      const gap = [earlier, start, reaction, abort];
      expect(
        markupAttributes(
          render(gap, gap, locale, "runner", new Set(["run:7:3"]), loaded),
          "div",
          "data-read-key",
        ),
      ).toEqual(["1"]);
      expect(ids(new Set(["run:7:3"]))).toEqual([]);
      const unopened = render(
        [pending, support],
        [pending, support],
        locale,
        "runner",
        new Set(),
        loaded,
      );
      expect(elementsWithClasses(unopened, "button", "chronicleGroup", "run")).toHaveLength(0);
    }
  }
});

it("waits for the natively funded HQ run and collapses the support together with that start", () => {
  const initial = toRunnerTurn(v181CardReleaseGame("chronicle-payment"));
  const bank = addAllAtOnceGripCard(initial, 210, "bank");
  const before = apply(
    initial,
    "runner",
    (a) => a.type === "install_card" && a.source === bank,
  );
  addRezzedCorpRootForTest(before, 544, "hq", "run_tax");
  before.runner.credits = 0;
  const opened = apply(
    before,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const supported = apply(
    opened,
    "runner",
    (a) =>
      a.payload?.cardId === bank &&
      a.payload?.cardImplementationAbilityTiming ===
        "runner_cost_penalty_support",
  );
  const started = apply(
    supported,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  assertReplay(before, started);
  expect(opened.run).toBeUndefined();
  expect(opened.runner.clicks).toBe(before.runner.clicks);
  expect(opened.runnerCostPenaltySupportWindow?.paymentContext).toBe(
    "runner_run_start",
  );
  expect(started.run?.attackedServerId).toBe("hq");
  expect(started.runner.clicks).toBe(before.runner.clicks - 1);
  expect(started.runner.credits).toBe(1);
  for (const viewer of ["runner", "corp"] as const) {
    const events = getPlayerView(started, viewer).publicEvents;
    const window = events.slice(before.eventLog.length);
    expect(window).toHaveLength(3);
    const [pending, payment, run] = window;
    expect(pending!.publicPayload.runnerCostPenaltySupportWindowOpened).toBe(
      true,
    );
    expect(run!.publicPayload.actionType).toBe("start_run");
    for (const locale of ["de", "en", "fr"] as const) {
      const ids = (html: string) =>
        markupAttributes(html, "div", "data-read-key");
      const t = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
      });
      const server = t("server.hq");
      const standaloneStart = t("event.runStarted", { subject: "", server })
        .replace(/^[\s:]+/u, "")
        .toLocaleLowerCase(locale);
      const startText = t("event.groupedRunStarted", { subject: "" })
        .replace(/^[\s:]+/u, "")
        .toLocaleLowerCase(locale);
      const partial = getPlayerView(supported, viewer).publicEvents;
      const during = render(
        partial.slice(before.eventLog.length),
        partial,
        locale,
        viewer,
        new Set(),
        false,
      );
      expect(elementsWithClasses(during, "button", "chronicleGroup", "run")).toHaveLength(0);
      expect(ids(during)).toEqual([
        String(payment!.eventId),
        String(pending!.eventId),
      ]);
      expect(markupText(during)).toMatch(/steht noch aus|pending|reste à effectuer/u);
      expect(markupText(during).toLocaleLowerCase(locale)).not.toContain(
        startText,
      );
      expect(markupText(during).toLocaleLowerCase(locale)).not.toContain(
        standaloneStart,
      );
      expect(markupText(during)).toContain(server);
      const after = render(window, events, locale, viewer, new Set(), false);
      expect(markupText(after)).toContain(t("group.run", { server }));
      expect(markupText(after).split(server)).toHaveLength(2);
      expect(markupText(after).toLocaleLowerCase(locale)).not.toContain(standaloneStart);
      expect(markupText(after)).toContain(taxSource.localizations?.[locale]?.title ?? taxSource.title);
      expect(
        markupText(after).toLocaleLowerCase(locale).split(startText),
      ).toHaveLength(2);
      expect(ids(after)).toEqual([
        String(run!.eventId),
        String(payment!.eventId),
      ]);
      // A context-only payment is not evidence in the displayed window.
      const gap = render([pending!, run!], events, locale, viewer, new Set(), false);
      expect(ids(gap)).toEqual([String(run!.eventId), String(pending!.eventId)]);
      expect(markupText(gap)).toMatch(/steht noch aus|pending|reste à effectuer/u);
      const other = {
        ...run!,
        publicPayload: {
          ...run!.publicPayload,
          runnerCostPenaltySupportWindowId: pending!.publicPayload.runnerCostPenaltySupportWindowId! + 1,
        },
      };
      const mismatch = [pending!, payment!, other];
      expect(ids(render(mismatch, mismatch, locale, viewer, new Set(), false)))
        .toContain(String(pending!.eventId));
      expect(
        ids(
          render(
            window,
            events,
            locale,
            viewer,
            new Set([`run:0:${run!.eventId}`]),
            false,
          ),
        ),
      ).toEqual([]);
    }
  }
});

function windowEvent(
  eventId: number,
  actionType: string,
  turn: number,
  facts: Record<string, unknown> = {},
): PublicGameEvent {
  return {
    eventId,
    type: actionType,
    stateVersionBefore: eventId - 1,
    stateVersionAfter: eventId,
    publicPayload: {
      actor: "runner",
      actionType,
      chronicleTurnSide: "runner",
      chronicleTurnNumber: turn,
      ...facts,
    },
  };
}

it.each(["gap", "turn", "versions"] as const)(
  "ends a run at a break in the accepted window (%s)",
  (kind) => {
    const start = windowEvent(11, "start_run", 2, { serverId: "hq" });
    const abort = windowEvent(
      kind === "gap" ? 16 : 12,
      "jack_out",
      kind === "turn" ? 4 : 2,
      { jackOutBeforeAccess: true },
    );
    if (kind === "versions") {
      abort.stateVersionBefore += 3;
      abort.stateVersionAfter += 3;
    }
    const events = [start, abort];
    for (const locale of ["de", "en", "fr"] as const)
      for (const side of ["runner", "corp"] as const) {
        const html = render(
          events,
          events,
          locale,
          side,
          new Set(["run:0:11"]),
          false,
        );
        expect(markupAttributes(html, "div", "data-read-key")).toEqual([
          String(abort.eventId),
        ]);
        expect(
          elementsWithClasses(html, "button", "chronicleGroup", "run"),
        ).toHaveLength(1);
      }
  },
);

it("keeps a run across two deliberately folded pumps", () => {
  const pump = (id: number) =>
    windowEvent(id, "pump_breaker", 2, {
      aiReasonCode: "runner.encounter.pump_breaker",
      pumpBreakerId: "breaker_1",
      pumpStrengthAmount: 1,
      ...poolPump(2, 7 - 2 * (id - 12)),
      breakerStrengthAfter: id - 11,
    });
  const events = [
    windowEvent(11, "start_run", 2, { serverId: "hq" }),
    pump(12),
    pump(13),
    windowEvent(14, "jack_out", 2, { jackOutBeforeAccess: true }),
  ];
  const keys = (groups: Set<string>) =>
    markupAttributes(
      render(events, events, "en", "runner", groups, false),
      "div",
      "data-read-key",
    );
  expect(keys(new Set())).toEqual(["14", "12", "11"]);
  expect(keys(new Set(["run:0:11"]))).toEqual([]);
});

it.each([
  [12, 4],
  [17, 4],
  [17, 2],
])(
  "does not count clicks across a break before event %i in turn %i",
  (id, turn) => {
    const credit = (n: number, t: number) =>
      windowEvent(n, "gain_credit", t, {
        actionCostClicks: 1,
        turnActionOrdinalStart: 1,
        turnActionOrdinalEnd: 1,
      });
    const events = [credit(11, 2), credit(id, turn)];
    for (const locale of ["de", "en", "fr"] as const)
      for (const side of ["runner", "corp"] as const) {
        const html = render(events, events, locale, side, new Set(), false);
        expect(runnerClickLabels(html)).toEqual(["1", "1"]);
      }
  },
);

it("retains the earlier turn anchor when only the run is visible", () => {
  const credit = windowEvent(10, "gain_credit", 2, { actionCostClicks: 1 });
  const start = windowEvent(11, "start_run", 2, { serverId: "hq" });
  delete start.publicPayload.chronicleTurnSide;
  delete start.publicPayload.chronicleTurnNumber;
  const abort = windowEvent(12, "jack_out", 4, { jackOutBeforeAccess: true });
  const events = [start, abort];
  for (const locale of ["de", "en", "fr"] as const)
    for (const side of ["runner", "corp"] as const) {
      const html = render(
        events,
        [credit, ...events],
        locale,
        side,
        new Set(["run:0:11"]),
        false,
      );
      expect(markupAttributes(html, "div", "data-read-key")).toEqual(["12"]);
    }
});

it("starts counting again after an inferred turn and a later explicit turn", () => {
  const end = windowEvent(10, "end_turn", 1, {
    actor: "corp",
    chronicleTurnSide: "corp",
    nextTurnSide: "runner",
  });
  const click = {
    actionCostClicks: 1,
    turnActionOrdinalStart: 1,
    turnActionOrdinalEnd: 1,
  };
  const first = windowEvent(11, "gain_credit", 2, click);
  delete first.publicPayload.chronicleTurnSide;
  delete first.publicPayload.chronicleTurnNumber;
  const last = windowEvent(12, "gain_credit", 4, click);
  const events = [end, first, last];
  const html = render(events, events, "en", "runner", new Set(), false);
  expect(runnerClickLabels(html)).toEqual(["1", "1"]);
});

// Synthetic split directly after an unnumbered change of turn.
it.each(["gap", "versions", "connected", "numbered"] as const)(
  "binds start effects only to a contiguous successor (%s)",
  (kind) => {
    const unnumbered = (
      id: number,
      type: string,
      facts: Record<string, unknown>,
    ) => {
      const event = windowEvent(id, type, 2, facts);
      delete event.publicPayload.chronicleTurnNumber;
      delete event.publicPayload.chronicleTurnSide;
      return event;
    };
    const boundary = unnumbered(10, "end_turn", {
      actor: "corp",
      nextTurnSide: "runner",
      runnerStartOrderOpened: true,
      turnStartOrderOpened: { side: "runner", stateVersion: 10 },
      runnerStartOrderSourceDefinitionIds: "",
      runnerStartOrderHiddenSourceCount: 2,
    });
    const id = kind === "gap" ? 30 : 11;
    const start =
      kind === "numbered"
        ? windowEvent(id, "start_run", 6, { serverId: "hq" })
        : unnumbered(id, "start_run", { serverId: "hq" });
    const rez = unnumbered(id + 1, "rez_ice", {
      actor: "corp",
      sourceDefinitionId: 434,
    });
    if (kind === "versions")
      for (const e of [start, rez]) {
        e.stateVersionBefore += 3;
        e.stateVersionAfter += 3;
      }
    const events = [boundary, start, rez];
    const read = (key?: string) =>
      markupAttributes(
        render(events, events, "de", "runner", new Set(key ? [key] : []), true),
        "div",
        "data-read-key",
      );
    const opening = "10:turn-start-order";
    expect(read()).toEqual(
      expect.arrayContaining([opening, String(id), String(id + 1)]),
    );
    const collapsed = read(
      kind === "numbered" ? "turn:runner:6" : "turn:runner:window-1",
    );
    expect(collapsed).not.toContain(String(id));
    expect(collapsed).not.toContain(String(id + 1));
    expect(collapsed.includes(opening)).toBe(
      kind === "gap" || kind === "versions",
    );
  },
);
