"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { useTranslations } from "use-intl/react";
import type { CatalogCardDeckUsage } from "./catalog-card-decks";
import type { CatalogLoadStatus } from "./catalog-types";

export function CatalogCardDecksDialog({
  cardTitle,
  decks,
  status,
  onDismiss,
}: {
  cardTitle: string;
  decks: readonly CatalogCardDeckUsage[];
  status: CatalogLoadStatus;
  onDismiss(): void;
}) {
  const t = useTranslations("Catalog.deckUsage");
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current!;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="catalogCardDecksDialog"
      aria-labelledby={titleId}
      onCancel={onDismiss}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <section className="catalogCardDecksContent">
        <header className="catalogCardDecksHead">
          <h2 id={titleId}>{t("title", { card: cardTitle })}</h2>
          <button
            type="button"
            className="button iconOnly"
            aria-label={t("close")}
            onClick={onDismiss}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        {status === "loading" ? (
          <p role="status">{t("loading")}</p>
        ) : status === "error" ? (
          <p role="alert">{t("error")}</p>
        ) : (
          <>
            <p className="meta">{t("summary", { count: decks.length })}</p>
            {decks.length === 0 ? (
              <p>{t("empty")}</p>
            ) : (
              <table className="catalogCardDecksTable">
                <thead>
                  <tr>
                    <th scope="col">{t("deck")}</th>
                    <th scope="col">{t("library")}</th>
                    <th scope="col">{t("quantity")}</th>
                  </tr>
                </thead>
                <tbody>
                  {decks.map((deck) => (
                    <tr key={deck.kind + ":" + deck.id}>
                      <td>{deck.name}</td>
                      <td>{t(deck.kind)}</td>
                      <td>{deck.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </section>
    </dialog>
  );
}
