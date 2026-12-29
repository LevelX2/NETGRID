import { AlertTriangle, Check, Shield, X } from "lucide-react";
import { useId, useRef } from "react";
import { useTranslations } from "use-intl/react";
import { useModalFocus } from "./useModalFocus";

export type ConfirmationDialogRequest = {
  title: string;
  message: string;
  confirmLabel: string;
  confirmDisabled?: boolean;
  cancelLabel?: string;
  tone?: "danger" | "neutral";
  alternative?: { label: string; onSelect(): void };
  onConfirm(): void | Promise<void>;
};

export function ConfirmationDialog({
  request,
  onCancel,
  onConfirm,
}: {
  request: ConfirmationDialogRequest;
  onCancel(): void;
  onConfirm(): void;
}) {
  const t = useTranslations("AppShell.confirmationDialog");
  const tone = request.tone ?? "neutral";
  const titleId = useId();
  const messageId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);
  useModalFocus({
    dialogRef,
    initialFocusRef: cancelButtonRef,
    onDismiss: onCancel,
  });

  return (
    <div
      className={`confirmationDialogOverlay ${tone}`}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={messageId}
    >
      <div
        className="confirmationDialogBackdrop"
        aria-hidden="true"
        onClick={onCancel}
      />
      <section
        ref={dialogRef}
        className="confirmationDialogPanel"
        tabIndex={-1}
      >
        <div className="confirmationDialogHeader">
          <span className="confirmationDialogIcon" aria-hidden="true">
            {tone === "danger" ? (
              <AlertTriangle size={18} />
            ) : (
              <Shield size={18} />
            )}
          </span>
          <div>
            <p className="eyebrow">{t("eyebrow")}</p>
            <h2 id={titleId}>{request.title}</h2>
          </div>
        </div>
        <p id={messageId} aria-live="polite">
          {request.message}
        </p>
        <div
          className="confirmationDialogActions"
          data-choice={request.alternative ? "true" : undefined}
        >
          <button
            ref={cancelButtonRef}
            className="button"
            onClick={onCancel}
            type="button"
          >
            <X size={15} />
            {request.cancelLabel ?? t("cancel")}
          </button>
          <button
            className={`button primary ${tone === "danger" ? "dangerButton" : ""}`}
            disabled={request.confirmDisabled}
            onClick={onConfirm}
            type="button"
          >
            {tone === "danger" ? (
              <AlertTriangle size={15} />
            ) : (
              <Check size={15} />
            )}
            {request.confirmLabel}
          </button>
          {request.alternative && (
            <button
              className="button dangerButton"
              type="button"
              onClick={request.alternative.onSelect}
            >
              <AlertTriangle size={15} />
              {request.alternative.label}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
