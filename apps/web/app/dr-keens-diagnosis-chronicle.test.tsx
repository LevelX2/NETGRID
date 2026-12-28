import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  choose,
  offer,
  fixture,
} from "../../../tests/maintenance-window/dr-keens-diagnosis/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders continuous bonus gain/loss, source and recipient from native events in %s for both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const f = fixture({ strain: 1 });
    const broken = apply(
      f.state,
      offer(
        f.state,
        "runner",
        "break_subroutine",
        (a) => a.subroutineIndexes?.length === 2,
      ),
    );
    const ended = apply(broken, offer(broken, "runner", "continue_run"));
    const immediate = fixture({ ice: 691, temporary: true });
    const used = choose(immediate.state, "use");
    for (const [before, after] of [
      [f.before, ended],
      [immediate.before, used],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(after, side).publicEvents.filter(
          (e) => e.stateVersionAfter > before.stateVersion,
        );
        const effects = events
          .flatMap((e) =>
            withChroniclePresentationForTest(e, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate),
          )
          .filter((item) => item.cardDefinitionId === 713);
        expect(effects).toHaveLength(after === ended ? 2 : 1);
        expect(effects[0]!.title).toContain(
          translate("effect.icebreakerStrengthAdded", {
            source: presentations[713]!.title,
            card: presentations[711]!.title,
            amount: 2,
          }),
        );
        if (after === ended)
          expect(effects[1]!.title).toContain(
            translate("effect.icebreakerStrengthEnded", {
              source: presentations[713]!.title,
              card: presentations[711]!.title,
              amount: 2,
            }),
          );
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
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const rendered = markupText(html);
        for (const item of effects) expect(rendered).toContain(item.title);
        expect(rendered).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
      }
    }
    const beforeView = getPlayerView(f.before, "runner");
    expect(beforeView.servers.find((s) => s.id === "rd")!.ice[0]!.known).toBe(
      false,
    );
    expect(
      beforeView.servers.find((s) => s.id === "rd")!.ice[0]!.definitionId,
    ).toBeUndefined();
    expect(ended.runner.rig.programs).toEqual(
      expect.arrayContaining([f.sources[0], f.breaker]),
    );
    const sourceRef = publicInstallationOf(ended, f.sources[0]!);
    const breakerRef = publicInstallationOf(ended, f.breaker);
    expect(sourceRef).not.toBe(breakerRef);
    expect(publicInstallationOf(f.state, f.sources[0]!)).toBe(sourceRef);
    expect(publicInstallationOf(f.state, f.breaker)).toBe(breakerRef);
    for (const side of ["corp", "runner"] as const) {
      const changes = getPlayerView(ended, side)
        .publicEvents.filter(
          (event) => event.stateVersionAfter > f.before.stateVersion,
        )
        .flatMap((event) => event.publicPayload.resolvedEffects ?? [])
        .filter((effect) => effect.kind === "icebreaker_strength_change");
      expect(changes.map((effect) => effect.amount)).toEqual([2, -2]);
      for (const effect of changes) {
        expect(effect).toMatchObject({
          sourceDefinitionId: 713,
          sourceCardInstanceId: side === "runner" ? f.sources[0] : sourceRef,
          cardDefinitionId: 711,
          targetCardInstanceId: side === "runner" ? f.breaker : breakerRef,
          side: "runner",
        });
        expect(JSON.stringify(effect)).not.toContain(f.ice);
      }
    }
  },
);
