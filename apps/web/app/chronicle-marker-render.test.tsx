import { expect, it } from "vitest";
import { chroniclePerspectives } from "../../../tests/project-lion/schlaghund-chronicle";
import {
  markerFixture,
  start,
  answer,
  steps,
} from "../../../tests/project-lion/marker-fixture";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { markupText } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

function renderedChronicleText(
  events: PublicGameEvent[],
  side: Side,
  locale: keyof typeof messages,
  detailMode: "simple" | "full",
  cards: Record<number, { title: string; type: string }>,
) {
  return markupText(
    renderToStaticMarkup(
      <IntlProvider
        locale={locale}
        messages={messages[locale]}
        timeZone="UTC"
        onError={(error) => {
          throw error;
        }}
      >
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={cards}
          displayMode="text-card"
          detailMode={detailMode}
          cardLanguage="en"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    ),
  );
}

const cards = {
  342: { title: "Lifesaver Nanosurgeons", type: "hardware" },
  340: { title: "Green Knight Surge Buffers", type: "hardware" },
  439: { title: "Cerberus", type: "ice" },
  467: { title: "Mastiff", type: "ice" },
  732: { title: "All-Night Pharmacy", type: "resource" },
};
it("sacrifices the protection, not the marker source", () => {
  const window = start(
    markerFixture({ kind: "mastiff", hardware: 342, count: 1 }),
  );
  const hit = answer(window, "use");
  for (const events of chroniclePerspectives(
    hit,
    window.eventLog.length,
    "runner",
  )) {
    const text = renderedChronicleText(events, "runner", "de", "full", cards);
    expect(text).toContain("Lifesaver Nanosurgeons wurde getrasht");
    expect(text).not.toContain("Mastiff wurde getrasht");
    expect(text).toContain("0 Schaden");
  }
});
