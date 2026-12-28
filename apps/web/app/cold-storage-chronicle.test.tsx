import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText, markupText } from "../test-utils/markup";
import { afterEach, expect, it, vi } from "vitest";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import { chronicleEventProjectionPlan, shouldSuppressChronicleEventItem, formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import { optionPresentation } from "../lib/presented-player-view";
import {
  recoveryFixture,
  matches,
} from "../../../tests/maintenance-window/cold-storage/fixture";
import { bindRecoveryPriceForTest } from "../../../tests/maintenance-window/cold-storage/price-fixture";
import {
  apply,
  offer,
} from "../../../tests/maintenance-window/repair-reactive-group/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { cardSpec as storage } from "../../../packages/cards/src/specs/maintenance-window/mw_c20_cold-storage.card-spec";

const messages = { de, en, fr };
afterEach(() => {
  vi.restoreAllMocks();
  matches.clear();
});
it.each(["de", "en", "fr"] as const)(
  "renders native recovery, decline, repair and recycling in %s",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const source = presentations[675]!.title,
      target = presentations[674]!.title;
    const f = recoveryFixture(6, 6),
      choice = f.state.pendingChoice!,
      action = offer(f.state, "corp", (a) => a.type === "resolve_choice");
    const used = apply(f.state, action, {
      choiceId: choice.choiceId,
      selectedOptionIds: ["recover"],
    });
    const passed = apply(f.state, action, {
      choiceId: choice.choiceId,
      selectedOptionIds: ["pass"],
    });
    const price = storage.engine.accessHooks[0]!.cost.credits;
    expect(passed.corp.credits).toBe(f.state.corp.credits);
    expect(used.corp.credits).toBe(f.state.corp.credits - price);
    expect(f.state.corp.archives).toContain(f.target);
    expect(passed.corp.archives).toContain(f.target);
    expect(passed.corp.hq).not.toContain(f.target);
    expect(used.corp.hq).toContain(f.target);
    expect(used.cardInstances[f.source]?.maintenance).toBe(true);
    let main = apply(
      used,
      offer(used, "runner", (a) => a.type === "end_turn"),
    );
    main = apply(
      main,
      offer(main, "corp", (a) => a.type === "mandatory_draw"),
    );
    const repaired = apply(
      main,
      offer(
        main,
        "corp",
        (a) => a.type === "repair_card" && a.source === f.source,
      ),
    );
    expect(repaired.cardInstances[f.source]?.maintenance).not.toBe(true);
    const recycling = apply(
      repaired,
      offer(
        repaired,
        "corp",
        (a) => a.type === "activated_card_ability" && a.source === f.source,
      ),
    );
    const selected = recycling.pendingChoice!.options[0]!;
    const recycledTarget =
      presentations[selected.metadata!.targetDefinitionId!]!.title;
    const recycled = apply(
      recycling,
      offer(recycling, "corp", (a) => a.type === "resolve_choice"),
      {
        choiceId: recycling.pendingChoice!.choiceId,
        selectedOptionIds: [selected.id],
      },
    );
    expect(recycled.corp.clicks).toBe(repaired.corp.clicks - 1);
    expect(recycled.corp.rd).toHaveLength(recycling.corp.rd.length + 1);
    expect(recycled.cardInstances[recycled.corp.rd.at(-1)!]?.definitionId).toBe(selected.metadata!.targetDefinitionId);
    for (const [kind, state] of [
      ["started", f.state],
      ["used", used],
      ["passed", passed],
      ["repair", repaired],
      ["recycling", recycling],
      ["recycled", recycled],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(publicChronicleCardDefinitionIds(event)).toContain(675);
        const formatted = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        expect(formatted.title).toContain(source);
        if (["started", "used", "passed"].includes(kind))
          expect(formatted.title).toContain(target);
        if (kind === "started" || kind === "used")
          expect(formatted.title).toContain(String(price));
        if (kind === "recycled")
          expect(formatted.title).toContain(recycledTarget);
        const chronicleEvents = getPlayerView(state, side).publicEvents.slice(
          ["used", "passed", "recycled"].includes(kind) ? -2 : -1,
        );
        const plan = chronicleEventProjectionPlan(chronicleEvents, translate);
        expect(chronicleEvents.filter(e => !withChroniclePresentationForTest(e, presentation => shouldSuppressChronicleEventItem(presentation.event, plan.suppressedEventIds, presentation.item.hasProjectedOutcome)))).toHaveLength(1);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={chronicleEvents}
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
        expect(markupText(html), `${kind}/${side}`).toContain(source);
        if (kind === "used" || kind === "passed")
          expect(accessibleCreditText(html)).toMatch(/3 [Cc]r[eé]dits/);
        if (kind === "used")
          expect(accessibleCreditText(html)).toMatch(new RegExp(`\\b${price} [Cc]r[eé]dits?`));
        if (["started", "used", "passed"].includes(kind))
          expect(markupText(html), `${kind}/${side}`).toContain(target);
        if (kind === "recycled")
          expect(markupText(html), `${kind}/${side}`).toContain(recycledTarget);
        expect(markupText(html)).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        expect(JSON.stringify(event.publicPayload)).not.toContain(
          "corpAccessRecoveryQuote",
        );
      }
    }
    for (const price of [0, 1, 3]) {
      vi.restoreAllMocks();
      bindRecoveryPriceForTest(price);
      const p = recoveryFixture(6, 6);
      for (const numbered of [false, true]) {
        const view = getPlayerView(p.state, "corp"),
          actual = numbered ? buildMatchPlayerOffer(view) : view;
        const c = actual.pendingChoice!;
        expect(
          choicePromptPresentationLabel(c, locale, presentations),
        ).toContain(String(price));
        expect(
          choiceOptionPresentationLabel(
            c,
            c.options.find((o) => optionPresentation(o) === "recover")!,
            locale,
            presentations,
          ),
        ).toContain(String(price));
        expect(
          choiceOptionPresentationLabel(
            c,
            c.options.find((o) => optionPresentation(o) === "pass")!,
            locale,
            presentations,
          ),
        ).not.toContain(String(price));
      }
      const paid = apply(
        p.state,
        offer(p.state, "corp", (a) => a.type === "resolve_choice"),
        {
          choiceId: p.state.pendingChoice!.choiceId,
          selectedOptionIds: ["recover"],
        },
      );
      const text = formatChronicleEvent(
        getPlayerView(paid, "runner").publicEvents.at(-1)!,
        "runner",
        { translate, cardPresentationsById: presentations },
      ).title;
      expect(text).toContain(String(price));
      expect(text).toContain(source);
      expect(text).toContain(target);
    }
  },
);
