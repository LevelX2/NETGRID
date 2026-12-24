import { markupText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { electronicInterferenceFixture } from "../../../../tests/cards/electronic-interference/fixture";
import {
  apply,
  applyChoices,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders Electronic Interference without showing identities from HQ in %s",
  (locale) => {
    const f = electronicInterferenceFixture();
    const played = apply(
      f.before,
      "runner",
      (a) => a.type === "play_event" && a.source === f.source,
    );
    const runnerPicks = played.pendingChoice!.options.slice(0, 2);
    const chosen = applyChoices(
      played,
      "runner",
      runnerPicks.map(opt => opt.id),
    );
    const declined = applyChoices(played, "runner", []);
    const corpPicks = chosen.pendingChoice!.options.slice(0, 2);
    const resolved = applyChoices(
      chosen,
      "corp",
      corpPicks.map((opt) => opt.id),
    );
    for (const pick of runnerPicks) {
      expect(chosen.runner.heap).toContain(pick.value);
      expect(declined.runner.grip).toContain(pick.value);
    }
    for (const pick of corpPicks) {
      expect(chosen.corp.hq).toContain(pick.value);
      expect(resolved.corp.hq).not.toContain(pick.value);
      expect(resolved.corp.archives).toContain(pick.value);
    }
    const savedHash = hashState(resolved);
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    expect(
      choicePromptPresentationLabel(
        getPlayerView(played, "runner").pendingChoice!,
        locale,
        presentations,
      ),
    ).toMatch(/4/);
    expect(
      choicePromptPresentationLabel(
        getPlayerView(chosen, "corp").pendingChoice!,
        locale,
        presentations,
      ),
    ).toMatch(/2/);
    expect(getPlayerView(chosen, "runner").pendingChoice).toBeUndefined();
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
      onError: (err) => {
        throw err;
      },
    });
    const source = presentations[1200]!.title;
    for (const side of ["runner", "corp"] as const) {
      for (const [state, suffix] of [
        [
          chosen,
          t("matchedRunnerDiscardDone", { source, count: 2, matched: 2 }),
        ],
        [resolved, t("matchedCorpDiscardDone", { source, count: 2 })],
        [declined, t("matchedHandDiscardDeclined", { source })],
      ] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-1);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
            onError={(err) => {
              throw err;
            }}
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const visible = markupText(html);
        expect(visible).toContain(suffix);
        for (const pick of corpPicks) {
          expect(html).not.toContain(pick.value);
          const def = chosen.cardInstances[String(pick.value)]!.definitionId;
          expect(html).not.toContain(presentations[def]!.title);
          expect(html).not.toMatch(new RegExp(`/api/card-images/${def}(?:[?"'/]|$)`, "u"));
        }
      }
    }
    expect(hashState(resolved)).toBe(savedHash);
  },
);
