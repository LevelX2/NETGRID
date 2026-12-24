import type { ApiAiFailureReport } from "@netgrid/shared";
import { AlertTriangle, ExternalLink, Eye, RotateCcw } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import { useModalFocus } from "../app-shell/useModalFocus";

const issues = "https://github.com/LevelX2/NETGRID/issues";

type Props = {
  report: ApiAiFailureReport;
  inSeries: boolean;
  busy: boolean;
  onRetry(): void;
  onReplay(): void;
  onEnd(): void;
};

export function AiFailureDialog(props: Props) {
  const t = useTranslations("AiFailure");
  const [boardVisible, setBoardVisible] = useState(false);
  if (boardVisible)
    return (
      <button
        className="button aiFailureReopen"
        type="button"
        onClick={() => setBoardVisible(false)}
      >
        <AlertTriangle size={15} aria-hidden="true" />
        {t("reopen")}
      </button>
    );
  return (
    <AiFailurePanel {...props} onShowBoard={() => setBoardVisible(true)} />
  );
}

function AiFailurePanel({
  report,
  inSeries,
  busy,
  onRetry,
  onReplay,
  onEnd,
  onShowBoard,
}: Props & { onShowBoard(): void }) {
  const t = useTranslations("AiFailure");
  const titleId = useId();
  const messageId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  useModalFocus({
    dialogRef,
    initialFocusRef: retryRef,
    onDismiss: onShowBoard,
  });
  return (
    <div
      className="confirmationDialogOverlay danger"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={messageId}
    >
      <div className="confirmationDialogBackdrop" aria-hidden="true" />
      <section
        ref={dialogRef}
        className="confirmationDialogPanel"
        tabIndex={-1}
      >
        <div className="confirmationDialogHeader">
          <span className="confirmationDialogIcon" aria-hidden="true">
            <AlertTriangle size={18} />
          </span>
          <h2 id={titleId}>{t("title")}</h2>
        </div>
        <p id={messageId}>{t(inSeries ? "seriesMessage" : "message")}</p>
        <p role="status">
          {"number" in report ? (
            <a
              href={`${issues}/${report.number}`}
              rel="noopener noreferrer"
              target="_blank"
              referrerPolicy="no-referrer"
            >
              {t(`report.${report.status}`, { number: String(report.number) })}{" "}
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          ) : (
            t(`report.${report.status}`)
          )}
        </p>
        <div className="confirmationDialogActions" data-choice="true">
          <button
            ref={retryRef}
            className="button primary"
            type="button"
            disabled={busy}
            onClick={onRetry}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {t("retry")}
          </button>
          {inSeries && (
            <button
              className="button"
              type="button"
              disabled={busy}
              onClick={onReplay}
            >
              {t("replay")}
            </button>
          )}
          <button
            className="button dangerButton"
            type="button"
            disabled={busy}
            onClick={onEnd}
          >
            {t(inSeries ? "endSeries" : "end")}
          </button>
          <button className="button" type="button" onClick={onShowBoard}>
            <Eye size={15} aria-hidden="true" />
            {t("showBoard")}
          </button>
        </div>
      </section>
    </div>
  );
}
