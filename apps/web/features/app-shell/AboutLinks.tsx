import { useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import type { LegalPages } from "../account/account-client";

const sets = [
  "setOriginal",
  "setSilent",
  "setChrysalid",
  "setPatterns",
  "setMaintenance",
] as const;

/**
 * The operator's plain text: a line starting with ## is a heading, blank lines
 * separate paragraphs. The login page applies the same rule.
 */
function LegalText({ text }: { text: string }) {
  return text
    .split(/^(## .*)$|\n{2,}/m)
    .filter((part) => part?.trim())
    .map((part, index) =>
      part.startsWith("## ") ? (
        <h3 key={index}>{part.slice(3)}</h3>
      ) : (
        <p key={index} className="aboutLegalText">
          {part.trim()}
        </p>
      ),
    );
}

export function AboutLinks({
  legalPages,
}: {
  legalPages?: LegalPages | undefined;
}) {
  const t = useTranslations("About");
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<"about" | keyof LegalPages>("about");
  const title = page === "about" ? t("link") : t(page);
  function show(next: typeof page) {
    setPage(next);
    dialog.current?.showModal();
    if (dialog.current) dialog.current.scrollTop = 0;
  }
  return (
    <div className="aboutLinks">
      <button type="button" onClick={() => show("about")}>
        {t("link")}
      </button>
      {(["imprint", "privacy"] as const).map((key) =>
        legalPages?.[key] ? (
          <button type="button" key={key} onClick={() => show(key)}>
            {t(key)}
          </button>
        ) : null,
      )}
      <dialog
        ref={dialog}
        className="aboutDialog"
        aria-label={title}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <div>
          <h2>{title}</h2>
          {page === "about" ? (
            <>
              <p>
                {t("intro")} {t("basis")}
              </p>
              <p>{t("rights")}</p>
              <h3>{t("sets")}</h3>
              <ul>
                {sets.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>
              <h3>{t("project")}</h3>
              <p>
                {t("initiator")}{" "}
                <a
                  href="https://github.com/LevelX2/NETGRID"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("source")}
                </a>
              </p>
            </>
          ) : (
            <LegalText text={legalPages?.[page] ?? ""} />
          )}
          <button
            type="button"
            className="button"
            onClick={() => dialog.current?.close()}
          >
            {t("close")}
          </button>
        </div>
      </dialog>
    </div>
  );
}
