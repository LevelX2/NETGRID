import { markupText } from "../../test-utils/markup";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  serverStatusTooltip,
  serverCounterChipsForDisplays,
} from "../../app/action-board-ui";
import {
  finishRun,
  lockedEmptyFort,
  start,
} from "../../../../tests/chrysalid-matrix/a-fist-in-the-jar/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const words = {
  de: [/Glasmarker auf Remote 1/, /Fort-Sperre endet/, "Glas"],
  en: [/Jar counter on Remote 1/, /ends the fort restriction/, "Jar"],
  fr: [/pion Bocal sur.*1/, /met fin à la restriction/, "Bocal"],
} as const;

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "renders actual placement and successful release in $locale for $side",
  ({ locale, side }) => {
    const f = lockedEmptyFort();
    const during = getPlayerView(f.state, side);
    const marker = during.servers.find((s) => s.id === "r1")!.counterDisplays;
    const chips = serverCounterChipsForDisplays(marker, locale);
    expect(chips.find(chip => chip.label === words[locale][2])?.amount).toBe(1);
    const status = during.servers.find((s) => s.id === "hq")!.statuses!.find(status => status.kind === "run_prohibited")!;
    expect(status.kind).toBe("run_prohibited");
    expect(serverStatusTooltip(status, locale)).toContain("A Fist in the Jar");
    const after = getPlayerView(finishRun(start(f.state)), side);
    expect(after.servers.find(s => s.id === "hq")?.statuses?.some(status => status.kind === "run_prohibited") ?? false).toBe(false);
    expect(serverCounterChipsForDisplays(after.servers.find(s => s.id === "r1")?.counterDisplays, locale).some(chip => chip.label === words[locale][2])).toBe(false);
    const events = after.publicEvents.filter((e) =>
      e.publicPayload.resolvedEffects?.some(
        (effect) =>
          effect.reason === "run_destination_lock_placed" ||
          effect.reason === "run_destination_lock_released",
      ),
    );
    expect(events).toHaveLength(2);
    for (const event of events)
      expect(
        event.publicPayload.resolvedEffects?.find(
          (effect) => effect.counterType === "jar",
        ),
      ).not.toHaveProperty("sourceCardInstanceId");
    for (const detailMode of ["simple", "full"] as const) {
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
            cardPresentationsById={{ 1011: { title: "A Fist in the Jar" } }}
            displayMode="text-card"
            detailMode={detailMode}
            cardLanguage="en"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(markupText(html)).toMatch(words[locale][0]);
      expect(markupText(html)).toMatch(words[locale][1]);
      expect(html).not.toContain(f.source);
    }
  },
);
