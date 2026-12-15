import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { observedDoorwayFixture } from "../../../tests/cards/observed-doorway/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { formatSemanticChronicleEffect } from "../features/chronicle/model/localized-effect";
import type { ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const wording = [
  ["de", "Kein Icebreaker", "RIP-Marker"],
  ["en", "No icebreaker", "RIP counters"],
  ["fr", "aucun brise-glace", "marqueurs RIP"],
] as const;
it.each(
  [1131, 1132, 1135].flatMap((id) =>
    wording.map((entry) => [...entry, id] as const),
  ),
)(
  "shows missed conditional stop and awarded RIP marker in %s to both sides",
  (locale, continued, marker, id) => {
    const f = observedDoorwayFixture(false, id);
    let s = apply(
      f.encounter,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
    s = apply(s, "runner", (a) => a.type === "continue_run");
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError(e) {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(s, side).publicEvents;
      const event = events.find((e) =>
        e.publicPayload.resolvedEffects?.some((x) => x.counterType === "rip"),
      )!;
      const counter = event.publicPayload.resolvedEffects!.find(
        (e) => e.counterType === "rip",
      )!;
      const conditional = event.publicPayload.resolvedEffects!.find(
        (e) => e.subroutineType === "end_the_run_if_runner_icebreaker_counter",
      )!;
      const first = formatSemanticChronicleEffect(
        event,
        conditional,
        side,
        translate,
        titles,
      );
      expect(first.title).toContain(continued);
      expect(first.title).toContain(titles[id]!.title);
      const second = formatSemanticChronicleEffect(
        event,
        counter,
        side,
        translate,
        titles,
      );
      expect(second.title).toContain(marker);
      expect(second.title).toContain(titles[id === 1135 ? 248 : 226]!.title);
    }
  },
);
