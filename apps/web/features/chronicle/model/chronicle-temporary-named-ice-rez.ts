import { isCardDefinitionId } from "@netgrid/shared";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleDetail } from "./detail-types";
import type { EventDetailContext } from "./event-detail-context";

export function temporaryNamedIceRezDetail(
  f: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, d, b, t, name, say, detail, source, subject } = f;
  const openedId = d("namedIceRezOpenedSourceDefinitionId");
  const resolvedId = d("namedIceRezResolvedSourceDefinitionId");
  const derezId = d("namedIceDerezSourceDefinitionId");
  const describeSlot = (
    definitionId: number,
    server: string,
    index: number,
  ) => {
    if (
      !isCardDefinitionId(definitionId) ||
      !Number.isSafeInteger(index) ||
      index < 0
    )
      throw Error("temporary_named_ice_chronicle_slot_invalid");
    return detail("namedIcePosition", {
      card: name(definitionId) ?? t("card.unknown"),
      server: chronicleServerLabel(server, t),
      position: index + 1,
    });
  };
  const agenda = d("scoredAgendaFreeRezSourceDefinitionId");
  if (agenda !== undefined) {
    const source = name(agenda);
    if (!source) throw Error("agenda_rez_source_missing");
    if (b("scoredAgendaFreeRezDeclined"))
      return say("agendaFreeRezDeclined", { source });
    const targetId = d("scoredAgendaFreeRezTargetDefinitionId");
    const server = s("serverId");
    const position = n("scoredAgendaFreeRezPosition");
    const credits = n("rezAdditionalCreditsPaid");
    const points = n("rezAgendaPointsPaid");
    if (!b("scoredAgendaFreeRezFreeRez") || targetId === undefined ||
        !server || position === undefined || credits === undefined || points === undefined)
      throw Error("agenda_rez_receipt_missing");
    const target = describeSlot(targetId, server, position);
    const resolved = say("agendaFreeRezTaken", { source, target });
    const lines = [resolved.title];
    if (credits || points)
      lines.push(detail("agendaRezAdditionalCost", { credits, points }));
    if (b("archivesIceHostChoiceOpened"))
      lines.push(detail("archivesHostChoice", { target }));
    return { ...resolved, title: lines.join(" ") };
  }
  if (derezId !== undefined) {
    const serialized = s("namedIceDerezReceiptsJson");
    const price = n("namedIceDerezAdditionalCredits");
    const total = n("namedIceDerezCreditsPaidTotal");
    if (serialized === undefined || price === undefined || total === undefined)
      throw Error("temporary_named_ice_chronicle_receipt_missing");
    const rows = JSON.parse(serialized) as {
      targetDefinitionId: number;
      targetServerId: string;
      targetIcePosition: number;
    }[];
    return say("namedIceDerez", {
      source: name(derezId) ?? source,
      targets: rows
        .map((row) =>
          describeSlot(
            row.targetDefinitionId,
            row.targetServerId,
            row.targetIcePosition,
          ),
        )
        .join("; "),
      amount: price,
      total,
    });
  }
  const slots = (key: "Opened" | "Resolved") => {
    const target = d(`namedIceRez${key}TargetDefinitionId`);
    const server = s(`namedIceRez${key}ServerId`);
    const index = n(`namedIceRez${key}Position`);
    if (target === undefined || server === undefined || index === undefined)
      throw Error("temporary_named_ice_chronicle_rez_slot_missing");
    return describeSlot(target, server, index);
  };
  const opened =
    openedId === undefined
      ? undefined
      : {
          source: name(openedId) ?? source,
          target: slots("Opened"),
        };
  if (resolvedId !== undefined) {
    const ok = b("namedIceRezResolved");
    if (ok === undefined || (ok && n("namedIceRezCreditsPaid") !== 0))
      throw Error("temporary_named_ice_chronicle_rez_payment_invalid");
    const resolved = say(ok ? "namedIceRezTaken" : "namedIceRezDeclined", {
      source: name(resolvedId) ?? source,
      target: slots("Resolved"),
    });
    if (b("archivesIceHostChoiceOpened"))
      return {
        ...resolved,
        title: `${resolved.title} ${detail("archivesHostChoice", { target: slots("Resolved") })}`,
      };
    return opened
      ? {
          ...resolved,
          title: `${resolved.title} ${detail("namedIceRezOpened", { ...opened, subject })}`,
        }
      : resolved;
  }
  const count = n("archivesIceHostedCount");
  if (count !== undefined) {
    const hosted = say("archivesHostResult", { count });
    return opened
      ? {
          ...hosted,
          title: `${hosted.title} ${detail("namedIceRezOpened", { ...opened, subject })}`,
        }
      : hosted;
  }
  if (opened) return say("namedIceRezOpened", opened);
}
