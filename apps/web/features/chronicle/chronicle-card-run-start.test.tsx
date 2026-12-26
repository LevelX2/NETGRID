import { markupAttributes, markupText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, getLegalActions, hashState } from "@netgrid/engine";
import type { PublicGameEvent, Side } from "@netgrid/shared";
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
  detailMode: "simple" | "full",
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
          formatChronicleEffectItems(
            activation,
            side,
            undefined,
            translate,
          ).some(
            (item) =>
              item.id === `${activation.eventId}:effect:${start.effectId}`,
          ),
        ).toBe(false);
        for (const mode of ["simple", "full"] as const) {
          const initial = render([activation], side, locale, mode);
          expect(markupText(initial)).toContain("Panorama 2.0");
          const html = render(events, side, locale, mode);
          const groupLabel = chronicleRunGroupLabelFromEvent(activation, translate)!;
          const groupControl = translate("panel.collapseGroup", { group: groupLabel });
          expect(markupAttributes(initial, "button", "aria-label").filter(label => label === groupControl)).toHaveLength(1);
          expect(markupAttributes(html, "button", "aria-label").filter(label => label === groupControl)).toHaveLength(1);
          expect(markupText(html)).toContain("Panorama 2.0");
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
      for (const mode of ["simple", "full"] as const) {
        const html = render(events, side, locale, mode);
        const groups = markupAttributes(html, "button", "class")
          .map((classes) => classes.split(/\s+/u))
          .filter((classes) => classes.includes("chronicleGroup"));
        expect(groups).toHaveLength(1);
        expect(groups[0]).toContain("runner");
        expect(groups[0]).not.toContain("run");
        expect(html.match(/<article class="chronicleEntry /g)).toHaveLength(1);
        expect(html).toContain("Panorama 2.0");
      }
    }
  },
);
