import type { FaceupCorpHqDiscardPresentation } from "./faceup-corp-hq-discards";
import type { CardDefinitionId } from "@netgrid/shared";
import type { ChoiceEvent } from "./resolved-choices";
import type { ChronicleContext, ChronicleItem, ChronicleViewer } from "./types";
import type { ChronicleDetail } from "./detail-types";
import {
  payloadAbilityId,
  payloadRandomRoll,
} from "../../actions/action-payload";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import { publicCardTitle } from "../../cards/public-card-presentation";
import {
  firstDefinitionId,
  firstNumber,
  firstString,
  boolean,
  string,
} from "./detail-payload";

export function createEventDetailContext(
  event: ChoiceEvent,
  side: ChronicleViewer,
  context: Omit<ChronicleContext, "side">,
  subject: string,
  server: string,
  faceupHqDiscards?: FaceupCorpHqDiscardPresentation,
) {
  const t = context.translate!;
  const p = event.publicPayload;
  const action = string(p.actionType) ?? event.type;
  const ability = payloadAbilityId(p);
  const hidden = string(p.hiddenZoneAction);
  const n = (...keys: string[]) => firstNumber(p, keys);
  const s = (...keys: string[]) => firstString(p, keys);
  const d = (...keys: string[]) => firstDefinitionId(p, keys);
  const b = (key: string) => boolean(p, key);
  const sourceId = d(
    "programSwapSourceDefinitionId",
    "upgradeBuildSourceDefinitionId",
    "upgradeExchangeSourceDefinitionId",
    "scoreBuildSourceDefinitionId",
    "encounterAugmentationSourceDefinitionId",
    "sourceDefinitionId",
    "cardDefinitionId",
    "accessEffectSourceDefinitionId",
    "ambushDefinitionId",
  );
  const name = (id: CardDefinitionId | undefined) =>
    publicCardTitle(id, context.cardPresentationsById);
  const source =
    name(sourceId) ??
    s("sourceTitle", "title") ??
    context.cardTitle ??
    t("card.unknown");
  const targetId = d(
    "targetCardDefinitionId",
    "installedProgramDefinitionId",
    "publicRevealDefinitionId",
  );
  const target =
    name(targetId) ??
    s("targetCardTitle", "trashedCardTitle") ??
    t("card.unknown");
  const known = (value: number | undefined) => value ?? t("details.unknown");
  const titles = (key: string) =>
    cardDefinitionIdsFromCsv(p[key])
      .map(name)
      .filter((v): v is string => v !== undefined);
  const say = (
    key: string,
    values: Record<string, string | number> = {},
    description?: string,
    category: ChronicleItem["category"] = "card",
  ): ChronicleDetail & Pick<ChronicleItem, "title"> => ({
    title: t(`details.${key}`, { subject, source, target, server, ...values }),
    ...(description ? { description } : {}),
    category,
    visibility: "public",
    chips: sourceId || s("sourceTitle", "title") ? [source] : [],
    groupLabel:
      category === "run"
        ? t("group.run", { server })
        : t(`group.${category}`, {
            number: "",
            side:
              event.publicPayload.actor === "corp"
                ? t("side.corp")
                : t("side.runner"),
          }),
    ...(sourceId ? { cardDefinitionId: sourceId, cardTitle: source } : {}),
  });
  const detail = (key: string, values: Record<string, string | number> = {}) =>
    t(`details.${key}`, values);
  const roll = payloadRandomRoll(p);
  return {
    faceupHqDiscards,
    event,
    side,
    context,
    subject,
    server,
    t,
    p,
    action,
    ability,
    hidden,
    n,
    s,
    d,
    b,
    sourceId,
    name,
    source,
    targetId,
    target,
    known,
    titles,
    say,
    detail,
    roll,
  };
}

export type EventDetailContext = Readonly<
  ReturnType<typeof createEventDetailContext>
>;
