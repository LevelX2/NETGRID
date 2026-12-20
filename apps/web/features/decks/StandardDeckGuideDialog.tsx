"use client";

import {
  resolveStandardDeckGuideContent,
  type StandardDeckGuideEntry,
} from "@netgrid/decks";
import { BookOpen, Eye, X } from "lucide-react";
import { useId, useRef, type ReactNode } from "react";
import { standardDeckName } from "../../i18n/standard-deck-names";
import { useLocale, useTranslations } from "use-intl/react";
import { useCardDisplayTextResolver } from "../cards/card-display-settings";
import { useModalFocus } from "../app-shell/useModalFocus";

export function StandardDeckGuideDialog({
  side,
  guide,
  onDismiss,
}: {
  side: "runner" | "corp";
  guide: StandardDeckGuideEntry;
  onDismiss(): void;
}) {
  const t = useTranslations("Decks.guide");
  const displayText = useCardDisplayTextResolver();
  const locale = useLocale();
  const resolvedGuide = resolveStandardDeckGuideContent(guide, locale);
  const content = resolvedGuide.content;
  const guideText = (text: string): ReactNode => {
    if (!text.includes("{")) return text;
    return text.split(/(\{[^{}]*\})/g).map((part, index) => {
      if (!part.includes("{")) return part;
      const ref = /^\{deckName(?::(standard_[a-z0-9_]+))?\}$/.exec(part);
      if (!ref)
        throw new Error("invalid_guide_deck_reference:" + guide.standardDeckId);
      return (
        <bdi key={index} lang={locale}>
          {standardDeckName(ref[1] ?? guide.standardDeckId, locale)}
        </bdi>
      );
    });
  };
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  useModalFocus({ dialogRef, initialFocusRef: closeButtonRef, onDismiss });

  return (
    <div
      className={`standardDeckGuideOverlay ${side}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="standard-deck-guide-dialog"
    >
      <button
        className="standardDeckGuideBackdrop"
        tabIndex={-1}
        type="button"
        aria-label={t("close")}
        onClick={onDismiss}
      />
      <section
        ref={dialogRef}
        className="standardDeckGuidePanel"
        lang={resolvedGuide.locale}
        tabIndex={-1}
      >
        <header className="standardDeckGuideHeader" lang={locale}>
          <div>
            <span className="eyebrow">
              <BookOpen size={14} aria-hidden="true" />
              {t("eyebrow", {
                side: side === "runner" ? t("runner") : t("corp"),
              })}
            </span>
            <h2 id={titleId}>
              {standardDeckName(guide.standardDeckId, locale)}
            </h2>
            <p lang={resolvedGuide.locale}>{guideText(content.summary)}</p>
          </div>
          <button
            ref={closeButtonRef}
            className="button iconOnly"
            type="button"
            aria-label={t("close")}
            title={t("close")}
            onClick={onDismiss}
          >
            <X size={18} />
          </button>
        </header>
        <div className="standardDeckGuideContent">
          {guide.analysis.reviewStatus !== "plausible" ? (
            <p className="standardDeckGuideObservation">
              <Eye size={16} aria-hidden="true" />
              {t("observation")}
            </p>
          ) : null}
          <GuideSection title={t("deckIdea")}>
            <p>{guideText(content.deckIdea)}</p>
          </GuideSection>
          <GuideSection title={t("howToPlay")}>
            <div className="standardDeckGuidePhases">
              <GuidePhase
                title={t("opening")}
                text={guideText(content.gamePlan.opening)}
              />
              <GuidePhase
                title={t("midgame")}
                text={guideText(content.gamePlan.midgame)}
              />
              <GuidePhase
                title={t("endgame")}
                text={guideText(content.gamePlan.endgame)}
              />
            </div>
          </GuideSection>
          <GuideSection title={t("keyCards")}>
            {content.keyCards.length > 0 ? (
              <div className="standardDeckGuideKeyCards">
                {content.keyCards.map((card) => (
                  <article key={card.cardId}>
                    <strong>
                      {displayText(card.cardId, card.title).title}
                    </strong>
                    <p>{guideText(card.role)}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p>
                {content.noDistinctKeyCardsReason &&
                  guideText(content.noDistinctKeyCardsReason)}
              </p>
            )}
          </GuideSection>
          <div className="standardDeckGuideColumns">
            <GuideList
              title={t("tips")}
              entries={content.pilotingTips}
              renderText={guideText}
            />
            <GuideList
              title={t("weaknesses")}
              entries={content.weaknesses}
              renderText={guideText}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function GuideSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="standardDeckGuideSection">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function GuidePhase({ title, text }: { title: string; text: ReactNode }) {
  return (
    <article>
      <strong>{title}</strong>
      <p>{text}</p>
    </article>
  );
}

function GuideList({
  title,
  entries,
  renderText,
}: {
  title: string;
  entries: string[];
  renderText: (text: string) => ReactNode;
}) {
  return (
    <GuideSection title={title}>
      <ul>
        {entries.map((entry) => (
          <li key={entry}>{renderText(entry)}</li>
        ))}
      </ul>
    </GuideSection>
  );
}
