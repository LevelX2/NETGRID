import type { useTranslations } from "use-intl/react";
import type { AppLocale } from "../../i18n/locale";
import { localizedServerDisplayLabel } from "../../app/action-board/servers";
import type { AccessReveal } from "./AccessReviewModals";

type Translate = ReturnType<typeof useTranslations<"Actions.access">>;

export type AccessNotice =
  | { kind: "archive" | "hq" | "noIce" | "next"; count: number }
  | { kind: "purge"; ice: number; count: number }
  | { kind: "highlighter"; current: number; total: number; count: number }
  | { kind: "first" | "agenda" | "noAgenda" | "empty" | "declined" }
  | { kind: "paid"; amount: number }
  | { kind: "accessAdvancementOffered"; count: number; own: boolean }
  | { kind: "accessAdvancementDeclined"; count: number }
  | { kind: "accessAdvancementPaid"; count: number; loss: number }
  | { kind: "pending"; amount: number | null; own: boolean }
  | {
      kind: "damage";
      amount: number;
      damageType: string;
      gripBefore: number | null;
      own: boolean;
    };

export function accessNoticeText(t: Translate, notice: AccessNotice) {
  switch (notice.kind) {
    case "accessAdvancementOffered":
      return t("review.status.accessAdvancementOffered", {
        own: notice.own ? "yes" : "no", count: notice.count,
      });
    case "pending":
      return t("review.status.pending", {
        own: notice.own ? "yes" : "no",
        price:
          notice.amount === null
            ? t("review.credits")
            : t("review.price", { amount: notice.amount }),
      });
    case "damage": {
      const own = notice.own ? "yes" : "no";
      const type = notice.damageType;
      return t("review.status.damage", {
        own,
        amount: notice.amount,
        type:
          type === "meat" || type === "core" || type === "net"
            ? t(`damageType.${type}`)
            : t("review.damageGeneric"),
        before:
          notice.gripBefore === null
            ? ""
            : t("review.gripBefore", { own, count: notice.gripBefore }),
      });
    }
    default:
      return t(`review.status.${notice.kind}`, notice);
  }
}

export function accessOverview(
  reveal: AccessReveal,
  locale: AppLocale,
  t: Translate,
) {
  const actor =
    reveal.actorSide === reveal.viewerSide ? "you" : reveal.actorSide;
  const server = reveal.serverLabel
    ? localizedServerDisplayLabel(reveal.serverLabel, locale)
    : t("review.unknownServer");
  const origin = reveal.accessOrigin;
  const root = origin === "central_root";
  const title =
    root && !reveal.accessProgress ? t("review.rootTitle", { server }) : server;
  if (reveal.kind === "archives_reveal") {
    const count = reveal.archivesRevealCount ?? reveal.revealedCards?.length;
    if (!count) throw Error("archives_reveal_count_missing");
    return {
      title,
      server,
      description: t("review.archivesDescription", { actor, count }),
    };
  }
  if (reveal.kind !== "access") return { title, server };
  const source = root
    ? reveal.card?.type === "upgrade"
      ? "upgrade"
      : "root"
    : origin === "remote_root"
      ? "remote"
      : (origin ?? "card");
  const location = root
    ? "root"
    : origin === "remote_root"
      ? "remote"
      : (origin ?? "server");
  return {
    title,
    server,
    source: t(`review.source.${source}`, { server }),
    description: t("review.accessed", {
      actor,
      root: root ? "yes" : "no",
      location: t(`review.location.${location}`, { server }),
    }),
  };
}
