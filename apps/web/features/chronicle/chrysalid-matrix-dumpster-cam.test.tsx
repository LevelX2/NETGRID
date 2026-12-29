import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { setupCritical, activateCritical } from "../../../../tests/chrysalid-matrix/critical-path-maintenance/fixture";
import { servicePosition, makeServiceRun, corpFromRunner, RD_TRASH } from "../../../../tests/chrysalid-matrix/archive-storage-service/fixture";
import { addCorpCardToHqForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { chronicleSequencePresentation } from "./model/sequence-presentation";
import { presentation } from "../../test-utils/chronicle-run-start";
import { moveRunnerCardToGrip } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { exactCorpHand, corpDrawDiscardFixture, topCorpDraws, activateCorpDrawDiscard } from "../../../../packages/engine/src/test-fixtures/corp-draw-discard-fixture";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  offer,
  assertReplay,
  camFixture,
  installCamera,
  finishCameraRun,
  startCameraRun,
  corpBeforeDiscard,
  corpDiscard,
} from "../../../../tests/chrysalid-matrix/dumpster-cam/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { spacedMarkupText } from "../../test-utils/markup";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const cases = {
  de: [
    "Nach dem erfolgreichen Archiv-Run",
    "Ab drei Kameramarkern",
    "Bastion wurde offen vom HQ ins Archiv abgeworfen",
  ],
  en: [
    "After the successful Archives run",
    "With at least three Cam counters",
    "Bastion was discarded from HQ to Archives face up",
  ],
  fr: [
    "après le piratage réussi des Archives",
    "À partir de trois pions Caméra",
    "Bastion est défaussée du HQ aux Archives face visible",
  ],
} as const;

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner", "observer"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows safe public Cam counter and actual HQ discard to $side in $locale",
  ({ locale, side }) => {
    const f = camFixture();
    const installed = installCamera(f.state, f.camera);
    installed.purgeableRunnerVirusCounters = { corp: { cam: 2 } };
    const active = finishCameraRun(startCameraRun(installed));
    const hidden = corpDiscard(corpBeforeDiscard(installed), f.hand[0]);
    const shown = corpDiscard(corpBeforeDiscard(active), f.hand[0]);
    const target = f.hand[0]!;
    expect(active.purgeableRunnerVirusCounters?.corp?.cam).toBe(3);
    for (const result of [hidden, shown]) {
      expect(result.corp.hq).not.toContain(target);
      expect(result.corp.archives).toContain(target);
    }
    expect(hidden.cardInstances[target]?.faceup).toBe(false);
    expect(shown.cardInstances[target]?.faceup).toBe(true);
    function render(state: typeof shown, detailMode: typeof modes[number]) {
      return renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={events(state, side)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={{
              1048: {
                title: locale === "de" ? "Müllcontainerkamera" : "Dumpster Cam",
                type: "program",
              },
              635: { title: "Bastion", type: "ice" },
            }}
            cardLanguage={locale === "de" ? "de" : "en"}
            displayMode="text-card"
            detailMode={detailMode}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
    }
    assertReplay(installed, hidden);
    assertReplay(installed, shown);
    const restored = JSON.parse(JSON.stringify(shown)) as GameState;
    expect(events(restored, side)).toEqual(events(shown, side));
    for (const mode of modes) {
      const html = spacedMarkupText(render(shown, mode));
      for (const phrase of cases[locale]) expect(html).toContain(phrase);
      expect(html.split(cases[locale][2])).toHaveLength(2);
      expect(spacedMarkupText(render(hidden, mode))).not.toContain(cases[locale][2]);
    }
  },
);


const viewers = ["corp", "runner", "observer"] as const;
const modes = ["simple", "medium", "full"] as const;
const locales = ["de", "en", "fr"] as const;
const cards = listPublicCardViews();

