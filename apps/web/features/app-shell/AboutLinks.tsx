import { DialogCloseButton } from "./DialogCloseButton";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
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

const languages = ["en", "de", "fr"] as const;
const localizedKeys = {
  privacy: { en: "privacyEn", de: "privacyDe", fr: "privacyFr" },
  terms: { en: "termsEn", de: "termsDe", fr: "termsFr" },
} as const;

/** The text in the player's language, else in one that exists. */
function localizedText(
  pages: LegalPages | undefined,
  page: keyof typeof localizedKeys,
  locale: string,
) {
  const keys = localizedKeys[page];
  const lang =
    languages.find((lang) => lang === locale && pages?.[keys[lang]]) ??
    languages.find((lang) => pages?.[keys[lang]]);
  return { lang, text: (lang && pages?.[keys[lang]]) ?? "" };
}

export function AboutLinks({
  legalPages,
}: {
  legalPages?: LegalPages | undefined;
}) {
  const t = useTranslations("About");
  const dialog = useRef<HTMLDialogElement>(null);
  const locale = useLocale();
  const [page, setPage] = useState<"about" | "imprint" | "privacy" | "terms">(
    "about",
  );
  const texts = {
    imprint: { lang: undefined, text: legalPages?.imprint ?? "" },
    privacy: localizedText(legalPages, "privacy", locale),
    terms: localizedText(legalPages, "terms", locale),
  };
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
      {(["imprint", "privacy", "terms"] as const).map((key) =>
        texts[key].text ? (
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
          <div className="aboutDialogHeader">
            <h2>{title}</h2>
            <DialogCloseButton
              label={t("close")}
              onDismiss={() => dialog.current?.close()}
            />
          </div>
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
            <div lang={texts[page].lang}>
              <LegalText text={texts[page].text} />
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
