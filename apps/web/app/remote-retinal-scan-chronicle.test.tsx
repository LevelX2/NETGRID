import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  accessSource,
} from "../../../tests/chrysalid-matrix/remote-retinal-scan/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import { serverStatusTooltip } from "./action-board-ui";
const messages = { de, en, fr };
const presentations = { 1017: { title: "Remote Retinal Scan" } };
it.each(["de", "en", "fr"] as const)(
  "renders actual access prohibition and fort status in %s for both sides",
  (locale) => {
    const f = fixture("hq", "hq"),
      state = accessSource(f);
    expect(state.run?.accessedCardId).toBe(f.source);
    expect(state.turnServerRunRestrictions).toContainEqual(
      expect.objectContaining({ serverId: "hq", sourceCardInstanceId: f.source, turnSerial: state.turnSerial }),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(state, side),
        event = view.publicEvents.at(-1)!;
      const effect = event.publicPayload.resolvedEffects?.find(e => e.kind === "prohibit_server_run");
      expect(effect).toMatchObject({ serverId: "hq", reason: "until_turn_end", sourceDefinitionId: 1017 });
      expect(effect?.sourceCardInstanceId).toBeUndefined();
      for (const surface of [view, buildMatchPlayerOffer(view)]) {
        const status = surface.servers
          .find((s) => s.id === "hq")!
          .statuses!.find((s) => s.kind === "run_prohibited")!;
        expect(status.reason).toBe("access_prohibition_until_turn_end");
        expect(surface.servers.filter(s => s.id !== "hq").some(s => s.statuses?.some(status => status.kind === "run_prohibited"))).toBe(false);
        const tooltip = serverStatusTooltip(status, locale);
        expect(tooltip).toContain("Remote Retinal Scan");
        expect(tooltip).toMatch(/Zugende|end of this turn|fin du tour/);
        expect(tooltip).not.toContain(f.source);
      }
      const items = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate);
      expect(
        items.some(
          (item) =>
            item.title.includes("Remote Retinal Scan") &&
            /HQ|QG/.test(item.title) &&
            /Zugende|end of this turn|fin du tour/.test(item.title),
        ),
      ).toBe(true);
      for (const detailMode of ["simple", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain("Remote Retinal Scan");
        expect(html).toMatch(/Zugende|end of this turn|fin du tour/);
        expect(html).toMatch(/laufende Run|current run|piratage en cours/);
        expect(html).not.toContain(f.source);
      }
    }
  },
);