function events(state: GameState, side: typeof viewers[number]) {
  return side === "observer"
    ? state.eventLog.map(event => spectatorEvent(projectEngineEventToPublicEvent(event)))
    : getPlayerView(state, side).publicEvents;
}

function retainedHqFixture(cam = 3) {
  const f = camFixture();
  let start = installCamera(f.state, f.camera);
  start.purgeableRunnerVirusCounters = { corp: { cam } };
  const hand = exactCorpHand(start, [622, 635, 635, 684]);
  const source = moveRunnerCardToGrip(start, 325);
  start.runner.credits = 12;
  start.corp.credits = 10;
  const before = start;
  start = finishCameraRun(startCameraRun(start, "hq"));
  const opened = apply(start, offer(start, "runner", a => a.type === "play_event" && a.source === source));
  const retained = hand[3]!;
  const selected = opened.pendingChoice!.options.find(option => option.value === retained)!;
  const after = apply(opened, offer(opened, "corp", a => a.type === "resolve_choice"), {
    choiceId: opened.pendingChoice!.choiceId,
    selectedOptionIds: [selected.id],
  });
  const discarded = opened.corp.hq.filter(id => id !== retained);
  expect(discarded.map(id => opened.cardInstances[id]!.definitionId)).toEqual([635, 635, 622]);
  expect(new Set(discarded).size).toBe(3);
  expect(after.corp.credits).toBe(opened.corp.credits - 2);
  expect(after.corp.hq).toEqual([retained]);
  expect(after.corp.archives.slice(-3)).toEqual(discarded);
  expect(discarded.every(id => after.cardInstances[id]!.faceup === (cam >= 3))).toBe(true);
  expect(after.cardInstances[retained]!.faceup).toBe(false);
  assertReplay(before, after);
  return { opened, after, discarded, retained };
}

function checkReceiptRows(event: PublicGameEvent, expected: number[], side: typeof viewers[number], locale: typeof locales[number]) {
  const ui = presentation(cards, locale, side);
  const receipts = expected.map(discardedDefinitionId => ({ sourceDefinitionId: 1048, discardedDefinitionId }));
  expect(event.publicPayload.faceupCorpHqDiscards).toEqual(receipts);
  const texts = receipts.map(receipt => ui.translate("details.camFaceupHqDiscard", {
    source: ui.cardPresentationsById[receipt.sourceDefinitionId]!.title,
    card: ui.cardPresentationsById[receipt.discardedDefinitionId]!.title,
  }).replace(/\.$/u, ""));
  function assertOrdered(rendered: string) {
    let last = 0;
    for (const text of texts) {
      const index = rendered.indexOf(text, last);
      expect(index, rendered).toBeGreaterThanOrEqual(last);
      last = index + text.length;
    }
    for (const text of new Set(texts))
      expect(rendered.split(text).length - 1, rendered).toBe(texts.filter(row => row === text).length);
  }
  assertOrdered(ui.show(event).title);
  for (const mode of modes) assertOrdered(ui.render([event], mode));
}

it("preserves actual simultaneous paid HQ discards, producer order and same-definition copies", () => {
  const f = retainedHqFixture();
  const restored = JSON.parse(JSON.stringify(f.after)) as GameState;
  expect(getPlayerView(f.opened, "runner").pendingChoice).toBeUndefined();
  for (const side of viewers) {
    const opening = events(f.opened, side).at(-1)!;
    expect(opening.publicPayload.faceupCorpHqDiscards).toBeUndefined();
    const event = events(f.after, side).at(-1)!;
    expect(event.publicPayload).toMatchObject({ retainedCount: 1, discardedCount: 3, paidCredits: 2 });
    expect(events(restored, side).at(-1)!.publicPayload).toEqual(event.publicPayload);
    for (const id of [...f.discarded, f.retained]) expect(JSON.stringify(event.publicPayload)).not.toContain(id);
    for (const locale of locales) {
      checkReceiptRows(event, [635, 635, 622], side, locale);
      const ui = presentation(cards, locale, side);
      const text = ui.show(event).title;
      const payment = ui.translate("details.retainHqReceipt", {
        subject: ui.translate(side === "corp" ? "actor.you" : "actor.corp"),
        retained: 1, discarded: 3, amount: 2, coverage: "covered",
      }).replace(/\.$/u, "");
      expect(text).toContain(payment);
      expect(text).not.toMatch(/face ?down|verdeckt|face cachée/i);
    }
  }
});

