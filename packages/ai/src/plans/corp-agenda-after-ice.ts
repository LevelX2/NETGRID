import type { CorpTurnOption, CorpTurnStep } from "@netgrid/engine";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { describeStrategyLine } from "./corp-strategic-offers";

type View = Extract<CorpTurnStep, { known: true }>["view"];
type Entry = ReturnType<typeof describeStrategyLine>;

// Resolve the exact server created by the ICE, even when the HQ agenda
// and other copies can also be installed at a different new remote.
export function agendaOfferBehindIce(
  input: AiDecisionInput,
  head: LegalAction,
  view: View,
  moves: readonly CorpTurnOption[],
  agenda: string,
) {
  const requested = head.payload?.serverId;
  const forts = view.servers.filter((s) =>
    s.ice.some((c) => c.instanceId === head.source),
  );
  const fort = forts[0]?.id;
  if (
    !fort ||
    forts.length !== 1 ||
    (requested === "new_remote"
      ? input.playerView.servers.some((s) => s.id === fort)
      : requested !== fort)
  )
    throw Error("corp_agenda_followup:unbound_project");
  const matches = moves.filter(
    (m) =>
      m.type === "install_card" && m.source === agenda && m.server === fort,
  );
  if (matches.length > 1) throw Error("corp_agenda_followup:ambiguous_install");
  return { fort, move: matches[0] };
}

// A recipient is private evidence for the original score order. In
// particular, "new_remote" is not a server ID to search for in the next state.
export function agendaAfterIce(
  input: AiDecisionInput,
  entry: Entry,
  head: LegalAction,
  view: View,
  moves: readonly CorpTurnOption[],
) {
  const { option, recipient } = entry;
  if (
    option.role !== "score" ||
    option.provider !== "defense" ||
    head.type !== "install_card" ||
    head.payload?.placement !== "ice" ||
    !view.own.clicks ||
    (option.defense?.kind !== "score_protection_install" &&
      option.defense?.kind !== "score_protection_staging_install")
  )
    return;
  const requested = head.payload.serverId;
  const agenda = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === recipient?.agenda && c.type === "agenda",
  );
  const ice = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === head.source && c.type === "ice",
  );
  if (
    !recipient ||
    !option.score ||
    !entry.binding.need ||
    head.actionId !== entry.binding.action ||
    typeof requested !== "string" ||
    recipient.site !== requested ||
    !agenda?.title ||
    !ice?.title
  )
    throw Error("corp_agenda_followup:unbound_project");
  const { fort, move } = agendaOfferBehindIce(
    input,
    head,
    view,
    moves,
    agenda.instanceId,
  );
  return {
    move,
    evidence: {
      ice: ice.instanceId,
      iceTitle: ice.title,
      agenda: agenda.instanceId,
      title: agenda.title,
      requested,
      fort,
      need: entry.binding.need,
      kind: option.defense.kind,
      quoted: !!option.score.afterDefense,
      points: option.score.points,
    },
  };
}

export type AgendaAfterIceReview = NonNullable<
  ReturnType<typeof agendaAfterIce>
>["evidence"] & {
  option: number;
  reason: string | null;
  extra: boolean;
};
