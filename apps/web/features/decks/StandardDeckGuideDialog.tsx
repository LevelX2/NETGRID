"use client";

import {
  resolveStandardDeckGuideContent,
  type StandardDeckGuideEntry,
} from "@netgrid/decks";
import { BAD_PUBLICITY_LOSS_THRESHOLD } from "@netgrid/shared";
import { BookOpen, Eye, X } from "lucide-react";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { standardDeckName } from "../../i18n/standard-deck-names";
import { useLocale, useTranslations } from "use-intl/react";
import { useCardDisplayTextResolver } from "../cards/card-display-settings";
import { useModalFocus } from "../app-shell/useModalFocus";
import { standardDeckPurpose } from "./standard-deck-purpose";
import { standardDeckPlan } from "./standard-deck-guide-ui";

const strategyMessages = {
  "corp.action_tempo": "strategies.corp_action_tempo",
  "corp.ambush_bluff": "strategies.corp_ambush_bluff",
  "corp.asset_economy": "strategies.corp_asset_economy",
  "corp.central_stabilize": "strategies.corp_central_stabilize",
  "corp.damage_kill": "strategies.corp_damage_kill",
  "corp.deck_recycle_engine": "strategies.corp_deck_recycle_engine",
  "corp.draw_engine": "strategies.corp_draw_engine",
  "corp.economy_rez_reserve": "strategies.corp_economy_rez_reserve",
  "corp.fast_advance": "strategies.corp_fast_advance",
  "corp.ice_tax_glacier": "strategies.corp_ice_tax_glacier",
  "corp.overadvance_value": "strategies.corp_overadvance_value",
  "corp.remote_scoring": "strategies.corp_remote_scoring",
  "corp.rush_score": "strategies.corp_rush_score",
  "corp.tag_trace_punish": "strategies.corp_tag_trace_punish",
  "runner.hq_pressure": "strategies.runner_hq_pressure",
  "runner.interface_closeout": "strategies.runner_interface_closeout",
  "runner.remote_contest": "strategies.runner_remote_contest",
  "runner.remote_trash": "strategies.runner_remote_trash",
  "runner.rig_first": "strategies.runner_rig_first",
  "runner.rnd_pressure": "strategies.runner_rnd_pressure",
  "runner.run_event_tempo": "strategies.runner_run_event_tempo",
  "runner.search.breaker": "strategies.runner_search_breaker",
  "runner.survival_defense": "strategies.runner_survival_defense",
} as const;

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
  const purposeT = useTranslations("Decks.purpose");
  const purpose = standardDeckPurpose(
    guide.standardDeckId,
    guide.sourceDeckVersion,
  );
  const displayText = useCardDisplayTextResolver();
  const locale = useLocale();
  const resolvedGuide = resolveStandardDeckGuideContent(guide, locale);
  const content = resolvedGuide.content;
  const plan = standardDeckPlan(guide, side);
  const planLabel = () => {
    if (plan?.identification === "competing")
      return purposeT(
        plan.conditional ? "plan.conditionalChoices" : "plan.competing",
      );
    return purposeT(plan?.conditional ? "plan.conditional" : "plan.distinct");
  };
  const direct = plan?.directSource;
  const keyCard = content.keyCards.find(
    (card) => card.cardId === direct?.cardId,
  );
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
  const purposeRef = useRef<HTMLDListElement>(null);
  // Keep the existing frame height; the new details occupy the existing
  // scrollable content area even in a short guide at a large viewport.
  useLayoutEffect(() => {
    const panel = dialogRef.current;
    const details = purposeRef.current;
    if (!panel || !details) return;
    let disposed = false;
    const measure = () => {
      if (disposed) return;
      details.hidden = true;
      panel.style.height = "";
      const originalHeight = panel.getBoundingClientRect().height;
      if (originalHeight > 0) panel.style.height = `${originalHeight}px`;
      details.hidden = false;
    };
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    void document.fonts?.ready.then(measure);
    return () => {
      disposed = true;
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
      panel.style.height = "";
    };
  }, [guide, locale, content]);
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
          {purpose || plan ? (
            <dl
              ref={purposeRef}
              className="standardDeckGuidePurpose"
              lang={locale}
            >
              {purpose && (
                <>
                  <dt>{purposeT("purpose")}</dt>
                  <dd>
                    {purpose.status === "inferred"
                      ? purposeT("proposal", {
                          name: purposeT(`classes.${purpose.primaryClass}`),
                        })
                      : purposeT(`classes.${purpose.primaryClass}`)}
                    {" · "}
                    {purposeT("notStrength")}
                  </dd>
                </>
              )}
              {plan && (
                <>
                  <dt>{planLabel()}</dt>
                  <dd>
                    {plan.identification === "open" && purposeT("plan.open")}
                    {plan.goals.map(({ goal, methods }) => (
                      <div key={goal}>
                        <strong>
                          {goal === "bad_publicity"
                            ? purposeT("plan.goals.bad_publicity", {
                                points: BAD_PUBLICITY_LOSS_THRESHOLD,
                              })
                            : purposeT(`plan.goals.${goal}`)}
                        </strong>
                        {" · "}
                        {methods
                          .map((method) => purposeT(`plan.methods.${method}`))
                          .join(" · ")}
                        {goal === "bad_publicity" &&
                          direct &&
                          keyCard &&
                          ` (${direct.copies} × ${displayText(keyCard.cardId, keyCard.title).title})`}
                      </div>
                    ))}
                  </dd>
                </>
              )}
              {purpose && (
                <>
                  {purpose.strategies.length > 0 && (
                    <>
                      <dt>{purposeT("strategy")}</dt>
                      <dd>
                        {purpose.strategies
                          .map((key) => purposeT(strategyMessages[key]))
                          .join(" · ")}
                      </dd>
                    </>
                  )}
                  <dt>{purposeT("difficulty")}</dt>
                  <dd>{purposeT(`difficulties.${purpose.difficulty}`)}</dd>
                  <dt>{purposeT("tempo")}</dt>
                  <dd>{purposeT(`tempos.${purpose.tempo}`)}</dd>
                </>
              )}
            </dl>
          ) : null}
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