it("diagnoses controlled damaged public HQ discards, preserves native retained-card payment and leaves legitimate absence alone", () => {
  const f = retainedHqFixture();
  const hidden = retainedHqFixture(2);
  for (const side of viewers) {
    const event = events(f.after, side).at(-1)!;
    const valid = event.publicPayload.faceupCorpHqDiscards!;
    const hiddenEvent = events(hidden.after, side).at(-1)!;
    expect(hiddenEvent.publicPayload.faceupCorpHqDiscards).toBeUndefined();
    const opening = events(f.opened, side).at(-1)!;
    const bad: unknown[] = [
      null, {}, [null], [[]],
      [{ discardedDefinitionId: valid[0]!.discardedDefinitionId }],
      [{ sourceDefinitionId: 1048 }],
      [{ sourceDefinitionId: "1048", discardedDefinitionId: 635 }],
      [{ sourceDefinitionId: 1048, discardedDefinitionId: -1 }],
      [{ sourceDefinitionId: 1048, discardedDefinitionId: 1.5 }],
      [{ sourceDefinitionId: Number.MAX_SAFE_INTEGER + 1, discardedDefinitionId: 635 }],
      [{ sourceDefinitionId: 999999, discardedDefinitionId: 635, sourceTitle: "Forged" }],
      [{ sourceDefinitionId: 1048, discardedDefinitionId: 999999, discardedTitle: "Forged" }],
      [valid[0], { sourceDefinitionId: 1048 }],
      [], [valid[0]], [...valid, valid[0]],
    ];
    function withReceipts(receipts: unknown) {
      return { ...event, publicPayload: { ...event.publicPayload, faceupCorpHqDiscards: receipts } } as PublicGameEvent;
    }
    for (const locale of locales) {
      const ui = presentation(cards, locale, side);
      const subject = ui.translate(side === "corp" ? "actor.you" : "actor.corp");
      const payment = ui.translate("details.retainHqReceipt", {
        subject, retained: 1, discarded: 3, amount: 2, coverage: "uncertain",
      }).replace(/\.$/u, "");
      const hiddenPrimary = ui.translate("details.retainHq", {
        subject, retained: 1, discarded: 3, amount: 2,
      }).replace(/\.$/u, "");
      expect(ui.show(hiddenEvent).title).toContain(hiddenPrimary);
      const receiptTexts = valid.map(receipt => ui.translate("details.camFaceupHqDiscard", {
        source: ui.cardPresentationsById[receipt.sourceDefinitionId]!.title,
        card: ui.cardPresentationsById[receipt.discardedDefinitionId]!.title,
      }).replace(/\.$/u, ""));
      const diagnostic = ui.translate("panel.sequenceInvalid", { eventId: event.eventId });
      function assertInvalid(corrupt: PublicGameEvent, brokenUi = ui) {
        const projected = brokenUi.show(corrupt);
        expect(projected.resultLines ?? []).toContainEqual({
          key: "faceup-hq-discard-invalid", diagnostic: "faceup-hq-discard-invalid",
          text: diagnostic, cardDefinitionIds: [],
        });
        expect(projected.title).toContain(payment);
        expect(projected.title).not.toMatch(/face ?down|verdeckt|face cachée/i);
        for (const mode of modes) {
          const rendered = brokenUi.render([opening, corrupt], mode);
          expect(rendered.split(diagnostic)).toHaveLength(2);
          expect(brokenUi.renderMarkup([opening, corrupt], mode).split('data-chronicle-diagnostic="faceup-hq-discard-invalid"')).toHaveLength(2);
          for (const text of receiptTexts) expect(rendered).not.toContain(text);
          expect(rendered).not.toContain("Forged");
        }
      }
      for (const receipts of bad) assertInvalid(withReceipts(receipts));
      for (const id of [1048, 635]) {
        const missing = presentation(cards.filter(card=>card.cardDefinitionId !== id), locale, side);
        // The direct call has no canonical title. The real panel can recover
        // an existing registered locale asset for the SAME definition; a
        // genuinely unknown definition cannot be recovered (tested above).
        expect(missing.show(event).resultLines?.some(line=>line.diagnostic === "faceup-hq-discard-invalid")).toBe(true);
        const blank = presentation(cards, locale, side);
        Object.assign(blank.cardPresentationsById[id]!, { displayTitle: " " });
        assertInvalid(event, blank);
      }
      for (const absent of [undefined]) {
        const item = ui.show(withReceipts(absent));
        expect(item.resultLines?.some(line=>line.diagnostic)).not.toBe(true);
        for (const text of receiptTexts) expect(item.title).not.toContain(text);
      }

    }
  }
});

