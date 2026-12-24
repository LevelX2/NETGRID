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
import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl";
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
    expect(paid.corp.credits).toBe(tags.state.corp.credits - 1);
    expect(paid.runner.tags).toBe(tags.state.runner.tags + 1);
    expect(declined.corp.credits).toBe(tags.state.corp.credits);
    expect(declined.runner.tags).toBe(tags.state.runner.tags);
    expect(damage.runner.grip).toEqual(net.state.runner.grip);
    expect(damage.runner.heap).toContain(net.second);
    expect(damage.runner.rig.resources).toContain(net.first);
    expect(damage.runner.rig.resources).toContain(net.unrelated);
    expect(damage.cardInstances[net.sidecar]?.tapped).toBe(true);
    const receipts = (state: typeof paid) =>
      getPlayerView(state, side).publicEvents.map((e) => e.publicPayload);
    expect(receipts(paid)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tagShieldDefinitionId: 1054,
          tagShieldCreditsPaid: 1,
          tagShieldPassed: 1,
          tagShieldAvoided: 1,
        }),
      ]),
    );
    expect(receipts(declined)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tagShieldDefinitionId: 1054,
          tagShieldCreditsPaid: 0,
          tagShieldPassed: 0,
          tagShieldAvoided: 2,
        }),
      ]),
    );
    expect(receipts(damage)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          damagePreventionCostSourceDefinitionId: 1054,
          damagePreventionCostTargetDefinitionId: 717,
          damagePreventionCostPrevented: 2,
          damagePreventionCostTargetPosition: 2,
        }),
      ]),
    );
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
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([.,;:])/gu, "$1");
    const visible = normalize(accessibleCreditText(html));
    expect(visible).toContain(
      locale === "de" ? "TENEBRUM™ Beiwagen" : "TENEBRUM™ Sidecar",
    );
    expect(visible).toContain(
      {
        de: "drohenden Tags",
        en: "pending tags",
        fr: "tags qu’elle laisse passer",
      }[locale],
    );
    expect(visible).toContain(
      {
        de: "durchgelassene Tags gezahlt",
        en: "tags through",
        fr: "pour laisser passer",
      }[locale],
    );
    expect(visible).toContain(
      {
        de: "Netzwerkschaden verhindert",
        en: "net damage prevented",
        fr: "dégâts réseau évités",
      }[locale],
    );
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
    });
    const source = locale === "de" ? "TENEBRUM™ Beiwagen" : "TENEBRUM™ Sidecar";
    for (const [paid, passed, avoided] of [
      [1, 1, 1],
      [0, 0, 2],
    ] as const)
      expect(visible).toContain(
        normalize(
          t("tagShieldResolved", { source, paid, passed, avoided }),
        ).replace(/\.$/u, ""),
      );
    expect(visible).toContain(
      normalize(
        t("connectionDamagePreventionPaid", {
          source,
          target:
            locale === "de" ? "Lena zahlt pünktlich" : "Lena Pays on Time",
          position: 2,
          prevented: 2,
        }),
      ).replace(/\.$/u, ""),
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
