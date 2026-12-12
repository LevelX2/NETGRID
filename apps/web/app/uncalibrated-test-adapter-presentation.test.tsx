import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import {
  fixture,
  use,
} from "../../../tests/maintenance-window/uncalibrated-test-adapter/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

afterEach(() => vi.restoreAllMocks());
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["current_encounter", "current_run"] as const).map((duration) => ({
      locale,
      duration,
    })),
  ),
)(
  "presents native and numbered modes and actual outcomes in $locale for $duration",
  ({ locale, duration }) => {
    const original = registry.cardImplementationForDefinitionId;
    if (duration === "current_run")
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const impl = original(id);
        return id !== 1237 || !impl
          ? impl
          : {
              ...impl,
              runnerRunStrengthBoost: {
                ...impl.runnerRunStrengthBoost!,
                duration,
                amount: 2,
                dieAlternative: { sides: 6, successAtLeast: 2, amount: 5 },
              },
            };
      });
    const messages = { de, en, fr }[locale];
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const source = presentations[1237]!.title,
      target = presentations[251]!.title;
    const f = fixture();
    for (const numbered of [false, true]) {
      const native = getPlayerView(f.state, "runner"),
        view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter(
        (a) => a.payload?.runnerAbility === "boost_icebreaker_for_run",
      );
      expect(actions).toHaveLength(2);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(new Set(labels).size).toBe(2);
      for (const [i, a] of actions.entries()) {
        expect(a.costs).toEqual([]);
        expect(labels[i]).toContain(target);
        expect(labels[i]).not.toContain(source);
        expect(labels[i]).toContain(
          String(
            a.payload?.strengthBoostMode === "safe"
              ? a.payload.strengthBoostAmount
              : a.payload?.strengthBoostDieAmount,
          ),
        );
        if (a.payload?.strengthBoostMode === "die")
          expect(labels[i]).toContain(
            String(a.payload.strengthBoostDieThreshold) + "–6",
          );
        expect(runAwareActionButtonLabel(view, a, presentations, locale)).toBe(
          labels[i],
        );
        if (numbered) expect(a).not.toHaveProperty("runnerStrengthBoostQuote");
      }
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CardActionsPopover
            actions={actions}
            anchorRef={{ current: null }}
            disabled={false}
            onAction={() => {}}
            actionLabelForAction={(a) =>
              boardCardActionLabel(view, a, presentations, locale)
            }
          />
        </IntlProvider>,
      );
      expect(html).toContain(target);
      expect(html).toMatch(/W6|D6/);
    }
    const seen = new Set<number>();
    const outcomes = [
      use(f.state, (a) => a.payload?.strengthBoostMode === "safe"),
    ];
    for (let n = 0; n < 80 && seen.size < 6; n++) {
      const current = fixture({ seed: "adapter-roll-" + n });
      const after = use(
        current.state,
        (a) => a.payload?.strengthBoostMode === "die",
      );
      const roll = after.eventLog.at(-1)!.publicPayload
        .strengthBoostDieRoll as number;
      if (!seen.has(roll)) {
        seen.add(roll);
        outcomes.push(after);
      }
    }
    expect(seen.size).toBe(6);
    for (const state of outcomes)
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        expect(item.title).toContain(source);
        expect(item.title).toContain(target);
        expect(item.title).toContain(
          String(event.publicPayload.strengthBonusApplied),
        );
        if (event.publicPayload.strengthBoostMode === "die")
          expect(item.title).toContain(
            String(event.publicPayload.strengthBoostDieRoll),
          );
        for (const detailMode of ["simple", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(html).toContain(source);
          expect(html).toContain(target);
          expect(html).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|undefined|missing/,
          );
        }
        const hidden =
          side === "runner"
            ? [...state.corp.hq, ...state.corp.rd]
            : state.runner.grip;
        for (const id of hidden)
          expect(JSON.stringify(event)).not.toContain('"' + id + '"');
      }
    if (duration === "current_encounter") {
      let state = use(f.state, (a) => a.payload?.strengthBoostMode === "safe");
      state = use(state, (a) => a.type === "continue_run"); // Unbroken ETR ends the run.
      expect(state.run).toBeUndefined();
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(event.publicPayload.resolvedEffects).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              kind: "icebreaker_strength_change",
              sourceDefinitionId: 1237,
              cardDefinitionId: 251,
              amount: -1,
            }),
          ]),
        );
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={[event]}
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
        expect(html).toContain(source);
        expect(html).toContain(target);
      }
    }
  },
);
