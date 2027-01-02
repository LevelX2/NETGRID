import { accessibleCreditText, markupText } from "../../test-utils/markup";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  attempt,
  choose,
  protectionPosition,
  recoveryOffers,
  recoveryPosition,
} from "../../../../tests/chrysalid-matrix/golden-master-security/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1008: {
    title: "Golden Master Security",
    type: "asset",
    localizations: { de: { title: "Golden-Master-Sicherung", rulesText: "" } },
  },
  321: {
    title: "Security Code WORM Chip",
    type: "event",
    localizations: { de: { title: "Sicherheitscode auf WORM", rulesText: "" } },
  },
  491: {
    title: "Wall of Static",
    type: "ice",
    localizations: { de: { title: "Statikwand", rulesText: "" } },
  },
};

const f = protectionPosition();
const attempted = attempt(f);
const rez = choose(attempted, `rez:${f.source}`);
const prevented = choose(rez, `prevent:${f.source}`);
const rejected = choose(attempted, "decline");
const poor = protectionPosition(2);
const rezAndTrashed = choose(attempt(poor), `rez:${poor.source}`);
const r = recoveryPosition(1);
const started = apply(r.state, recoveryOffers(r.state, r.source)[0]!);
const recovered = choose(started, started.pendingChoice!.options[0]!.id);

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "presents the real ICE attempt, rez, protection, declined trash and retrieval to $side in $locale",
  ({ locale, side }) => {
    const relevant = [
      getPlayerView(attempted, side).publicEvents.at(-1)!,
      getPlayerView(rez, side).publicEvents.at(-1)!,
      getPlayerView(prevented, side).publicEvents.at(-1)!,
      getPlayerView(rejected, side).publicEvents.at(-1)!,
      getPlayerView(rezAndTrashed, side).publicEvents.at(-1)!,
      getPlayerView(started, side).publicEvents.at(-1)!,
      getPlayerView(recovered, side).publicEvents.at(-1)!,
    ];
    expect(relevant[0]?.publicPayload).toMatchObject({
      iceTrashAttemptResult: "offered",
      iceTrashAttemptOriginDefinitionId: 321,
      iceTrashAttemptServerId: "hq",
      iceTrashAttemptPosition: 1,
    });
    expect(
      relevant[0]?.publicPayload.iceTrashAttemptTargetDefinitionId,
    ).toBeUndefined();
    expect(
      relevant[0]?.publicPayload.iceTrashProtectorDefinitionId,
    ).toBeUndefined();
    expect(relevant[1]?.publicPayload).toMatchObject({
      iceTrashAttemptResult: "rezzed",
      iceTrashAttemptCredits: 0,
    });
    expect(relevant[2]?.publicPayload).toMatchObject({
      iceTrashAttemptResult: "prevented",
      iceTrashAttemptCredits: 3,
    });
    expect(
      relevant[2]?.publicPayload.iceTrashAttemptTargetDefinitionId,
    ).toBeUndefined();
    expect(relevant[3]?.publicPayload).toMatchObject({
      iceTrashAttemptResult: "trashed",
      iceTrashAttemptTargetDefinitionId: 491,
    });
    expect(relevant[4]?.publicPayload).toMatchObject({
      iceTrashAttemptResult: "rezzed_then_trashed",
      iceTrashAttemptTargetDefinitionId: 491,
    });
    const rows = relevant
      .map((e) =>
        renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[e]}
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
      );
    const html = rows.join("\n");
    expect(markupText(html)).toContain(locale === "fr" ? "QG ICE 1" : "HQ ICE 1");
    expect(markupText(html)).toContain(
      locale === "de" ? "Golden-Master-Sicherung" : "Golden Master Security",
    );
    expect(markupText(rows[2]!)).toContain(
      {
        de: "den Trash von",
        en: "and prevented the trash of",
        fr: "et empêché la destruction de",
      }[locale],
    );
    expect(accessibleCreditText(rows[2]!)).toMatch(/3 [Cc]r[eé]dits/);
    const translate = createTranslator({ locale, messages: messages[locale], namespace: "Chronicle" });
    // The clipped final receipt owns the actual public recovery result;
    // exact localized wording of the old single-sentence narration is not a contract.
    expect(relevant[6]?.publicPayload).toMatchObject({
      archivesRevealCount: 1,
      archivesRevealDefinitionIds: "491",
    });
    expect(markupText(rows[6]!)).toContain(translate("resultList.archivesRecoveryRevealed", {
      count: 1,
      cards: locale === "de" ? "Statikwand" : "Wall of Static",
    }));
  },
);

it.each(["de", "en", "fr"] as const)(
  "shows bound same-title copies and common ICE location in the %s action menu",
  (locale) => {
    const view = getPlayerView(attempted, "corp");
    const pending = view.pendingChoice!;
    const option = pending.options.find((o) => o.id === `rez:${f.source}`)!;
    const label = choiceOptionPresentationLabel(
      pending,
      option,
      locale,
      presentations,
    );
    expect(label).toContain(locale === "fr" ? "QG ICE 1" : "HQ ICE 1");
    expect(label).toContain("· 1");
    expect(label).toContain({ de: "rezzen", en: "Rez", fr: "Activer" }[locale]);
  },
);
