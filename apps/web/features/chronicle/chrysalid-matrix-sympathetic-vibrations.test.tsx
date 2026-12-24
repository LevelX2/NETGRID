import { localizedActionButtonLabel } from "../../app/action-board/localized-label";
import { installedIceActionTargetDetail } from "../../app/action-board/targets";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  choose,
  offer,
  offers,
  vibrations,
} from "../../../../tests/chrysalid-matrix/sympathetic-vibrations/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1070: {
    title: "Sympathetic Vibrations",
    type: "event",
    localizations: { de: { title: "Resonanzschwingungen", rulesText: "" } },
  },
  1025: {
    title: "Acid Wall",
    type: "ice",
    localizations: { de: { title: "Säurewand", rulesText: "" } },
  },
};

const f = vibrations();
const played = apply(
  f.state,
  offers(f.state, f.source).find((a) => a.payload?.targetCardId === f.rd)!,
);
const opened = apply(
  played,
  offer(played, "runner", (a) => a.type === "end_turn"),
);
const rezzed = choose(opened, "rez:fixed");
const end = choose(rezzed, "decline");

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows both actual public targets, cost and independent decisions to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(end, side).publicEvents;
    expect(played.runner.credits).toBe(f.state.runner.credits - 7);
    expect(played.cardInstances[f.rd]?.rezzed).toBe(false);
    expect(played.cardInstances[f.archives]?.rezzed).toBe(false);
    expect(played.cardInstances[f.other]?.rezzed).toBe(true);
    expect(
      opened.pendingChoice?.options[0]?.metadata?.targetCardInstanceId,
    ).toBe(f.rd);
    expect(
      rezzed.pendingChoice?.options[0]?.metadata?.targetCardInstanceId,
    ).toBe(f.archives);
    expect(end.cardInstances[f.rd]?.rezzed).toBe(true);
    expect(end.cardInstances[f.archives]?.rezzed).toBe(false);
    expect(end.corp.credits).toBe(opened.corp.credits);
    const receipts = events.map((e) => e.publicPayload);
    expect(receipts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          namedIceDerezSourceDefinitionId: 1070,
          namedIceDerezAdditionalCredits: 6,
          namedIceDerezCreditsPaidTotal: 7,
        }),
        expect.objectContaining({
          namedIceRezResolvedSourceDefinitionId: 1070,
          namedIceRezResolvedTargetDefinitionId: 1025,
          namedIceRezResolvedServerId: "rd",
          namedIceRezResolvedPosition: 0,
          namedIceRezResolved: true,
          namedIceRezCreditsPaid: 0,
        }),
        expect.objectContaining({
          namedIceRezResolvedSourceDefinitionId: 1070,
          namedIceRezResolvedTargetDefinitionId: 1025,
          namedIceRezResolvedServerId: "rd",
          namedIceRezResolvedPosition: 1,
          namedIceRezResolved: false,
        }),
      ]),
    );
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
      text
        .replace(/\s+/gu, " ")
        .replace(/\s+([.,;:])/gu, "$1")
        .toLocaleLowerCase(locale);
    const visible = normalize(accessibleCreditText(html));
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    const source =
      locale === "de" ? "Resonanzschwingungen" : "Sympathetic Vibrations";
    const card = locale === "de" ? "Säurewand" : "Acid Wall";
    const slot = (position: number) =>
      t("details.namedIcePosition", { card, server: t("server.rd"), position });
    const slots = [slot(1), slot(2)] as const;
    expect(visible).toContain(normalize(source));
    expect(visible).toContain(
      normalize(
        t("details.namedIceDerez", {
          subject: "",
          source,
          targets: slots.join("; "),
          total: 7,
          amount: 6,
        }),
      )
        .replace(/^:\s*/u, "")
        .replace(/\.$/u, ""),
    );
    expect(visible).toContain(
      normalize(
        t("details.namedIceRezTaken", {
          subject: "",
          target: slots[0],
          source,
        }),
      )
        .replace(/^:\s*/u, "")
        .replace(/\.$/u, ""),
    );
    expect(visible).toContain(
      normalize(
        t("details.namedIceRezDeclined", {
          subject: "",
          target: slots[1],
          source,
        }),
      )
        .replace(/^:\s*/u, "")
        .replace(/\.$/u, ""),
    );
    for (const target of slots)
      expect(visible).toContain(
        normalize(t("details.namedIceRezOpened", { source, target })).replace(
          /\.$/u,
          "",
        ),
      );
    expect(html).not.toContain(f.concealed);
  },
);

it("distinguishes the publicly known same-title slots and renders both localized choices", () => {
  const view = getPlayerView(f.state, "runner");
  const offered = view.legalActions.filter(
    (a) => a.source === f.source && a.payload?.targetCardDefinitionId === 1025,
  );
  expect(offered).toHaveLength(2);
  const label = localizedActionButtonLabel(offered[0]!, "de", presentations);
  expect(label).toBe("2 gleichnamige ICE derezzen");
  const slots = offered.map((a) =>
    installedIceActionTargetDetail(view, a, presentations, "de", label),
  );
  expect(slots[0]).toContain("ICE 1");
  expect(slots[1]).toContain("ICE 2");
  const corp = getPlayerView(opened, "corp");
  const choice = corp.pendingChoice!;
  expect(choicePromptPresentationLabel(choice, "de", presentations)).toContain(
    "Säurewand kostenlos rezzen",
  );
  expect(
    choiceOptionPresentationLabel(
      choice,
      choice.options[0]!,
      "de",
      presentations,
      corp,
    ),
  ).toContain("kostenlos rezzen");
  expect(
    choiceOptionPresentationLabel(
      choice,
      choice.options[1]!,
      "fr",
      presentations,
      corp,
    ),
  ).toBe("Laisser dérézzée");
});
