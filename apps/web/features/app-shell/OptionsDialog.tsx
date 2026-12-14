import { X } from "lucide-react";
import { useId, useRef, type ReactNode } from "react";
import { useTranslations } from "use-intl/react";

import { LocaleSelect } from "../../i18n/LocaleSelect";
import { useModalFocus } from "./useModalFocus";

export function OptionsDialog({
  children,
  onDismiss,
}: {
  children: ReactNode;
  onDismiss(): void;
}) {
  const t = useTranslations("AppShell.optionsDialog");
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  useModalFocus({ dialogRef, initialFocusRef: closeButtonRef, onDismiss });
  return (
    <div
      className="optionsDialogOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="optionsDialogBackdrop"
        aria-hidden="true"
        onClick={onDismiss}
      />
      <section ref={dialogRef} className="optionsDialogPanel" tabIndex={-1}>
        <div className="optionsDialogHeader">
          <div>
            <p className="eyebrow">{t("eyebrow")}</p>
            <h2 id={titleId}>{t("title")}</h2>
          </div>
          <LocaleSelect
            className="optionsHeaderLocaleSelect"
            presentation="header"
          />
          <button
            ref={closeButtonRef}
            className="button iconOnly optionsDialogClose"
            onClick={onDismiss}
            aria-label={t("closeOptions")}
            title={t("close")}
            type="button"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
