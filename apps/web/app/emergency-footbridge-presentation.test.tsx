import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board-ui";
import {
  encounter,
  resolve,
  approachNext,
  base,
  withCreditAmount,
  FOOTBRIDGE,
} from "../../../tests/maintenance-window/emergency-footbridge/fixture";
import { putCorpIceOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders positions and the native scheduled/actual bypass in %s from both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const setup = base();
    putCorpIceOnServer(setup.state, "hq", 89);
    const own = getPlayerView(setup.state, "corp");
    for (const view of [own, buildMatchPlayerOffer(own)]) {
      const actions = view.legalActions.filter(
        (a) =>
          a.type === "install_card" &&
          a.source === setup.source &&
          a.payload?.serverId === "hq",
      );
      expect(actions).toHaveLength(2);
      actions.forEach((action) => {
        const label = boardCardActionLabel(view, action, presentations, locale);
        expect(label).toContain(String(Number(action.payload?.iceInstallIndex) + 1));
        expect(label).toContain(locale === "fr" ? "QG" : "HQ");
      });
    }
    for (const [rezzed, amount] of [
      [true, 3],
      [false, 3],
      [true, 0],
      [false, 5],
    ] as const) {
      const f = encounter({ rezzed });
      if (amount !== 3) withCreditAmount(f.state, f.source, amount);
      expect(f.state.run?.encounteredIceId).toBe(f.source);
      expect(f.state.run?.nextApproachBypasses).toBeUndefined();
      const scheduled = resolve(f.state);
      expect(scheduled.corp.credits).toBe(f.state.corp.credits + amount);
      expect(scheduled.run?.nextApproachBypasses?.map((b) => [b.sourceCardInstanceId, b.targetIceId, b.serverId])).toEqual([[f.source, f.target, "hq"]]);
      expect(scheduled.run?.lastIcePassage?.iceId).toBe(f.source);
      const passed = approachNext(scheduled);
      expect(passed.run?.nextApproachBypasses).toBeUndefined();
      expect(passed.run?.lastIcePassage?.iceId).toBe(f.target);
      expect(passed.run?.lastIcePassage?.kind).toBe("bypassed");
      expect(passed.run?.lastIcePassage?.executedSubroutineCount).toBe(0);
      expect(passed.corp.credits).toBe(scheduled.corp.credits);
      for (const side of ["corp", "runner"] as const) {
        for (const detailMode of ["simple", "full"] as const) {
          const events = getPlayerView(passed, side).publicEvents.slice(
            f.state.eventLog.length,
          );
          const bypass = events.flatMap((e) => e.publicPayload.resolvedEffects ?? []).find((e) => e.kind === "bypass_ice")!;
          expect(bypass.sourceDefinitionId).toBe(FOOTBRIDGE);
          expect(bypass.serverId).toBe("hq");
          expect(bypass.icePosition).toBe(1);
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
                detailMode={detailMode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = markupText(html);
          expect(text).toContain(presentations[FOOTBRIDGE]!.title);
          expect(text).toMatch(new RegExp(`(erhält|gains|gagne) ${amount}`));
          expect(text).toMatch(/umgeht|bypasses|contourne/);
          expect(text).toContain("HQ");
          expect(text).toContain("1");
          if (rezzed) expect(text).toContain(presentations[89]!.title);
          else expect(text).not.toContain(presentations[89]!.title);
        }
      }
    }
    const f = encounter({ inner: false }),
      after = resolve(f.state);
    expect(after.corp.credits).toBe(f.state.corp.credits);
    expect(after.run?.nextApproachBypasses).toBeUndefined();
    expect(after.run?.lastIcePassage?.kind).not.toBe("bypassed");
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={getPlayerView(after, side).publicEvents.slice(
              f.state.eventLog.length,
            )}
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
      expect(html).toMatch(
        /kein unmittelbar inneres|no immediately inward|aucune glace immédiatement/,
      );
    }
  },
);
