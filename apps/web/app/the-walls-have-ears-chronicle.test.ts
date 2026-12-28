import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { createTranslator } from "use-intl/core";
import { cardSpec as walls } from "../../../packages/cards/src/specs/maintenance-window/mw_r38_the-walls-have-ears.card-spec";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { toPublicEventForSide } from "../../../packages/engine/src/game/view/public-event-view";
import {
  fixture,
  start,
  reachWindow,
  look,
  choose,
  apply,
  offer,
} from "../../../tests/maintenance-window/the-walls-have-ears/fixture";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each(["de", "en", "fr"] as const)(
  "filters intermediate steps and formats all access replacement stages in %s for both sides",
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
    const opened = reachWindow(start(fixture()));
    const gain = walls.engine.abilities[0]!.effects.find(
      (effect) => effect.kind === "gain_credits",
    )!.amount;
    const accepted = look(opened);
    const completed = choose(accepted, "done");
    const expectedCount = opened.corp.hq.length;
    expect(
      accepted.pendingChoice?.options
        .filter((o) => o.selectable === false)
        .map((o) => o.value)
        .sort(),
    ).toEqual([...opened.corp.hq].sort());
    expect(completed.corp.hq).toEqual(opened.corp.hq);
    expect(completed.run).toBeUndefined();
    expect(accepted.runner.credits).toBe(opened.runner.credits + gain);
    expect(completed.runner.credits).toBe(accepted.runner.credits);
    const declined = apply(
      opened,
      offer(opened, "runner", (a) => a.type === "continue_run"),
    );
    let empty = fixture();
    for (const id of empty.corp.hq) {
      empty.corp.rd.push(id);
      empty.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    empty.corp.hq = [];
    empty = look(reachWindow(start(empty)));
    expect(empty.run).toBeUndefined();
    expect(empty.corp.hq).toHaveLength(0);
    for (const [state, key] of [
      [opened, "privateLookReplacementOffered"],
      [declined, "privateLookReplacementDeclined"],
      [accepted, "privateLookReplacement"],
      [completed, "privateLookReplacementCompleted"],
      [empty, "privateLookReplacementCompleted"],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const event = toPublicEventForSide(state.eventLog.at(-1)!, side);
        const intermediate = state === opened || state === accepted;
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(intermediate);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: titles,
        });
        expect(item.title).toContain(titles[698]!.title);
        if (intermediate)
          expect(item.title).toContain(translate("server.archives"));
        else expect(item.title).not.toContain(translate("server.archives"));
        if (
          key !== "privateLookReplacementOffered" &&
          key !== "privateLookReplacementDeclined"
        ) {
          expect(item.title).toContain("HQ");
          expect(event.publicPayload.privateLookCount).toBe(
            state === empty ? 0 : expectedCount,
          );
        }
        expect(item.title).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action performed|Choice resolved/,
        );
        const decision = translate("details." + key, {
          subject: translate(side === "runner" ? "actor.you" : "actor.runner"),
          source: titles[698]!.title,
          server: translate("server.archives"),
          zone: "HQ",
          count: state === accepted || state === completed ? expectedCount : 0,
        });
        expect(item.title).toContain(decision.replace(/\.$/u, ""));
        const payout =
          event.publicPayload.resolvedEffects?.filter(
            (e) => e.kind === "gain_credits" && e.sourceDefinitionId === 698,
          ) ?? [];
        if (state === accepted || state === empty) {
          expect(payout).toMatchObject([{ side: "runner", amount: gain }]);
          expect(item.title).toContain(String(gain));
        } else {
          expect(payout).toHaveLength(0);
        }
      }
    }
  },
);
