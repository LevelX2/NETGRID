import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { markupAttributes, markupText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { RandomPurposeCode, type PublicGameEvent, type Side } from "@netgrid/shared";
import { rollDeterministicDie } from "../../../../packages/engine/src/game/state/draw-random";
import { deriveOpponentActionCues } from "../../app/action-cues";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  activateAllAtOnce,
  addAllAtOnceGripCard,
  allAtOnceFixture,
} from "../../../../packages/engine/src/test-fixtures/all-at-once-fixture";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  chronicleRunGroupLabelFromEvent,
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import { ChroniclePanel } from "./ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const publicCards = listPublicCardViews();
function render(
  events: PublicGameEvent[],
  side: Side,
  locale: keyof typeof messages,
  detailMode: "simple" | "medium" | "full",
) {
  const cards = Object.fromEntries(
    publicCards.map((card) => [
      card.cardDefinitionId,
      { ...card, title: card.localizations?.[locale]?.title ?? card.title },
    ]),
  );
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Berlin"
      onError={(e) => {
        throw e;
      }}
    >
      <ChroniclePanel
        events={events}
        side={side}
        cardDetailsById={{}}
        cardPresentationsById={cards}
        displayMode="text-card"
        detailMode={detailMode}
        cardLanguage={locale}
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
}

