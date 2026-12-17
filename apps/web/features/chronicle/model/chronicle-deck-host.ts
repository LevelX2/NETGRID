import { isCardDefinitionId } from "@netgrid/shared";
import type { ChronicleDetail } from "./detail-types";
import type { EventDetailContext } from "./event-detail-context";

export function deckHostDetail(
  f: EventDetailContext,
): ChronicleDetail | undefined {
  const { d, n, s, name, t, source, say, detail, b } = f;
  const sourceId = d("deckHostSourceDefinitionId");
  const opened = d("deckHostSwitchOpenedDefinitionId");
  const parked = d("deckHostParkedDefinitionId");
  const restored = d("deckHostRestoredDefinitionId");
  const installed = d("deckHostInstalledDefinitionId");
  const departed = s("deckHostDeparturesJson");
  const title = (id: number) => name(id) ?? t("card.unknown");
  if (departed) {
    const rows = JSON.parse(departed) as { host: number; trashed: number[] }[];
    if (
      !rows.length ||
      !rows.every(
        ({ host, trashed }) =>
          isCardDefinitionId(host) &&
          trashed.length &&
          trashed.every(isCardDefinitionId),
      )
    )
      throw Error("chronicle_deck_host_departure_receipt_invalid");
    const labels = rows.map(({ host, trashed }) =>
      say("deckHostDeparted", {
        source: title(host),
        cards: trashed.map(title).join(", "),
      }),
    );
    return { ...labels[0]!, title: labels.map((x) => x.title).join(" · ") };
  }
  if (restored !== undefined && sourceId !== undefined)
    return say("deckHostRestored", {
      source: title(sourceId),
      deck: title(restored),
    });
  if (installed !== undefined && sourceId !== undefined) {
    const paid = n("deckHostCreditsPaid");
    if (paid === undefined)
      throw Error("chronicle_deck_host_install_cost_missing");
    return say(
      b("deckHostOrdinaryInstall")
        ? "deckHostOrdinaryInstalled"
        : "deckHostSwitchInstalled",
      { source: title(sourceId), deck: title(installed), paid },
    );
  }
  if (parked !== undefined && sourceId !== undefined) {
    const click = n("deckHostSwitchClickPaid");
    if (click !== 1) throw Error("chronicle_deck_host_switch_cost_missing");
    const first = say("deckHostParked", {
      source: title(sourceId),
      deck: title(parked),
    });
    if (opened !== undefined)
      return {
        ...first,
        title: `${first.title} ${detail("deckHostMustChoose", { source: title(opened) })}`,
      };
    return first;
  }
  if (opened !== undefined)
    return say("deckHostMustChoose", { source: name(opened) ?? source });
}
