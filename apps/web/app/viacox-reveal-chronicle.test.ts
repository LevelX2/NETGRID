import { getPlayerView } from "@netgrid/engine";
import type { Side } from "@netgrid/shared";
import {
  viacoxFixture as fixture,
  storedViacox as stored,
  payloadDeps as deps,
} from "../../server/src/viacox-reveal.test-support";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  projectEngineEventToPublicEvent,
  projectReplayEventsForPerspective,
  projectStoredForcedGripReveal,
} from "../../server/src/event-projection";
import { buildSidePayload } from "../../server/src/multiplayer-payload";
import { spectatorEvent } from "../../server/src/spectator-view";
import {
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "../features/chronicle/chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const cards = listPublicCardViews();
it.each(["de", "en", "fr"] as const)(
  "shows the actual Viacox choice in %s only to the entitled players",
  (locale) => {
    const { state, after, replay, event, target } = fixture();
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError(error) {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      [189, 356].map((id) => {
        const card = cards.find((entry) => entry.cardDefinitionId === id)!;
        return [
          id,
          {
            title: card.title,
            displayTitle: card.localizations?.[locale]?.title ?? card.title,
          },
        ];
      }),
    );
    const title = presentations[356]!.displayTitle;
    const itemText = (
      view: ReturnType<typeof projectEngineEventToPublicEvent>,
      side: Side | "observer",
    ) =>
      formatChronicleEffectItems(view, side, presentations, translate, {
        eventItemSuppressed: false,
      })
        .map((item) => item.title)
        .join(" ");
    for (const current of [state, after, replay])
      for (const side of ["runner", "corp"] as const) {
        const visible = getPlayerView(current, side).publicEvents.find(
          (e) => e.eventId === event.eventId,
        )!;
        expect(itemText(visible, side)).toContain(title);
        expect(itemText(visible, side)).toContain(
          translate("details.forced_revealed_card", { card: title }),
        );
        expect(JSON.stringify(visible)).not.toContain(target);
        expect(itemText(spectatorEvent(visible), "observer")).not.toContain(
          title,
        );
      }
    // Same real persistence projection used by the live/reconnect side payload.
    const record = stored(after);
    const publicStored = JSON.stringify(record.eventLog);
    for (const current of [after, replay])
      for (const side of ["runner", "corp"] as const) {
        const reconnect = buildSidePayload(
          { ...record, gameState: structuredClone(current) },
          side,
          deps,
        );
        const visible = reconnect.playerView.publicEvents.find(
          (e) => e.eventId === event.eventId,
        )!;
        expect(itemText(visible, side)).toContain(title);
        const participantReplay = projectReplayEventsForPerspective(
          record.eventLog,
          side,
          current,
        ).find((e) => e.eventId === event.eventId)!;
        expect(itemText(participantReplay, side)).toContain(title);
      }
    expect(JSON.stringify(record.eventLog)).toBe(publicStored);
    expect(publicStored).not.toContain("knownForcedGripCardDefinitionId");
    const entry = record.eventLog.find((e) => e.eventId === event.eventId)!;
    const wrongHash = projectStoredForcedGripReveal(
      after,
      { ...entry, stateHashAfter: "not-the-own-event" },
      "corp",
      entry.publicPayload,
    );
    expect(itemText(wrongHash, "corp")).not.toContain(title);
    const publicReplayEvent = spectatorEvent(
      projectEngineEventToPublicEvent(event),
    );
    expect(itemText(publicReplayEvent, "observer")).toContain(
      translate("details.forced_play_or_install_card"),
    );
    expect(itemText(publicReplayEvent, "observer")).not.toContain(title);
    expect(JSON.stringify(publicReplayEvent)).not.toContain(
      "knownForcedGripCardDefinitionId",
    );
    expect(JSON.stringify(publicReplayEvent)).not.toContain(target);
  },
);
