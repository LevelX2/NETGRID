import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  choose,
  netPacket,
  prevent,
  tagPacket,
} from "../../../../tests/chrysalid-matrix/tenebrum-sidecar/fixture";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1054: {
    title: "TENEBRUM™ Sidecar",
    type: "hardware",
    localizations: { de: { title: "TENEBRUM™ Beiwagen", rulesText: "" } },
  },
  382: {
    title: "Nomad Allies",
    type: "resource",
    localizations: { de: { title: "Nomadenverbündete", rulesText: "" } },
  },
  717: {
    title: "Lena Pays on Time",
    type: "resource",
    localizations: { de: { title: "Lena zahlt pünktlich", rulesText: "" } },
  },
  499: { title: "Datapool by Zetatech", type: "operation" },
  9: { title: "Baskerville", type: "ice" },
};

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the tagged offer, actually paid counter and Connection payment to $side in $locale",
  ({ locale, side }) => {
    const tags = tagPacket(2);
    const paid = choose(tags.state, "buy_through_1");
    const declined = choose(tags.state, "buy_through_0");
    const net = netPacket();
    const damage = prevent(net.state, net.second!, 2);
    const all = [paid, declined, damage].flatMap(
      (state) => getPlayerView(state, side).publicEvents,
    );
    expect(all.some((e) => e.publicPayload.tagShieldCreditsPaid === 1)).toBe(
      true,
    );
    expect(all.some((e) => e.publicPayload.tagShieldCreditsPaid === 0)).toBe(
      true,
    );
    expect(
      all.some(
        (e) => e.publicPayload.damagePreventionCostTargetDefinitionId === 717,
      ),
    ).toBe(true);
    const html = [paid, declined, damage]
      .map((state) =>
        renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={getPlayerView(state, side).publicEvents}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              cardLanguage={locale === "de" ? "de" : "en"}
              displayMode="text-card"
              detailMode="simple"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        ),
      )
      .join(" ");
    expect(html).toContain(
      locale === "de" ? "TENEBRUM™ Beiwagen" : "TENEBRUM™ Sidecar",
    );
    expect(html).toContain(
      {
        de: "drohenden Tags",
        en: "pending tags",
        fr: "tags qu’elle laisse passer",
      }[locale],
    );
    expect(html).toContain(
      {
        de: "durchgelassene Tags gezahlt",
        en: "tags through",
        fr: "pour laisser passer",
      }[locale],
    );
    expect(html).toContain(
      {
        de: "Netzwerkschaden verhindert",
        en: "net damage prevented",
        fr: "dégâts réseau évités",
      }[locale],
    );
    expect(html).not.toContain(net.second);
  },
);

it("uses localized zero/payment labels and disambiguates the cost card and source", () => {
  const tag = getPlayerView(tagPacket(2).state, "corp");
  const choice = tag.pendingChoice!;
  expect(choicePromptPresentationLabel(choice, "de", presentations)).toContain(
    "TENEBRUM™ Beiwagen",
  );
  expect(
    choiceOptionPresentationLabel(
      choice,
      choice.options[0]!,
      "en",
      presentations,
      tag,
    ),
  ).toBe("Avoid all tags (0 credits)");
  const fixture = netPacket();
  const net = getPlayerView(fixture.state, "runner");
  const o = net.pendingChoice!.options.find(
    (o) => o.metadata?.targetCardInstanceId === fixture.second && o.value === 2,
  )!;
  expect(
    choiceOptionPresentationLabel(
      net.pendingChoice!,
      o,
      "de",
      presentations,
      net,
    ),
  ).toBe(
    "TENEBRUM™ Beiwagen tappen und Lena zahlt pünktlich (Ressource 2) trashen: 2 Netzwerkschaden verhindern",
  );
});
