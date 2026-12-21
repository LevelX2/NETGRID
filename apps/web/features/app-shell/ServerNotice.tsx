"use client";

import { ChevronUp, Megaphone } from "lucide-react";
import { useContext, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "use-intl/react";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import { UpdateDeadline } from "../account/ServerUpdate";

export type Notice = {
  text: string;
  deadlineAt: number | null;
  important: boolean;
};

export function ServerNotice({
  notice,
  seconds,
}: {
  notice: Notice;
  seconds: number | undefined;
}) {
  const version = JSON.stringify([
    notice.text,
    notice.important,
    notice.deadlineAt,
  ]);
  return <NoticeBody key={version} notice={notice} seconds={seconds} />;
}

function NoticeBody({
  notice,
  seconds,
}: {
  notice: Notice;
  seconds: number | undefined;
}) {
  const updateAt = useContext(UpdateDeadline);
  const t = useTranslations("ServerOverview");
  const locale = useLocale() as AppLocale;
  const format = useFormatter();
  const [folded, setFolded] = useState(false);
  const { deadlineAt } = notice;
  const sameUpdateMinute =
    updateAt != null &&
    deadlineAt != null &&
    Math.floor(updateAt / 60000) === Math.floor(deadlineAt / 60000);
  const eventTime = (at: number) =>
    formatAppDateTime(at, locale, { hour: "numeric", minute: "2-digit" });
  return (
    <aside
      className={folded ? "serverNoticeCompact" : "serverOverviewNotice"}
      data-important={notice.important}
    >
      <button
        className="button serverNoticeToggle"
        type="button"
        aria-expanded={!folded}
        title={t(folded ? "expandNotice" : "collapseNotice")}
        aria-label={t(folded ? "expandNotice" : "collapseNotice")}
        onClick={() => setFolded(!folded)}
      >
        {folded ? (
          <Megaphone size={18} aria-hidden />
        ) : (
          <ChevronUp size={18} aria-hidden />
        )}
      </button>
      {!folded && (
        <>
          <div role={notice.important ? "alert" : "status"}>
            <strong>{t("announcement")}</strong> {notice.text}
          </div>
          {!sameUpdateMinute && seconds !== undefined && deadlineAt != null ? (
            <small>
              {t("deadline", {
                time: eventTime(deadlineAt),
                minutes: format.number(Math.floor(seconds / 60), {
                  minimumIntegerDigits: 2,
                }),
                seconds: format.number(seconds % 60, {
                  minimumIntegerDigits: 2,
                }),
              })}
            </small>
          ) : null}
        </>
      )}
    </aside>
  );
}
