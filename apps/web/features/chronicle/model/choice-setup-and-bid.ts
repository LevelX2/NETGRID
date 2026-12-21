import type { EventFacts, EventDraft } from "./event-facts";
import {
  phrase,
  cardCountText,
  sideLabel,
  subjectFor,
  creditText,
  creditLabel,
} from "./wording";
import {
  numberValue,
  stringValue,
  sideValue,
  payloadBooleanValue,
  payloadNumberValue,
} from "./payload";
import { SOCIAL_ENGINEERING_ID } from "./card-ids";
import { displayServerLabel } from "./locations";
import { socialEngineeringGuessTitle } from "./run-details";

export function describeSetupAndBidChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const {
    payload,
    subject,
    sourceDefinitionId,
    serverLabel,
    selectedServerLabel,
    side,
    isAi,
  } = facts;
  if (payload.discardResolved === true) {
    item.category = "hidden";
    item.visibility = "redacted";
    item.icon = "discard";
    item.title = phrase(
      subject,
      `${cardCountText(numberValue(payload.discardCount) ?? 0)} abgeworfen`,
    );
    item.chips.push(
      "Discard",
      stringValue(payload.discardZone) === "archives" ? "Archiv" : "Ablage",
    );
    return true;
  }
  if (payload.setupStep === "mulligan") {
    const setupSide = sideValue(payload.setupSide);
    const setupDecision = stringValue(payload.setupDecision);
    const setupDecisionKnown =
      setupDecision === "keep" || setupDecision === "mulligan";
    item.category = "system";
    item.visibility = "system";
    item.title = setupDecisionKnown
      ? `${sideLabel(setupSide)} hat ${setupDecision === "keep" ? "die Starthand behalten" : "einen Mulligan genommen"}`
      : `${sideLabel(setupSide)} hat die Mulligan-Entscheidung abgeschlossen`;
    item.chips.push(
      "Setup",
      "Starthand",
      setupDecision === "keep"
        ? "Behalten"
        : setupDecision === "mulligan"
          ? "Mulligan"
          : "Entscheidung",
    );
    return true;
  }
  if (
    sourceDefinitionId === SOCIAL_ENGINEERING_ID ||
    payload.socialEngineeringRun === true ||
    payloadBooleanValue(payload, "socialEngineeringGuessCorrect") !==
      undefined ||
    payloadBooleanValue(payload, "secretSpendGuessRunGuessCorrect") !==
      undefined ||
    payloadBooleanValue(payload, "autoPassChosenIce") === true ||
    payloadBooleanValue(payload, "socialEngineeringNoIceTarget") === true ||
    payloadBooleanValue(payload, "secretSpendGuessRunNoIceTarget") === true
  ) {
    const hiddenAmount = payloadNumberValue(
      payload,
      "secretHiddenAmountRevealed",
    );
    const guessAmount = payloadNumberValue(payload, "secretGuessAmount");
    const guessCorrect =
      payloadBooleanValue(payload, "secretSpendGuessRunGuessCorrect") ??
      payloadBooleanValue(payload, "socialEngineeringGuessCorrect");
    const noIceTarget =
      payloadBooleanValue(payload, "secretSpendGuessRunNoIceTarget") === true ||
      payloadBooleanValue(payload, "socialEngineeringNoIceTarget") === true;
    const autoPassChosenIce =
      payloadBooleanValue(payload, "autoPassChosenIce") === true ||
      payload.socialEngineeringRun === true;
    const runTarget =
      serverLabel ??
      selectedServerLabel ??
      displayServerLabel(stringValue(payload.serverId)) ??
      "einen Server";
    const chosenIcePosition = payloadNumberValue(payload, "chosenIcePosition");
    const chosenIceLabel =
      chosenIcePosition !== undefined
        ? `ICE ${chosenIcePosition + 1}`
        : "das gewählte ICE";
    item.category = autoPassChosenIce
      ? "run"
      : guessCorrect === true
        ? "danger"
        : "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = SOCIAL_ENGINEERING_ID;
    item.cardTitle = "Social Engineering";
    item.cardText = undefined;
    item.cardDetailLines = [];
    if (autoPassChosenIce) {
      item.title = phrase(
        subject,
        `durch Social Engineering ${runTarget} und ${chosenIceLabel} gewählt; Run auf ${runTarget} gestartet und Auto-Pass für dieses ICE vorgemerkt`,
      );
      item.description =
        "Die Korp bekommt vor dem Auto-Pass die normale Rez-Gelegenheit.";
      item.chips.push(
        "Social Engineering",
        "Run",
        runTarget,
        chosenIceLabel,
        "Auto-Pass",
      );
      return true;
    }
    if (guessCorrect === true) {
      item.title = socialEngineeringGuessTitle(
        side,
        isAi,
        hiddenAmount,
        guessAmount,
        true,
      );
      item.description = phrase(
        subjectFor("runner", side, false),
        hiddenAmount !== undefined
          ? `${creditText(hiddenAmount)} verloren`
          : "den gewählten Betrag verloren",
      );
      item.chips.push(
        "Social Engineering",
        "Guess richtig",
        ...(hiddenAmount !== undefined ? [`Runner ${hiddenAmount}`] : []),
        ...(guessAmount !== undefined ? [`Korp ${guessAmount}`] : []),
        ...(hiddenAmount !== undefined
          ? [`-${hiddenAmount} ${creditLabel(hiddenAmount)}`]
          : []),
      );
      return true;
    }
    if (guessCorrect === false) {
      item.title = socialEngineeringGuessTitle(
        side,
        isAi,
        hiddenAmount,
        guessAmount,
        false,
      );
      item.description = noIceTarget
        ? "Es gibt kein installiertes ICE, das für den Auto-Pass gewählt werden kann."
        : "Der Runner darf danach einen Server und ein ICE für den Auto-Pass-Run wählen.";
      item.chips.push(
        "Social Engineering",
        "Guess falsch",
        ...(hiddenAmount !== undefined ? [`Runner ${hiddenAmount}`] : []),
        ...(guessAmount !== undefined ? [`Korp ${guessAmount}`] : []),
        noIceTarget ? "Kein ICE" : "Zielwahl",
      );
      return true;
    }
    item.title = phrase(
      subject,
      "für Social Engineering verdeckt Credits gewählt",
    );
    item.description = "Der Betrag bleibt bis zum Korp-Guess verdeckt.";
    item.chips.push("Social Engineering", "Verdeckte Wahl");
    return true;
  }
  return false;
}
