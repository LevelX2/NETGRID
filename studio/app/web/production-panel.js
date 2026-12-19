"use strict";
window.NetgridProductionPanel = {
  create(helpers, productionStageNames) {
    const {
      activityConfirmed,
      el,
      button,
      panel,
      canWrite,
      render,
      command,
      notice,
    } = helpers;
    let productionBusy = false;
    let productionDetails = false;
    function productionBar(s) {
      const live = activityConfirmed();
      const orders = s.basicDesignOrders.filter(
        (o) =>
          (o.purpose === "card_elaboration" || o.production) &&
          [
            "elaborating",
            "producing",
            "paused",
            "attention",
            "queued",
          ].includes(o.status),
      );
      if (
        live &&
        !orders.length &&
        !s.productionPaused &&
        !s.productionStall &&
        !s.sharedCheckFailures?.length
      )
        return null;
      const byRun = new Map(orders.map((o) => [o.runId, o]));
      const tasks = s.tasks.filter((t) => byRun.has(t.runId));
      const running = tasks.filter((t) => t.status === "running");
      const errors = tasks.filter((t) =>
        ["failed", "stale"].includes(t.status),
      );
      const waiting = tasks.filter(
        (t) => t.status === "queued" && (t.retryAt || t.conflictRetry),
      );
      const held = orders.filter(
        (o) =>
          o.status === "attention" ||
          o.returnToBasic ||
          o.needsIteration ||
          o.needsElaboration ||
          errors.some((t) => t.runId === o.runId),
      );
      const paused = orders.filter(
        (o) => o.status === "paused" && !held.includes(o),
      );
      const activeRuns = new Set(running.map((t) => t.runId));
      const retryRuns = new Set(waiting.map((t) => t.runId));
      const queued = orders.filter(
        (o) =>
          !held.includes(o) &&
          o.status !== "paused" &&
          !activeRuns.has(o.runId) &&
          !retryRuns.has(o.runId),
      );
      const model = (t) => {
        const observed = t.execution?.observed;
        const config = observed || t.execution?.requested;
        return config
          ? (observed ? "bestätigt" : "angefordert") +
              " · " +
              config.model +
              " · " +
              config.reasoningEffort
          : "Modell nicht belegt";
      };
      const row = (t) => {
        const order = byRun.get(t.runId);
        const stage =
          productionStageNames[t.basicDesign?.productionStage] || t.roleId;
        const slot =
          t.basicDesign?.productionStage === "implementation" &&
          order.production?.workerSlot;
        return el(
          "li",
          "",
          order.title +
            " · " +
            stage +
            (slot ? " · Worker " + slot : "") +
            " · " +
            (t.error?.code ||
              (t.status === "queued"
                ? t.retryAt && t.retryAt > Date.parse(s.serverTime)
                  ? "Modell ausgelastet · Wiederholung ab " +
                    new Date(t.retryAt).toLocaleTimeString("de-DE")
                  : t.checkRepair
                    ? "Prüffehler zur Korrektur"
                    : t.conflictRetry
                      ? "Konflikt zur Klärung"
                      : "Wiederholung eingeplant"
                : model(t))),
        );
      };
      const toggle = async (pause) => {
        if (productionBusy) return;
        productionBusy = true;
        render();
        try {
          await command(pause ? "pause_production" : "resume_production", {
            expectedProductionHash: s.productionControlHash,
          });
          notice(
            pause
              ? "Neue Produktionsschritte gesperrt."
              : "Produktion freigegeben. Fehler bleiben zur Einzelprüfung gesperrt.",
          );
        } catch (error) {
          helpers.showError(error.message);
        } finally {
          productionBusy = false;
          render();
        }
      };
      const recent = tasks
        .filter(
          (t) =>
            t.status === "accepted" &&
            t.basicDesign?.kind === "production" &&
            t.execution?.observed,
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 5);
      const workers = s.productionWorkerModels;
      const details = productionDetails
        ? el(
            "div",
            "stack",
            el(
              "strong",
              "",
              (live ? "Laufende Schritte · " : "Zuletzt aktive Schritte · ") +
                running.length,
            ),
            running.length ? el("ul", "", running.map(row)) : null,
            el("strong", "", "Wartende Karten · " + queued.length),
            queued.length
              ? el(
                  "ul",
                  "",
                  queued.map((o) => el("li", "", o.title)),
                )
              : null,
            el("strong", "", "Wiederholungen · " + waiting.length),
            waiting.length ? el("ul", "", waiting.map(row)) : null,
            el("strong", "", "Blockierte Karten · " + held.length),
            held.length
              ? el(
                  "ul",
                  "",
                  held.map((o) =>
                    el(
                      "li",
                      "",
                      o.title +
                        " · " +
                        (errors.find((t) => t.runId === o.runId)?.error?.code ||
                          o.reason ||
                          "Prüfung erforderlich"),
                    ),
                  ),
                )
              : null,
            workers.length
              ? el("strong", "", "Zuletzt bestätigtes Modell je Code-Worker")
              : null,
            workers.length
              ? el(
                  "ul",
                  "",
                  workers.map((w) =>
                    el(
                      "li",
                      "",
                      "Worker " +
                        w.slot +
                        " · " +
                        w.observed.model +
                        " · " +
                        w.observed.reasoningEffort +
                        " · " +
                        new Date(w.at).toLocaleString("de-DE"),
                    ),
                  ),
                )
              : null,
            recent.length
              ? el("strong", "", "Zuletzt bestätigte Modelle offener Karten")
              : null,
            recent.length ? el("ul", "", recent.map(row)) : null,
            el(
              "small",
              "",
              "Stand " + new Date(s.serverTime).toLocaleTimeString("de-DE"),
            ),
          )
        : null;
      return panel(
        s.productionPaused ? "Produktionspause" : "Produktionssteuerung",
        el(
          "div",
          "panel-body stack",
          el(
            "div",
            "button-row",
            button(
              "Produktion pausieren",
              () => toggle(true),
              "button button-subtle",
              productionBusy || !canWrite() || !!s.productionPaused,
            ),
            button(
              "Produktion fortsetzen",
              () => toggle(false),
              "button button-primary",
              productionBusy ||
                !canWrite() ||
                running.length > 0 ||
                (!s.productionPaused && !paused.length),
            ),
            button("Produktionsstatus prüfen", async () => {
              productionDetails = true;
              await helpers.refresh();
              render();
            }),
            productionDetails
              ? button("Details schließen", () => {
                  productionDetails = false;
                  render();
                })
              : null,
          ),
          el(
            "div",
            "info-line",
            (live ? running.length + " aktiv" : "Workeraktivität unbestätigt") +
              " · " +
              queued.length +
              " wartend · " +
              paused.length +
              " pausiert · " +
              held.length +
              " blockiert · " +
              waiting.length +
              " Wiederholungen",
          ),
          el(
            "p",
            "",
            !live
              ? "Gespeicherter Stand. Die Produktionssteuerung ist bis zur Wiederverbindung gesperrt."
              : s.productionPaused
                ? running.length
                  ? "Pause angefordert. Laufende Schritte dürfen fertig werden. Neue Schritte und Wiederholungen sind gesperrt."
                  : "Produktion angehalten. Es laufen keine Produktionsschritte."
                : "Pausieren lässt laufende Schritte fertig werden. Fortsetzen startet alle fortsetzbaren Karten aller Sets. Fehler bleiben zur Einzelprüfung gesperrt.",
          ),
          live && s.productionStall
            ? el("p", "form-error", s.productionStall)
            : null,
          details,
        ),
      );
    }

    return productionBar;
  },
};
