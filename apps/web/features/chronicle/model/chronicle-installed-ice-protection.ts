import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { chronicleServerLabel } from "./chronicle-public-location";
import { revealedCardTitles } from "./detail-payload";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function installedIceProtectionChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): string | undefined {
  const p = event.publicPayload;
  const t = context.translate;
  const title = (id: unknown) =>
    publicCardTitle(cardDefinitionIdValue(id), context.cardPresentationsById);
  if (p.installedArchivesRecovery === true) {
    const source = title(p.sourceDefinitionId ?? p.cardDefinitionId);
    if (!source)
      throw Error("installed_archives_recovery_chronicle_source_unbound");
    if (
      typeof p.installedArchivesRecoveryCredits === "number" &&
      typeof p.installedArchivesRecoveryActions === "number"
    )
      return t("details.installedArchivesRecoveryOpen", {
        source,
        actions: p.installedArchivesRecoveryActions,
        credits: p.installedArchivesRecoveryCredits,
      });
    if (typeof p.archivesRevealDefinitionIds === "string") {
      const targets = revealedCardTitles(p.archivesRevealDefinitionIds, p.archivesRevealTitles, title);
      if (targets.length !== 1) throw Error("installed_archives_recovery_chronicle_target_unbound");
      return t("details.installedArchivesRecoveryResolved", { source, target: targets[0]! });
    }
  }
  if (typeof p.iceTrashAttemptResult !== "string") return;
  const position = p.iceTrashAttemptPosition;
  const fort = p.iceTrashAttemptServerId;
  const card = title(p.iceTrashAttemptTargetDefinitionId);
  const cause = title(p.iceTrashAttemptOriginDefinitionId);
  if (typeof position !== "number" || typeof fort !== "string" || !cause)
    throw Error("installed_ice_protection_chronicle_attempt_unbound");
  const target =
    position === 0
      ? t("details.temporaryIceTrashTarget", { card: card ?? "" })
      : [`${chronicleServerLabel(fort, t)} ICE ${position}`, card]
          .filter(Boolean)
          .join(" · ");
  if (p.iceTrashAttemptResult === "offered")
    return t("details.iceTrashProtectionOpen", { target, cause });
  if (p.iceTrashAttemptResult === "deferred")
    return t("details.iceTrashProtectionPending", { target, cause });
  if (p.iceTrashAttemptResult === "trashed")
    return t("details.iceTrashProtectionTrashed", { target, cause });
  const source = title(p.iceTrashProtectorDefinitionId);
  const credits = p.iceTrashAttemptCredits;
  if (!source || typeof credits !== "number")
    throw Error("installed_ice_protection_chronicle_cost_unbound");
  return t(
    p.iceTrashAttemptResult === "prevented"
      ? "details.iceTrashProtectionPrevented"
      : p.iceTrashAttemptResult === "rezzed_then_trashed"
        ? "details.iceTrashProtectionRezzedThenTrashed"
        : "details.iceTrashProtectionRezzed",
    { source, target, cause, credits },
  );
}