it("keeps the actual public HQ discard distinct from its private draw and credit gain", () => {
  const f = corpDrawDiscardFixture({ source: 1321 });
  f.state.purgeableRunnerVirusCounters = { corp: { cam: 3 } };
  const [selected, kept] = exactCorpHand(f.state, [635, 622]);
  topCorpDraws(f.state, [684]);
  const drawn = f.state.corp.rd[0]!;
  const opened = activateCorpDrawDiscard(f.state, f.sourceId);
  expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
  const chosen = opened.pendingChoice!.options.find(option => option.value === selected)!;
  const after = apply(opened, offer(opened, "corp", a => a.type === "resolve_choice"), {
    choiceId: opened.pendingChoice!.choiceId,
    selectedOptionIds: [chosen.id],
  });
  expect(after.corp.hq).toEqual(expect.arrayContaining([kept, drawn]));
  expect(after.corp.hq).not.toContain(selected);
  expect(after.corp.archives).toContain(selected);
  expect(after.cardInstances[selected!]!.faceup).toBe(true);
  expect(after.cardInstances[kept!]!.faceup).toBe(false);
  expect(after.cardInstances[drawn]!.faceup).toBe(false);
  expect(after.corp.credits).toBe(opened.corp.credits + 2);
  assertReplay(f.state, after);
  for (const side of viewers) {
    expect(events(opened, side).at(-1)!.publicPayload.faceupCorpHqDiscards).toBeUndefined();
    const event = events(after, side).at(-1)!;
    for (const id of [selected!, kept!, drawn]) expect(JSON.stringify(event.publicPayload)).not.toContain(id);
    for (const locale of locales) {
      checkReceiptRows(event, [635], side, locale);
      const ui = presentation(cards, locale, side);
      const title = ui.show(event).title;
      const source = ui.cardPresentationsById[1321]!.title;
      expect(title).not.toMatch(/face ?down|verdeckt|face cachée/i);
      const gain = ui.translate("details.corpDiscardReceiptCompleted", {
        subject: ui.translate(side === "corp" ? "actor.you" : "actor.corp"),
        gain: 2, count: 1, source, coverage: "covered",
      }).replace(/\.$/u, "");
      const draw = ui.translate("details.mergedDraw", {
        subject: ui.translate("side.corp"), amount: 1, source,
      }).replace(/\.$/u, "");
      expect(title.split(gain)).toHaveLength(2);
      expect(title.split(draw)).toHaveLength(2);
      expect(title).not.toContain(ui.cardPresentationsById[684]!.title);
      expect(title).not.toContain(ui.cardPresentationsById[622]!.title);
    }
  }
});

