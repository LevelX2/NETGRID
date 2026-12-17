import { COUNTER_SABOTAGE_CHOICES as CHOICE } from "@netgrid/shared";
import type { PlayerView } from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import {
  actionPresentationText,
  normalizeActionPresentationLocale,
} from "../../i18n/action-presentation";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../public-card-presentation";
import { localizedCardCounterDisplay } from "./counters";
import { localizedServerDisplayLabel } from "./servers";
import { installedIceTargetPresentation } from "./targets";

type Choice = NonNullable<PlayerView["pendingChoice"]>;
type Option = Choice["options"][number];

export function counterSabotagePrompt(choice: Choice, locale: string) {
  switch (choice.source) {
    case CHOICE.source:
      return actionPresentationText(locale, "counterSabotagePromptSource");
    case CHOICE.ice:
      return actionPresentationText(locale, "counterSabotagePromptIce");
    case CHOICE.destination:
      return actionPresentationText(locale, "counterSabotagePromptDestination");
    case CHOICE.fallback:
      return actionPresentationText(locale, "counterSabotagePromptFallback");
  }
}

export function counterSabotageOption(
  option: Option,
  locale: AppLocale | string,
  cards?: PublicCardPresentationsById,
  view?: PlayerView,
) {
  const language = normalizeActionPresentationLocale(locale);
  const m = option.metadata;
  if (option.id === "pass")
    return actionPresentationText(locale, "counterSabotageDecline");
  const amount = m?.amount;
  const cost = m?.creditCost;
  const position = m?.counterSabotagePosition;
  const server = m?.targetServerId;
  const index = Number(position?.split(":")[1]);
  const fort = view?.servers.find((s) => s.id === server);
  const ice = position?.startsWith("ice:") ? fort?.ice[index] : undefined;
  const visible = option.card ?? ice;
  const title =
    publicCardTitle(
      visible?.definitionId ?? m?.targetDefinitionId,
      cards,
      language,
    ) ?? visible?.title;
  const target =
    server && Number.isSafeInteger(index)
      ? position?.startsWith("ice:")
        ? installedIceTargetPresentation(server, index, title, language)
        : [
            actionPresentationText(locale, "counterSabotageRootSlot", {
              server: localizedServerDisplayLabel(server, language),
              number: index + 1,
            }),
            title,
          ]
            .filter(Boolean)
            .join(" · ")
      : undefined;
  if (m?.optionKind === "remove_ice" && target)
    return actionPresentationText(locale, "counterSabotageChooseIce", {
      target,
    });
  if (
    m?.optionKind === "move_advancement" &&
    target &&
    typeof amount === "number"
  )
    return actionPresentationText(locale, "counterSabotageChooseAdvance", {
      target,
      amount,
    });
  if (m?.optionKind === "corp_destination" && target) return target;
  if (m?.optionKind === "add_ice_counter") {
    const type = m.counterSabotageCounterType;
    const display = ice?.counterDisplays?.find((d) => d.counterType === type);
    const counter =
      type === "advancement"
        ? actionPresentationText(locale, "counterSabotageAdvancement")
        : display
          ? localizedCardCounterDisplay(display, language).label
          : type
            ? `${type.charAt(0).toUpperCase()}${type.slice(1).replaceAll("_", " ")}`
            : undefined;
    if (counter)
      return actionPresentationText(locale, "counterSabotageAddIce", {
        counter,
      });
  }
  if (typeof amount === "number" && typeof cost === "number") {
    if (m?.optionKind === "commit_ice")
      return actionPresentationText(locale, "counterSabotageCommitIce", {
        amount,
        cost,
      });
    if (m?.optionKind === "pay_advancement")
      return actionPresentationText(locale, "counterSabotagePayAdvance", {
        amount,
        cost,
      });
  }
  throw Error("counter_sabotage_choice_presentation_missing");
}
