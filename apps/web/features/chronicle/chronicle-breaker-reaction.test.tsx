import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  respond,
  useWorm,
  wormEncounter,
} from "../../../../tests/maintenance-window/final-support/chronicle-worm.fixture";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { deriveOpponentActionCues } from "../../app/action-cues";

const messages = { de, en, fr };

it("keeps the responding card private before reveal, including a declined reaction after a paid action", () => {
  const { before } = wormEncounter();
  const paid = useWorm(before, "pump_breaker");
  const after = respond(paid, "decline");
  const second = respond(useWorm(after, "break_subroutine"), "decline");
  for (const side of ["runner", "corp", "observer"] as const) {
    const events =
      side === "observer"
        ? second.eventLog
            .slice(-4)
            .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(second, side).publicEvents.slice(-4);
    for (const event of events) {
      expect(publicChronicleCardDefinitionIds(event)).not.toContain(561);
      expect(JSON.stringify(formatChronicleEvent(event, side))).not.toMatch(
        /aardvark/iu,
      );
    }
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError(e) {
          throw e;
        },
      }) as unknown as ChronicleTranslate;
      const hidden = /aardvark|oryctérope|erdferkel/iu;
      for (const event of events) {
        const item = formatChronicleEvent(event, side, { translate });
        expect(JSON.stringify(item)).not.toMatch(hidden);
        if (event.publicPayload.actionType === "resolve_choice") {
          expect(item.title).toContain(
            {
              de: "auf eine Reaktion verzichtet",
              en: "declined to react",
              fr: "aucune réaction",
            }[locale],
          );
          if (side === "runner") {
            const cues = deriveOpponentActionCues({
              viewerSide: side,
              playerView: getPlayerView(second, side),
              events: [event],
              translate,
            });
            expect(JSON.stringify(cues)).not.toMatch(hidden);
          }
        }
      }
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(accessibleCreditText(html)).not.toMatch(hidden);
        expect(html).not.toMatch(hidden);
      }
    }
  }
});
