import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  choose,
  impending,
} from "../../../../tests/chrysalid-matrix/plausible-deniability/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1014: {
    title: "Department of Plausible Deniability",
    type: "asset",
    localizations: {
      de: { title: "Abteilung für glaubhafte Dementis", rulesText: "" },
    },
  },
  564: { title: "Chester Mix", type: "upgrade" },
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows paid rez, exact sacrificed Sysop and prevented point in $locale to $side",
  ({ locale, side }) => {
    const f = impending(2);
    const rez = choose(f.after, "rez:" + f.source);
    const state = choose(rez, "prevent:" + f.source + ":" + f.sysop);
    expect(f.after.corp.credits - rez.corp.credits).toBe(1);
    expect(rez.cardInstances[f.source]?.rezzed).toBe(true);
    expect(rez.corp.credits - state.corp.credits).toBe(1);
    expect(state.corp.archives).toContain(f.sysop);
    expect(
      state.corp.servers.every((server) => !server.root.includes(f.sysop)),
    ).toBe(true);
    const events = getPlayerView(state, side).publicEvents;
    expect(
      events.find(
        (e) => e.publicPayload.badPublicityResponseRezCredits !== undefined,
      )?.publicPayload,
    ).toMatchObject({
      badPublicityResponseRezDefinitionId: 1014,
      badPublicityResponseRezCredits: 1,
    });
    expect(
      events.find(
        (e) => e.publicPayload.badPublicityPreventedByResponse !== undefined,
      )?.publicPayload,
    ).toMatchObject({
      badPublicityPreventionDefinitionId: 1014,
      badPublicityPreventionSysopDefinitionId: 564,
      badPublicityPreventionCredits: 1,
      badPublicityPreventedByResponse: 1,
    });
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
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const text = normalize(accessibleCreditText(html));
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.event",
    });
    const source =
      locale === "de"
        ? "Abteilung für glaubhafte Dementis"
        : "Department of Plausible Deniability";
    expect(text).toContain(
      normalize(t("badPublicityResponseRez", { source, credits: 1 })).replace(
        /\.$/u,
        "",
      ),
    );
    expect(text).toContain(
      normalize(
        t("badPublicityResponsePrevent", {
          source,
          sysop: "Chester Mix",
          credits: 1,
          amount: 1,
        }),
      ).replace(/\.$/u, ""),
    );
  },
);
