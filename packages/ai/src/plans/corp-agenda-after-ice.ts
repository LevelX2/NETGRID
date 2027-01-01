import type { CorpTurnOption, CorpTurnStep } from "@netgrid/engine";
import {
  isRemoteServerId,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { remoteCapacity } from "../corp/scoring-remote/scoring-remote-sites";
import { visibleInstalledRoot } from "../visible-installed-root";
import type { describeStrategyLine } from "./corp-strategic-offers";

type View = Extract<CorpTurnStep, { known: true }>["view"];
type Line = ReturnType<typeof describeStrategyLine>;
type Entry = {
  recipient: Line["recipient"];
  binding: Pick<Line["binding"], "action" | "need">;
  option: Pick<Line["option"], "role" | "provider"> & {
    defense?: Pick<NonNullable<Line["option"]["defense"]>, "kind"> | null;
    score?: Pick<
      NonNullable<Line["option"]["score"]>,
      "phase" | "points" | "afterDefense"
    > | null;
  };
};

// For an unbound installation, ask Score about each agenda at the
// actual site, even without an earlier funding request. The owner
// rechecks costs after any intervening receipt.
export function freeAgendaAfterIce(
  input: AiDecisionInput,
  entry: Pick<Line, "recipient" | "binding">,
  head: LegalAction,
  path: readonly Pick<CorpTurnOption, "source" | "server">[],
  view: View,
  move: CorpTurnOption,
) {
  if (
    move.type !== "install_card" ||
    !move.server ||
    !isRemoteServerId(move.server) ||
    !view.own.clicks ||
    entry.recipient ||
    entry.binding.need !== null ||
    entry.binding.plan !== entry.binding.root ||
    !view.own.gripOrHq.some(
      (card) => card.instanceId === move.source && card.type === "agenda",
    )
  )
    return false;

  const site = view.servers.find((s) => s.id === move.server);
  if (!site || remoteCapacity(view, site) !== "vacant") return false;
  const matchesSite = (requested: unknown) =>
    requested === site.id ||
    (requested === "new_remote" &&
      !input.playerView.servers.some((s) => s.id === site.id));
  return site.ice.some(
    ({ instanceId }) =>
      (head.type === "install_card" &&
        head.payload?.placement === "ice" &&
        head.source === instanceId &&
        matchesSite(head.payload.serverId)) ||
      (path.some(
        (step) => step.source === instanceId && matchesSite(step.server),
      ) &&
        input.playerView.own.gripOrHq.some(
          (card) => card.instanceId === instanceId && card.type === "ice",
        )),
  );
}

// A newly created fort had no legal installation id at the original
// decision. Rebind it through the first physical ICE in both orders.
export function scoreLayerSite(
  input: AiDecisionInput,
  entry: Entry,
  head: LegalAction,
  view: View,
) {
  if (
    entry.option.provider !== "defense" ||
    entry.option.role !== "score" ||
    head.payload?.placement !== "ice" ||
    head.payload.serverId !== "new_remote" ||
    entry.recipient?.site !== "new_remote" ||
    !entry.binding.need ||
    input.profileId !== "corp-maestro-v0.1-hard" ||
    !view.own.clicks
  )
    return;
  return view.servers.find(
    (s) =>
      isRemoteServerId(s.id) &&
      !input.playerView.servers.some((p) => p.id === s.id) &&
      s.ice.some((c) => c.instanceId === head.source),
  );
}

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
    !ice?.title
  )
    throw Error("corp_agenda_followup:unbound_project");
  const { fort, move } = agendaOfferBehindIce(
    input,
    head,
    view,
    moves,
    recipient.agenda,
  );
  // Both safekeeping and development can request another layer for
  // an installed agenda. Neither is a new installation from HQ.
  const alreadyInstalled =
    option.score.phase === "hold_safekept_agenda" ||
    option.score.phase === "advance_agenda";
  if (!agenda) {
    const installed = (v: View) =>
      visibleInstalledRoot(v.servers.find((s) => s.id === fort)).find(
        (c) => c.instanceId === recipient.agenda && c.type === "agenda",
      );
    if (
      alreadyInstalled &&
      !move &&
      installed(input.playerView) &&
      installed(view)
    )
      return;
    throw Error("corp_agenda_followup:unbound_project");
  }
  if (!agenda.title || alreadyInstalled)
    throw Error("corp_agenda_followup:unbound_project");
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
