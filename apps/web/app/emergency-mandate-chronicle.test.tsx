import { markupText } from "../test-utils/markup";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  receiveTag,
  choice,
  accessTag,
} from "../../../tests/maintenance-window/emergency-mandate/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { putCorpRootInRemote } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders pending, prevented and separate actual damage in %s for both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const pending = receiveTag(fixture(2, true));
    const option = pending.pendingChoice!.options.find((o) =>
      o.id.endsWith("__prevent_amount_2"),
    )!;
    const prevented = choice(pending, option.id);
    const declinedFirst = choice(pending, "pass");
    const declined = choice(declinedFirst, "pass");
    const unprotectedBefore = fixture(2);
    const actual = receiveTag(unprotectedBefore);
    // The first two-damage packet is preventable; the next packet still lands.
    expect(prevented.runner.grip).toHaveLength(pending.runner.grip.length - 2);
    expect(declined.runner.grip).toHaveLength(pending.runner.grip.length - 4);
    expect(actual.runner.grip).toHaveLength(unprotectedBefore.runner.grip.length - 5);
    expect(prevented.pendingChoice).toBeUndefined();
    const accessed = fixture(1, true);
    putCorpRootInRemote(accessed, 63);
    const accessPending = accessTag(accessed);
    const replacementBefore = fixture();
    replacementBefore.eventModificationHarness = {
      damageReplacement: { side: "runner", tagAmount: 1 },
    };
    const replacementPending = receiveTag(replacementBefore);
    const replaced = choice(
      replacementPending,
      replacementPending.pendingChoice!.options.find((o) => o.id !== "pass")!
        .id,
    );
    for (const [kind, state] of [
      ["pending", pending],
      ["pending", accessPending],
      ["pending", replacementPending],
      ["replaced", replaced],
      ["prevented", prevented],
      ["declined", declined],
      ["actual", actual],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-1);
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
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const display = markupText(html);
        expect(display).toContain(presentations[724]!.title);
        expect(display).toContain("Runner");
        if (kind === "pending") expect(display).toMatch(/offen|is open|ouverte/);
        if (kind === "prevented") {
          expect(display).toMatch(
            /gesamten Schaden|prevents all damage|prévient tous/,
          );
          expect(display).toContain(
            `2 ${messages[locale].Chronicle.damageType.net}`,
          );
        }
        if (kind === "replaced")
          expect(display).toMatch(/wurde ersetzt|was replaced|ont été remplacés/);
        if (kind === "actual" || kind === "declined")
          expect(display).toContain(
            `2 ${messages[locale].Chronicle.damageType.net}`,
          );
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|undefined|MISSING_MESSAGE/,
        );
        for (const id of state.runner.grip)
          expect(JSON.stringify(events)).not.toContain('"' + id + '"');
      }
    }
  },
);
