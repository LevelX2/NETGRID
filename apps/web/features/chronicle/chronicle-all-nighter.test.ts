import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { getPlayerView } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  apply,
  moveRunnerCardToGrip,
  putCorpCardOnTopOfRd,
  toRunnerTurn,
  v192CardReleaseGame,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { formatChronicleEffectItems, formatChronicleEvent } from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const definitionId = 288;

it.each([
  ["de", "auf den Bonus-Run verzichtet (All-Nighter)."],
  ["en", "declined the bonus run from All-Nighter."],
  ["fr", "piratage bonus refusé (All-Nighter)."],
] as const)(
  "shows All-Nighter and its declined bonus run in %s",
  (locale, declineText) => {
    let state = toRunnerTurn(v192CardReleaseGame("all-nighter-chronicle"));
    const cardId = moveRunnerCardToGrip(state, definitionId);
    putCorpCardOnTopOfRd(state, 596);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "play_event" &&
        action.payload?.cardId === cardId &&
        action.payload.serverId === "rd",
    );
    expect(state.run?.attackedServerId).toBe("rd");
    const playId = state.eventLog.at(-1)!.eventId;
    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(state.runnerTurnFlags?.bonusRunPending).toBe(true);
    state = apply(
      state,
      "runner",
      (action) =>
        action.payload?.runnerAbility === "decline_optional_bonus_run",
    );
    expect(state.runnerTurnFlags?.bonusRunPending).toBe(false);
    expect(state.run).toBeUndefined();
    const declineId = state.eventLog.at(-1)!.eventId;
    const { publicEvents } = getPlayerView(state, "corp");
    const play = publicEvents.find((event) => event.eventId === playId)!;
    const decline = publicEvents.find((event) => event.eventId === declineId)!;
    const translator = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    });

    const translate: import("./chronicle").ChronicleTranslate = (
      key,
      values,
    ) => translator(key as Parameters<typeof translator>[0], values);

    expect(play.publicPayload.resolvedEffects).toContainEqual(
      expect.objectContaining({ kind: "start_run", serverId: "rd" }),
    );
    const playItem = formatChronicleEvent(play, "corp", { translate });
    expect(playItem).toMatchObject({
      category: "run",
      cardDefinitionId: definitionId,
    });
    expect(playItem.title).toContain("All-Nighter");
    expect(playItem.title).toContain(locale === "de" ? "F&E" : "R&D");
    // Suppress only the already rendered native start-run receipt, not unrelated outcomes.
    const runEffect = play.publicPayload.resolvedEffects!.find(e => e.kind === "start_run" && e.serverId === "rd")!;
    for (const effects of [withChroniclePresentationForTest(play, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate), withChroniclePresentationForTest(play, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, undefined)]) {
      expect(effects.some(item => item.id === `${play.eventId}:effect:${runEffect.effectId}`)).toBe(false);
    }
    expect(decline.publicPayload).toMatchObject({ abilityId: "decline_optional_bonus_run" });

    const cardPresentationsById = { 288: { title: "All-Nighter" } };
    const declineItem = formatChronicleEvent(decline, "corp", {
      cardPresentationsById,
      translate,
      runServerLabel: "R&D",
    });
    expect(declineItem.title).toContain(declineText);
    expect(declineItem.cardTitle).toBe("All-Nighter");
    expect(declineItem.groupLabel).toBe(playItem.groupLabel);
    expect(formatChronicleEvent(decline, "corp", { cardPresentationsById }).title).toContain(
      "auf den Bonus-Run verzichtet (All-Nighter)",
    );
  },
);