it.each(["de", "en", "fr"] as const)(
  "groups Panorama's actual run and merges its start once in %s",
  (locale) => {
    for (const server of ["hq", "rd"] as const) {
      const f = allAtOnceFixture();
      for (let index = 0; index < 2; index++) {
        const ice = addRezzedCorpIceForTest(
          f.state,
          465,
          server,
          `panorama_ice_${index}`,
        );
        f.state.cardInstances[ice]!.rezzed = false;
        f.state.cardInstances[ice]!.faceup = false;
      }
      const started = activateAllAtOnce(f.state, server);
      expect(started.run?.attackedServerId).toBe(server);
      const runId = started.run!.runId;
      let continued = started;
      let continuedByRunner = false;
      for (let step = 0; step < 6; step++) {
        const actions = getLegalActions(continued, continued.activeSide);
        const next =
          actions.find((action) => action.type === "continue_run") ??
          actions.find((action) => action.type === "decline_rez");
        if (!next) throw Error("Missing native run step");
        continued = apply(
          continued,
          continued.activeSide,
          (action) => action.actionId === next.actionId,
        );
        if (next.type === "continue_run") {
          continuedByRunner = true;
          break;
        }
      }
      expect(continuedByRunner).toBe(true);
      expect(continued.run?.runId).toBe(runId);
      const before = hashState(continued);
      const replay = replayEvents(f.state, continued.eventLog.slice(f.state.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(before);
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
      }) as unknown as ChronicleTranslate;
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(continued, side).publicEvents.filter(
          (event) => event.stateVersionAfter > f.state.stateVersion,
        );
        expect(events.length).toBeGreaterThanOrEqual(2);
        const binding = (e: PublicGameEvent) => ({
          eventId: e.eventId,
          stateVersionAfter: e.stateVersionAfter,
          paymentPending: e.publicPayload.prepaidRunPaymentPending,
          runStarts: e.publicPayload.resolvedEffects?.filter(effect => effect.kind === "start_run").map(effect => ({ id: effect.effectId, server: effect.serverId })),
        });
        const original = events.map(binding);
        const activation = events[0]!;
        expect(activation.publicPayload.prepaidRunPaymentPending).toBe(false);
        expect(chronicleRunGroupLabelFromEvent(activation, translate)).toBe(
          translate("group.run", {
            server: server === "hq" ? locale === "fr" ? "QG" : "HQ" : locale === "de" ? "F&E" : "R&D",
          }),
        );
        const start = activation.publicPayload.resolvedEffects!.find(
          (effect) => effect.kind === "start_run",
        )!;
        expect(start.serverId).toBe(server);
        expect(
          withChroniclePresentationForTest(activation, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, undefined, translate).some(
            (item) =>
              item.id === `${activation.eventId}:effect:${start.effectId}`,
          ),
        ).toBe(false);
        expect(getPlayerView(replay.state, side).publicEvents.slice(-events.length)).toEqual(events);
        const target = translate("server." + server);
        for (const mode of ["simple", "medium", "full"] as const) {
          const initial = render([activation], side, locale, mode);
          expect(markupText(initial)).toContain("Panorama 2.0");
          const html = render(events, side, locale, mode);
          const groupLabel = chronicleRunGroupLabelFromEvent(activation, translate)!;
          const groupControl = translate("panel.collapseGroup", { group: groupLabel });
          expect(markupAttributes(initial, "button", "aria-label").filter(label => label === groupControl)).toHaveLength(1);
          expect(markupAttributes(html, "button", "aria-label").filter(label => label === groupControl)).toHaveLength(1);
          expect(markupText(html)).toContain("Panorama 2.0");
          for (const panel of [initial, html])
            expect(markupText(panel).split(target), markupText(panel)).toHaveLength(2);
          for (const id of [...continued.corp.hq, ...continued.corp.rd])
            expect(html).not.toContain('"' + id + '"');
        }
        expect(events.map(binding)).toEqual(original);
      }
      expect(hashState(continued)).toBe(before);
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "keeps pending run payment out of a started run group in %s",
  (locale) => {
    const f = allAtOnceFixture();
    const bank = addAllAtOnceGripCard(f.state, 210, "bank");
    f.state = apply(
      f.state,
      "runner",
      (action) => action.type === "install_card" && action.source === bank,
    );
    addRezzedCorpRootForTest(f.state, 544, "r1", "run_tax");
    f.state.runner.credits = 0;
    const pending = activateAllAtOnce(f.state);
    expect(pending.run).toBeUndefined();
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(pending, side).publicEvents.filter(
        (event) => event.stateVersionAfter > f.state.stateVersion,
      );
      expect(events[0]!.publicPayload.prepaidRunPaymentPending).toBe(true);
      expect(chronicleRunGroupLabelFromEvent(events[0]!)).toBeNull();
      for (const mode of ["simple", "medium", "full"] as const) {
        const html = render(events, side, locale, mode);
        const groups = markupAttributes(html, "button", "class")
          .map((classes) => classes.split(/\s+/u))
          .filter((classes) => classes.includes("chronicleGroup"));
        expect(groups).toHaveLength(1);
        expect(groups[0]).toContain("runner");
        expect(groups[0]).not.toContain("run");
        expect(html.match(/<article class="chronicleEntry /g)).toHaveLength(1);
        expect(html).toContain("Panorama 2.0");
        expect(markupText(html)).toContain(locale === "fr" ? "QG" : "HQ");
      }
    }
  },
);

it.each([
  { bank: false, die: 1 },
  { bank: true, die: 1 },
  { bank: true, die: 3 },
  { bank: false, die: 4 },
])("keeps the original and actual prepaid target distinct (bank $bank, die $die)", ({ bank, die }) => {
  const f = allAtOnceFixture();
  if (bank) {
    addAllAtOnceGripCard(f.state, 210, "bank");
    f.state = apply(f.state, "runner", (a) => a.type === "install_card" && a.source === "bank");
    addRezzedCorpRootForTest(f.state, 544, "r1", "run_tax");
    f.state.runner.credits = 0;
  }
  const before = f.state;
  before.runnerCyberPsychosis = { sourceDefinitionId: 1308, markers: 1 };
  const runId = before.stateVersion + (bank ? 3 : 1);
  const purpose = [RandomPurposeCode.CyberPsychosisRunDie, 1308, runId] as const;
  for (let n = 0; n < 80; n++) {
    before.seed = "prepaid-" + n;
    if (rollDeterministicDie(structuredClone(before), purpose) === die) break;
  }
  let after = activateAllAtOnce(before, "rd");
  if (bank) {
    expect(after.run).toBeUndefined();
    after = apply(after, "runner", (a) => a.source === "bank" && a.costs.every((c) => !c.credits));
    after = activateAllAtOnce(after, "rd");
  }
  if (die === 3) expect(after.run).toBeUndefined();
  else expect(after.run?.attackedServerId).toBe(die === 1 ? "hq" : "rd");
  const steps = after.eventLog.slice(before.eventLog.length);
  const replay = replayEvents(before, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(after, side);
    const events = view.publicEvents.slice(-steps.length);
    expect(getPlayerView(replay.state, side).publicEvents.slice(-events.length)).toEqual(events);
    const final = events.at(-1)!;
    const p = final.publicPayload;
    const target = die === 1 ? "hq" : "rd";
    expect(p.serverId).toBe(target);
    expect(p.serverLabel).toBe(after.corp.servers.find(s => s.id === target)!.label);
    expect(p.resolvedEffects?.find(e => e.kind === "start_run")).toMatchObject({
      runId, sourceDefinitionId: 701, serverId: target, ...(die === 3 ? { endedRun: true } : {}),
    });
    expect(p.resolvedEffects?.find(e => e.reason === "cyber_psychosis_run_die")).toMatchObject({
      runId, dieRoll: die, serverId: "rd", attackedServerId: target,
    });
    if (bank) {
      expect(events[0]!.publicPayload.prepaidRunPaymentPending).toBe(true);
      expect(events[0]!.publicPayload.resolvedEffects?.some(e => e.kind === "start_run")).not.toBe(true);
    }
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle",
        onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const cards = Object.fromEntries(publicCards.map(card => [
        card.cardDefinitionId, { title: card.localizations?.[locale]?.title ?? card.title },
      ]));
      const ctx = { cardPresentationsById: cards, translate: t };
      const title = formatChronicleEvent(final, side, ctx).title;
      const actual = t("server." + target);
      const declared = t("server.rd");
      expect(title).toContain(declared);
      expect(title.split(actual), title).toHaveLength(2);
      expect(title).toContain(cards[701]!.title);
      expect(title.split(cards[1308]!.title)).toHaveLength(2);
      const cues = deriveOpponentActionCues({
        viewerSide: side, playerView: view, events: [final], includeOwnActions: true,
        translate: t, contextByEventId: { [final.eventId]: ctx },
      });
      expect(cues[0]?.title).toBe(title);
      for (const mode of ["simple", "medium", "full"] as const) {
        for (const window of bank ? [events, [final]] : [events]) {
          const text = markupText(render(window, side, locale, mode));
          expect(text).toContain(t("group.run", { server: actual }));
          expect(text.split(actual), text).toHaveLength(2);
          expect(text).toContain(declared);
          expect(text.split(cards[1308]!.title), text).toHaveLength(2);
          expect(text).not.toMatch(/steht noch aus|pending|reste à effectuer/u);
        }
      }
    }
  }
});
