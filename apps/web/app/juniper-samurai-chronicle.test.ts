import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { toPublicEventForSide } from "../../../packages/engine/src/game/view/public-event-view";
import {
  juniperSetup,
  enterJuniper,
  apply,
} from "../../../packages/engine/src/test-fixtures/juniper-samurai-fixture";
import { breakCurrentSubroutine } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each(["de", "en", "fr"] as const)(
  "renders actual snapshot, individual breaks, pass and run end in %s from both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: { de, en, fr }[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const context = { translate, cardPresentationsById: titles };
    const auto = enterJuniper(juniperSetup(6));
    let autoState = apply(
      auto.before,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    autoState.run!.secretSpendGuessRunAutoPassIceId = auto.ice;
    autoState = apply(
      autoState,
      "corp",
      (a) => a.type === "rez_ice" && a.source === auto.ice,
    );
    for (const viewer of ["runner", "corp"] as const) {
      const event = toPublicEventForSide(autoState.eventLog.at(-1)!, viewer);
      expect(formatChronicleEvent(event, viewer, context).title).toContain(
        translate("details.encounterAutoPassed", { source: titles[1026]!.title }),
      );
    }
    for (const count of [0, 1, 5, 6])
      for (const temporary of [false, true]) {
        const f = enterJuniper(juniperSetup(count, { temporary }));
        expect(f.state.run?.encounterInstalledCardSnapshot).toMatchObject({
          sourceCardInstanceId: f.ice,
          installedCount: count,
          value: Math.floor(count / 2),
        });
        for (const viewer of ["runner", "corp"] as const) {
          const event = toPublicEventForSide(f.state.eventLog.at(-1)!, viewer);
          expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          const snapshot = translate("details.encounterInstalledCardSnapshot", {
            source: titles[1026]!.title,
            count,
            value: Math.floor(count / 2),
          });
          const rez = translate("event.cardRezzed", {
            subject: translate(viewer === "corp" ? "actor.you" : "actor.corp"),
            card: titles[1026]!.title,
          });
          expect(formatChronicleEvent(event, viewer, context).title).toBe(
            temporary ? snapshot : `${rez} ${snapshot}`,
          );
          let s = f.state;
          const x = Math.floor(count / 2);
          for (let i = 0; i < x; i++) {
            s = breakCurrentSubroutine(s, 266, i);
            const broken = toPublicEventForSide(s.eventLog.at(-1)!, viewer);
            expect(broken.publicPayload.subroutineIndex).toBe(i);
            expect(s.run?.brokenSubroutineIndexes).toContain(i);
            expect(withChroniclePresentationForTest(broken, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
            const shown = formatChronicleEvent(broken, viewer, context).title;
            expect(shown).toContain(titles[1026]!.title);
            expect(shown).toContain(titles[266]!.title);
            expect(shown).toContain(String(i + 1));
          }
          s = apply(s, "runner", (a) => a.type === "continue_run");
          expect(s.run?.phase).toBe("movement");
          expect(s.run?.encounterInstalledCardSnapshot).toBeUndefined();
          const passed = toPublicEventForSide(s.eventLog.at(-1)!, viewer);
          expect(withChroniclePresentationForTest(passed, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          expect(formatChronicleEvent(passed, viewer, context).title).toContain(
            titles[1026]!.title,
          );
          if (x > 0) {
            const endedState = apply(
              f.state,
              "runner",
              (a) => a.type === "continue_run",
            );
            expect(endedState.run).toBeUndefined();
            const ended = toPublicEventForSide(
              endedState.eventLog.at(-1)!,
              viewer,
            );
            const shown = [
              formatChronicleEvent(ended, viewer, context).title,
              ...withChroniclePresentationForTest(ended, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, titles, translate).map((i) => i.title),
            ].join(" ");
            expect(shown).toContain(titles[1026]!.title);
            expect(shown).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
            );
          }
        }
      }
  },
);