it("presents the actual paid maintenance HQ discard without revealing its pending search", () => {
  const f = setupCritical(2, "chronicle-real-cam");
  f.state.purgeableRunnerVirusCounters = { corp: { cam: 3 } };
  const after = activateCritical(f.state, "click");
  const actual = after.corp.archives.filter(id => !f.state.corp.archives.includes(id));
  expect(actual).toHaveLength(1);
  expect(after.corp.credits).toBe(0);
  expect(after.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(after.cardInstances[actual[0]!]!.faceup).toBe(true);
  expect(getPlayerView(after, "runner").pendingChoice).toBeUndefined();
  assertReplay(f.state, after);
  const target = after.cardInstances[actual[0]!]!.definitionId;
  for (const side of viewers) {
    const event = events(after, side).at(-1)!;
    expect(JSON.stringify(event.publicPayload)).not.toContain(f.target);
    for (const locale of locales) checkReceiptRows(event, [target], side, locale);
  }
});

it("keeps the actual Archive Service trash and payout apart from the subsequent ordinary HQ discard", () => {
  const f = servicePosition(false, "chronicle-real-cam-service");
  const marked = makeServiceRun(f.state, f.source);
  expect(marked.archiveService?.markers).toBe(1);
  const ready = corpFromRunner(marked);
  ready.purgeableRunnerVirusCounters = { corp: { cam: 3 } };
  ready.corp.credits = 12;
  const op = addCorpCardToHqForTest(ready, RD_TRASH, "cam-archive-chronicle-trash");
  while (ready.corp.hq.length > 7) {
    const id = ready.corp.hq.find(id => id !== op)!;
    ready.corp.hq = ready.corp.hq.filter(x => x !== id);
    ready.corp.rd.push(id);
    ready.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  while (ready.corp.hq.length < 7) {
    const id = ready.corp.rd.shift()!;
    ready.corp.hq.push(id);
    ready.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  const trashed = ready.corp.rd[0]!;
  const discarded = ready.corp.hq.find(id => id !== op)!;
  const didTrash = apply(ready, offer(ready, "corp", a =>
    a.type === "play_operation" && a.source === op && a.payload?.operationRdTrashAmount === 1));
  expect(didTrash.runner.credits).toBe(ready.runner.credits + 1);
  const late = apply(didTrash, offer(didTrash, "corp", a => a.type === "end_turn"));
  const after = corpDiscard(late, discarded);
  expect(after.runner.credits).toBe(didTrash.runner.credits);
  expect(after.corp.archives).toEqual(expect.arrayContaining([trashed, discarded]));
  assertReplay(ready, after);
  for (const side of viewers) {
    const trash = events(didTrash, side).at(-1)!;
    const receipt = events(after, side).at(-1)!;
    expect(trash.publicPayload).toMatchObject({ archiveServiceTrashCount: 1, archiveServiceRunnerCredits: 1 });
    expect(trash.publicPayload.faceupCorpHqDiscards).toBeUndefined();
    expect(receipt.publicPayload.archiveServiceRunnerCredits).toBeUndefined();
    for (const locale of locales) {
      const ui = presentation(cards, locale, side);
      const payout = ui.translate("details.archiveServiceTrash", {
        title: ui.cardPresentationsById[1056]!.title,
        cards: ui.cardPresentationsById[after.cardInstances[trashed]!.definitionId]!.title,
        credits: 1,
      }).replace(/\.$/u, "");
      expect(ui.show(trash).title.split(payout)).toHaveLength(2);
      expect(ui.show(receipt).title).not.toContain(payout);
      checkReceiptRows(receipt, [after.cardInstances[discarded]!.definitionId], side, locale);
      for (const mode of modes) {
        const panel = ui.render([trash, receipt], mode);
        expect(panel.split(payout)).toHaveLength(2);
      }
    }
  }
});

it("preserves the actual public HQ discard through pending and settled credit allocation", () => {
  const f = corpDrawDiscardFixture({ source: 1321, investmentFirm: true });
  f.state.purgeableRunnerVirusCounters = { corp: { cam: 3 } };
  const [selected, kept] = exactCorpHand(f.state, [635, 622]);
  topCorpDraws(f.state, [684]);
  const drawn = f.state.corp.rd[0]!;
  const opened = activateCorpDrawDiscard(f.state, f.sourceId);
  const chosen = opened.pendingChoice!.options.find(option => option.value === selected)!;
  const pending = apply(opened, offer(opened, "corp", a => a.type === "resolve_choice"), {
    choiceId: opened.pendingChoice!.choiceId,
    selectedOptionIds: [chosen.id],
  });
  expect(pending.pendingCorpCreditGainReplacement?.requestedAmount).toBe(2);
  expect(pending.corp.credits).toBe(opened.corp.credits);
  expect(pending.corp.archives).toContain(selected);
  expect(pending.cardInstances[selected!]!.faceup).toBe(true);
  expect(pending.corp.rd[0]).toBe(drawn);
  const redirect = pending.pendingChoice!.options.find(option => option.id === "redirect_1")!;
  const after = apply(pending, offer(pending, "corp", a => a.type === "resolve_choice"), {
    choiceId: pending.pendingChoice!.choiceId,
    selectedOptionIds: [redirect.id],
  });
  expect(after.corp.credits).toBe(pending.corp.credits + 1);
  expect(after.cardInstances[redirect.value as string]!.counters?.recurring_credit).toBe(2);
  expect(after.corp.hq).toEqual(expect.arrayContaining([kept, drawn]));
  expect(after.cardInstances[drawn]!.faceup).toBe(false);
  expect(after.pendingCorpCreditGainReplacement).toBeUndefined();
  assertReplay(f.state, after);
  for (const side of viewers) {
    const interim = events(pending, side).at(-1)!;
    const final = events(after, side).at(-1)!;
    expect(interim.publicPayload.faceupCorpHqDiscards).toEqual([{ sourceDefinitionId: 1048, discardedDefinitionId: 635 }]);
    expect(final.publicPayload.faceupCorpHqDiscards).toBeUndefined();
    const projected = chronicleSequencePresentation([interim, final]).present(interim);
    expect(projected.creditGainState).toBe("settled");
    for (const locale of locales) {
      const ui = presentation(cards, locale, side);
      const completed = ui.show(projected).title;
      const ongoing = ui.show(interim).title;
      for (const title of [ongoing, completed]) expect(title).not.toMatch(/face ?down|verdeckt|face cachée/i);
      const source = ui.cardPresentationsById[1321]!.title;
      const target = ui.cardPresentationsById[541]!.title;
      const subject = ui.translate(side === "corp" ? "actor.you" : "actor.corp");
      const question = ui.translate("details.creditGainChoiceOpened", {
        subject, source, sourceKnown: "yes", target, amount: 2,
      }).replace(/\.$/u, "");
      const allocation = ui.translate("details.creditGainRedirected", {
        subject, source, sourceKnown: "yes", target, pool: 1, redirected: 1, hosted: 2,
      }).replace(/\.$/u, "");
      expect(ongoing.split(question)).toHaveLength(2);
      expect(completed).not.toContain(question);
      expect(ui.show(final).title.split(allocation)).toHaveLength(2);
      expect(ui.show(final).title).not.toContain(ui.cardPresentationsById[684]!.title);
      const text = ui.translate("details.camFaceupHqDiscard", {
        source: ui.cardPresentationsById[1048]!.title,
        card: ui.cardPresentationsById[635]!.title,
      }).replace(/\.$/u, "");
      for (const mode of modes) {
        expect(ui.render([interim], mode).split(text)).toHaveLength(2);
        expect(ui.render([interim, final], mode).split(text)).toHaveLength(2);
      }
    }
  }
});
