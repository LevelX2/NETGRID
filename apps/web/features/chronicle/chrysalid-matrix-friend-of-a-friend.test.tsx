import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { returned } from "../../../../tests/chrysalid-matrix/friend-of-a-friend/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
const messages = { de, en, fr };
const presentations = {
  678: {
    title: "Alibi Contact",
    localizations: { de: { title: "Alibi-Kontakt", rulesText: "" } },
  },
  1073: {
    title: "Friend of a Friend of a Friend",
    type: "event",
    localizations: {
      de: { title: "Ein Freund eines Freundes eines Freundes", rulesText: "" },
    },
  },
};
const f = returned();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the exact same public Connection returning to the grip to $side in $locale",
  ({ locale, side }) => {
    expect(
      f.opened.pendingChoice?.options.some((o) => o.value === f.target),
    ).toBe(true);
    expect(f.after.runner.grip).toContain(f.target);
    expect(f.after.runner.rig.resources).not.toContain(f.target);
    expect(f.after.runner.rig.resources).toContain(f.old);
    const events = getPlayerView(f.after, side).publicEvents;
    const event = events.find(
      (e) =>
        typeof e.publicPayload.runnerTemporaryConnectionReturnsJson ===
        "string",
    )!;
    const receipts = JSON.parse(
      String(event.publicPayload.runnerTemporaryConnectionReturnsJson),
    ) as Array<{ sourceDefinitionId: number; connectionDefinitionId: number }>;
    expect(
      receipts.map((r) => [r.sourceDefinitionId, r.connectionDefinitionId]),
    ).toEqual([[1073, 678]]);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage={locale === "de" ? "de" : "en"}
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    const text = markupText(html).replace(/\s+/gu, " ");
    expect(text).toContain(
      locale === "de"
        ? "Ein Freund eines Freundes eines Freundes"
        : "Friend of a Friend of a Friend",
    );
    expect(text).toContain(
      {
        de: "Alibi-Kontakt kehrt auf die Hand zurück",
        en: "Alibi Contact returns to the grip",
        fr: "Alibi Contact revient dans la poignée",
      }[locale],
    );
  },
);
