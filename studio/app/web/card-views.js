"use strict";
window.NetgridCardViews = {
  create({
    studioState,
    el,
    taskNames,
    button,
    navigate,
    panel,
    empty,
    statusBadge,
    badge,
    verdictNames,
    date,
    findingNode,
    showTaskDetail,
    sectionHeading,
    showCommentDialog,
    canWrite,
    showTaskDialog,
    canEnqueue,
    role,
    metric,
    eventList,
    recentEvents,
    taskList,
    definitions,
    groupLabel,
    num,
    cardResources,
    simpleCommand,
    proposedCards,
    activityConfirmed,
    activeTasks,
    runReasonView,
    roleLabel,
    cardLabel,
    loadCardResources,
    select,
    input,
    formDialog,
    field,
    command,
    dialog,
    basicDesignUI,
    refresh,
    render,
    filterField,
  }) {
    let cardSearch = "";

    let cardSide = "all";

    let cardType = "all";

    let cardSet = "all";

    function setReviewTasks() {
      return studioState.snapshot.tasks.filter(
        (task) => task.roleId === "set-reviewer" && task.cardId === null,
      );
    }

    function setSummary() {
      const tasks = setReviewTasks();
      const latest = tasks.at(-1);
      const brief = studioState.snapshot.setBrief;
      return el(
        "section",
        "set-summary",
        el(
          "div",
          "",
          el("p", "eyebrow", "Gemeinsame Setlinie"),
          el("h2", "", brief ? brief.title : "Setbrief noch nicht übermittelt"),
          el(
            "p",
            "text-small text-muted",
            latest
              ? `Globale Setprüfung: ${taskNames[latest.status] || latest.status}. Einzelreviews werden im Gesamtzusammenhang beurteilt.`
              : "Eine unabhängige globale Prüfung des Sets liegt noch nicht vor.",
          ),
        ),
        button(
          "Setlinie öffnen",
          () => navigate("setline"),
          "button button-subtle",
        ),
      );
    }

    function sharedRulesPanel() {
      const revision = studioState.snapshot.setProject?.artifacts.find(
        (entry) => entry.content.kind === "set_rules",
      );
      if (!revision) return null;
      const body = el("div", "panel-body");
      for (const [locale, label] of [
        ["de", "Deutsch"],
        ["en", "English"],
      ]) {
        const text = revision.content.texts[locale];
        const details = el(
          "details",
          "result-section",
          el("summary", "", `${label} · ${text.title}`),
          text.subtitle === null ? null : el("p", "", text.subtitle),
          el("pre", "source-text", text.rulesText),
        );
        details.open = locale === "de";
        body.append(details);
      }
      body.append(
        el("p", "text-small text-muted", `Bezugsfassung ${revision.hash}`),
      );
      return panel(
        "Gemeinsame Setregeln",
        body,
        "Übernommener Regelentwurf · Umsetzung und Spieltests haben eigene Nachweise",
      );
    }

    function setlineView() {
      const brief = studioState.snapshot.setBrief;
      if (
        !brief ||
        typeof brief.body !== "string" ||
        typeof brief.hash !== "string"
      ) {
        return el(
          "section",
          "panel",
          empty(
            "Setbrief nicht verfügbar",
            "Der Controller hat keinen vollständigen gebundenen Setbrief übermittelt. Die globale Setlinie kann mit diesem Datenstand nicht angezeigt werden.",
          ),
        );
      }
      const tasks = setReviewTasks();
      const latestTask = tasks.at(-1);
      const latestResultTask = tasks
        .filter((task) => task.result !== null)
        .at(-1);
      const corpus = studioState.snapshot.cards.filter(
        (item) => item.side === "corp",
      ).length;
      const runners = studioState.snapshot.cards.filter(
        (item) => item.side === "runner",
      ).length;
      const groups = new Set(
        studioState.snapshot.cards.map((item) => item.group),
      );
      const globalComments = studioState.snapshot.events.filter(
        (event) => event.type === "user.comment" && event.cardId === null,
      );
      const briefBody = el(
        "div",
        "panel-body",
        el("pre", "source-text", brief.body),
        el(
          "div",
          "source-binding",
          el("p", "", brief.sourcePath),
          el("p", "mono", `Setbrief ${brief.hash}`),
        ),
      );
      const reviewBody = el("div", "panel-body");
      if (latestTask)
        reviewBody.append(
          el(
            "div",
            "badges",
            statusBadge(latestTask.status),
            badge("Unabhängige Gesamtprüfung"),
          ),
        );
      if (latestResultTask) {
        const result = latestResultTask.result;
        reviewBody.append(
          el("p", "result-summary", result.summary),
          el(
            "div",
            "badges",
            statusBadge(result.verdict, verdictNames),
            statusBadge(latestResultTask.status),
          ),
          el(
            "p",
            "task-subtitle",
            `Ergebnisstand ${date(latestResultTask.updatedAt)}`,
          ),
        );
        if (result.findings.length)
          reviewBody.append(
            el(
              "div",
              "result-section findings",
              result.findings.map((finding) =>
                findingNode(finding, latestResultTask),
              ),
            ),
          );
        if (result.proposal)
          reviewBody.append(
            el(
              "div",
              "result-section",
              el("h3", "", "Vorschlag zur Setlinie"),
              el(
                "div",
                "result-proposal",
                el("h4", "", result.proposal.title),
                el("pre", "source-text", result.proposal.body),
                el("p", "", result.proposal.rationale),
              ),
            ),
          );
        reviewBody.append(
          el(
            "div",
            "result-section",
            el("h3", "", "Nächster Schritt"),
            el("p", "", result.nextStep),
          ),
          el(
            "div",
            "section-gap",
            button(
              "Prüfauftrag öffnen",
              () => showTaskDetail(latestResultTask.id),
              "button button-subtle",
            ),
          ),
        );
      } else {
        reviewBody.append(
          empty(
            "Gesamtprüfung noch offen",
            latestTask
              ? "Der globale Prüfauftrag ist eingeplant oder noch in Bearbeitung. Ein vollständiges Ergebnis liegt noch nicht vor."
              : "Die unabhängige Setprüfung beurteilt die gemeinsame Mechanik, Überschneidungen, Gegenspiel und die gesamte Merklast.",
          ),
        );
      }
      return el(
        "div",
        "",
        sectionHeading(
          brief.title,
          "Der gemeinsame Rahmen für alle Karten und Rollen.",
          el(
            "div",
            "button-row",
            button(
              "Setweiter Kommentar",
              () => showCommentDialog(null, "Setweiter Kommentar", brief.title),
              "button button-subtle",
              !canWrite() || !studioState.snapshot.run,
            ),
            button(
              "Setprüfung beauftragen",
              () => showTaskDialog(null, "set-reviewer"),
              "button button-primary",
              !canEnqueue() || !role("set-reviewer")?.executable,
            ),
          ),
        ),
        setProjectPanel(false),
        sharedRulesPanel(),
        el(
          "div",
          "metric-grid",
          metric(
            studioState.snapshot.setProject
              ? "Importierte Anregungsquellen"
              : "Kandidaten im Set",
            studioState.snapshot.cards.length,
            "Aktueller importierter Entwurfsbestand",
          ),
          metric(
            studioState.snapshot.setProject ? "Korp-Quellen" : "Korp-Karten",
            corpus,
            "Importierter Entwurfsbestand der Korp",
          ),
          metric(
            studioState.snapshot.setProject
              ? "Runner-Quellen"
              : "Runner-Karten",
            runners,
            "Importierter Entwurfsbestand des Runners",
          ),
          metric(
            "Kandidatengruppen",
            groups.size,
            "Pilot sowie Redline / Override",
          ),
        ),
        el(
          "div",
          "two-columns",
          el(
            "div",
            "stack",
            panel(
              "Gemeinsamer Setbrief",
              briefBody,
              "Ziele, Grenzen und übergreifende Gestaltungsregeln",
            ),
            panel(
              "Setweite Kommentare",
              eventList(recentEvents(globalComments, 12)),
              "Gespeicherte Anmerkungen · neueste zuerst",
            ),
          ),
          el(
            "div",
            "stack",
            panel(
              "Jüngste globale Setprüfung",
              reviewBody,
              "Einwände und Empfehlungen zum Zusammenhang aller Karten",
            ),
            panel(
              "Aufträge zur Gesamtprüfung",
              tasks.length
                ? taskList([...tasks].reverse())
                : empty(
                    "Noch kein globaler Prüfauftrag",
                    "Die vorbereitete Prüfrunde enthält eine unabhängige Setprüfung.",
                  ),
              "Aufgaben und ihre Ergebnisstände",
              button(
                "Auftragsübersicht",
                () => navigate("team"),
                "button button-small button-subtle",
              ),
            ),
            panel(
              "Zusammensetzung",
              el(
                "div",
                "panel-body",
                definitions(
                  [...groups].map((group) => [
                    groupLabel(group),
                    `${num(studioState.snapshot.cards.filter((item) => item.group === group).length)} Kandidaten`,
                  ]),
                ),
              ),
              "Vorhandene redaktionelle Kandidatengruppen",
            ),
          ),
        ),
        el(
          "p",
          "info-line",
          "Ein plausibler Einzelentwurf genügt für die Setabnahme nicht. Die globale Prüfung untersucht gemeinsame Entscheidungen, Dopplungen, Gegenmittel und Komplexität; Spieltests und menschliche Rückmeldung bleiben eigene Nachweise.",
        ),
      );
    }

    const projectStatusNames = {
      active: "In Arbeit",
      paused: "Pausiert",
      attention: "Klärung erforderlich",
      design_ready: "Theorieentwurf prüfbereit",
      cancelled: "Gestoppt",
    };

    const projectActionNames = {
      structure: "Setgerüst entwickeln",
      planning: "Nächste Arbeit planen",
      work: "Karten entwickeln und prüfen",
      final_review: "Gesamten Entwurf prüfen",
    };

    const designTypeNames = {
      agenda: "Agenda",
      ice: "ICE",
      asset: "Node",
      upgrade: "Upgrade",
      operation: "Operation",
      program: "Programm",
      hardware: "Hardware",
      resource: "Ressource",
      event: "Prep",
    };

    const rarityNames = {
      common: "Common",
      uncommon: "Uncommon",
      rare: "Rare",
    };

    function normalCardAvailability() {
      const resource = cardResources.implementations;
      if (resource.error) return "Normale Verfügbarkeit nicht prüfbar";
      if (!resource.data) return "Normale Karten werden gelesen";
      return `${num(resource.data.records.length)} normal verfügbar`;
    }

    function setProjectPanel(compact) {
      if (!Object.hasOwn(studioState.snapshot, "setProject"))
        return panel(
          "Dauerhafter Setauftrag",
          empty(
            "Status nicht verfügbar",
            "Der Controller hat keinen Setauftragsstatus übermittelt. Projektbefehle sind mit diesem Stand gesperrt.",
          ),
        );
      const current = studioState.snapshot.setProject;
      if (!current) {
        const available = projectMacroRuns();
        return panel(
          "Dauerhafter Setauftrag",
          empty(
            "Noch kein Setauftrag angelegt",
            "Ein Setauftrag verbindet das geprüfte Gerüst, Kartenfassungen und aufeinanderfolgende Arbeitsrunden.",
            button(
              "Setauftrag anlegen",
              showProjectDialog,
              "button button-primary",
              !canWrite() || available.length === 0,
            ),
          ),
          "Vom gemeinsamen Gerüst zum vollständigen Entwurf",
        );
      }
      const controls = el("div", "button-row");
      if (["paused", "attention"].includes(current.status))
        controls.append(
          button(
            "Setauftrag fortsetzen",
            () => simpleCommand("start_project", {}, "Setauftrag fortgesetzt."),
            "button button-primary",
            !canWrite() ||
              !!studioState.snapshot.basicDesign ||
              studioState.snapshot.runOwnedByDesign ||
              current.runId !== studioState.snapshot.run?.id,
          ),
        );
      if (current.status === "active")
        controls.append(
          button(
            "Setauftrag pausieren",
            () =>
              simpleCommand(
                "pause_project",
                { reason: "Über den Leitstand pausiert." },
                "Neue Projektarbeit pausiert; laufende Aufrufe dürfen abschließen.",
              ),
            "button button-subtle",
            !canWrite(),
          ),
        );
      if (!["cancelled", "design_ready"].includes(current.status))
        controls.append(
          button(
            "Setauftrag stoppen",
            () =>
              simpleCommand(
                "cancel_project",
                { reason: "Über den Leitstand gestoppt." },
                "Setauftrag gestoppt; übernommene Entwürfe bleiben erhalten.",
              ),
            "button button-subtle",
            !canWrite() ||
              studioState.snapshot.runOwnedByDesign ||
              current.runId !== studioState.snapshot.run?.id,
          ),
        );
      const body = el(
        "div",
        "panel-body",
        el(
          "div",
          "badges",
          badge(
            projectStatusNames[current.status] || current.status,
            current.status === "active"
              ? "blue"
              : current.status === "attention"
                ? "red"
                : "neutral",
          ),
          badge(`Setfassung ${num(current.project.setRevision)}`),
        ),
        el("h3", "section-gap", current.project.title.de),
        el("p", "text-small text-muted", current.project.title.en),
        definitions([
          [
            "Aktueller Schritt",
            projectActionNames[current.action] || current.action,
          ],
          [
            "Übernommene Karten",
            current.counts.slots === 0
              ? "Setgerüst noch offen"
              : `${num(current.counts.cards)} von ${num(current.counts.slots)} geplanten Plätzen`,
          ],
          ["Im normalen Kartenpool", normalCardAvailability()],
          ["Offene Befunde", num(current.counts.open)],
          [
            "Aktuelle Vorschläge",
            proposedCards().error
              ? "Nicht prüfbar – Diagnose unter Karten"
              : num(proposedCards().cards.length),
          ],
          [
            "Gleichzeitig erlaubt",
            `Bis zu ${num(studioState.snapshot.run?.limits.concurrency ?? 0)}`,
          ],
          [
            activityConfirmed() ? "Aktuell aktiv" : "Zuletzt aktiv",
            num(activeTasks().length),
          ],
        ]),
        current.reason &&
          !(
            studioState.currentView === "overview" &&
            current.reason === studioState.snapshot.run?.reason
          )
          ? runReasonView(current.reason)
          : null,
        el(
          "p",
          "info-line",
          current.counts.cards > 0
            ? "Diese Fassungen sind als Designentwurf übernommen. Spielbarkeit, Balance und Illustrationen benötigen eigene Nachweise."
            : "Noch keine Kartenfassung wurde in den Setentwurf übernommen. Vorgelegte Vorschläge, normale Umsetzungen und gespielte Partien haben einen eigenen Stand.",
        ),
        controls,
        el(
          "p",
          "info-line",
          "Das Team plant Aufgaben und unabhängige Abnahmen selbst. Einzelne manuelle Aufträge und Annahmen stehen innerhalb dieses Setauftrags nicht zur Verfügung.",
        ),
      );
      if (studioState.currentView === "setline") {
        const issueBody = el(
          "div",
          "result-section",
          el("h3", "", "Fachliche Befunde"),
        );
        if (!Array.isArray(current.issues))
          issueBody.append(
            el(
              "p",
              "form-error",
              "Der Controller hat keine prüfbare Befundliste übermittelt.",
            ),
          );
        else if (!current.issues.length)
          issueBody.append(
            el(
              "p",
              "text-small text-muted",
              "Keine fachlichen Befunde gespeichert.",
            ),
          );
        else
          for (const issue of [...current.issues].sort(
            (a, b) => Number(b.open) - Number(a.open),
          )) {
            issueBody.append(
              el(
                "details",
                "result-section",
                el(
                  "summary",
                  "",
                  `${issue.open ? "Offen" : "Gelöst"} · ${roleLabel(issue.roleId)} · ${issue.message.split("\n")[0].slice(0, 140)}`,
                ),
                el("pre", "source-text", issue.message),
                issue.targets.length
                  ? el(
                      "p",
                      "text-small text-muted",
                      issue.targets.map(cardLabel).join(" · "),
                    )
                  : el(
                      "p",
                      "text-small text-muted",
                      "Gilt für den gemeinsamen Setstand.",
                    ),
                issue.resolution?.evidence
                  ? el(
                      "p",
                      "info-line",
                      `Lösungsnachweis: ${issue.resolution.evidence}`,
                    )
                  : null,
              ),
            );
          }
        body.append(issueBody);
      }
      if (compact)
        body.append(
          button(
            "Kartenpool öffnen",
            () => navigate("cards"),
            "button button-subtle",
          ),
        );
      else {
        body.append(el("p", "section-gap", current.project.goal));
        const skeleton = current.artifacts.find(
          (revision) => revision.content.kind === "set_skeleton",
        )?.content;
        if (skeleton) {
          const slots = skeleton.slots.filter(
            (slot) => slot.state === "active",
          );
          const cards = new Map(
            current.artifacts
              .filter((revision) => revision.content.kind === "card")
              .map((revision) => [revision.content.slotId, revision]),
          );
          const grid = el("div", "card-grid section-gap");
          for (const slot of slots) {
            const revision = cards.get(slot.id);
            const tile = button(
              revision ? revision.content.texts.de.title : slot.function,
              () => showProjectCard(slot, revision),
              "card-tile",
            );
            tile.replaceChildren(
              projectCardBanner(slot),
              el(
                "div",
                "card-tile-body",
                el(
                  "h3",
                  "",
                  revision ? revision.content.texts.de.title : slot.function,
                ),
                el(
                  "p",
                  "card-tile-subtitle",
                  `${designTypeNames[slot.cardType]} · ${rarityNames[slot.rarity]}`,
                ),
                badge(
                  revision ? "Als Entwurf übernommen" : "Entwurf offen",
                  revision ? "green" : "neutral",
                ),
                cardStages(`card:${slot.id}`, revision, "accepted"),
              ),
            );
            tile.dataset.side = slot.side;
            grid.append(tile);
          }
          body.append(grid);
        }
      }
      return panel(
        "Dauerhafter Setauftrag",
        body,
        "Ein gemeinsamer Entwurfsbestand über mehrere Arbeitsrunden",
      );
    }

    function projectMacroRuns() {
      return [
        studioState.snapshot.run,
        ...studioState.snapshot.previousRuns.slice().reverse(),
      ].filter((run) => run?.status === "review_ready");
    }

    function cardStages(cardId, revision, kind) {
      const node = el("ul", "card-stages");
      const line = (text, tone = "") => node.append(el("li", tone, text));
      line(
        kind === "source"
          ? "Vorentwurf · importierte Anregung"
          : revision
            ? "Entwurf vorhanden"
            : "Entwurf offen",
      );
      const hash = revision?.hash;
      const proposalSource = cardResources.proposals.data;
      const current = studioState.snapshot.setProject;
      const slotHash =
        current &&
        proposalSource?.projectId === current.project.id &&
        proposalSource.runId === current.runId &&
        proposalSource.setRevision === current.project.setRevision
          ? proposalSource.slotHashes?.[cardId]
          : null;
      const reviews =
        hash && slotHash
          ? proposalSource.reviewTasks.filter(
              (task) =>
                task.roleId === "rules-editor" &&
                task.workflow?.projectId ===
                  studioState.snapshot.setProject?.project.id &&
                task.workflow.targetIds.includes(cardId) &&
                task.workflow.reviewedRevisionHashes.includes(hash) &&
                task.workflow.reviewedSlotHashes[cardId] === slotHash &&
                task.status === "accepted" &&
                task.acceptance?.decision === "accept" &&
                task.acceptance.reviewerSessionId !== task.sessionId &&
                task.acceptance.reviewerRoleId !== task.roleId,
            )
          : [];
      const returned = reviews.some(
        (task) => task.result?.verdict === "revise",
      );
      const report = reviews.some((task) => task.result?.verdict === "pass");
      line(
        returned
          ? "Regelprüfung: Überarbeitung verlangt"
          : report
            ? "Regelprüfung: aktuelle Fassung geprüft"
            : "Regelprüfung: noch kein aktueller Nachweis",
        returned ? "text-warning" : "",
      );
      const implementation = cardResources.implementations.data?.records.find(
        (record) => record.cardId === cardId,
      );
      if (cardResources.implementations.error)
        line("Normale Umsetzung nicht prüfbar", "text-warning");
      else if (implementation)
        line(
          implementation.artifactHash === hash &&
            implementation.matchesPrintedDraft
            ? "Im normalen Set verfügbar"
            : "Im normalen Set vorhanden · andere Entwurfsfassung",
        );
      else line("Normale Umsetzung: noch nicht vorhanden");
      if (cardResources.evidence.error)
        line("Prüf-/Spielnachweise nicht prüfbar", "text-warning");
      else {
        const records = cardResources.evidence.data.records.filter(
          (r) => r.cardId === cardId,
        );
        const evidence =
          records.find((r) => r.artifactHash === hash) || records[0];
        if (evidence) {
          const prefix =
            evidence.artifactHash === hash
              ? "Teststand: "
              : "Frühere Fassung: ";
          line(prefix + "Nachweise einer Testumsetzung vorhanden");
          for (const [kind, label] of [
            ["engine", "Engine-Prüfungen"],
            ["ai", "KI-Prüfungen"],
          ]) {
            const count = evidence.checks
              .filter((check) => check.kind === kind)
              .reduce((total, check) => total + check.count, 0);
            line(
              prefix +
                label +
                (count ? `: ${num(count)} bestanden` : ": noch kein Nachweis"),
            );
          }
          line(
            prefix +
              (evidence.games
                ? "Erste Spieltests abgeschlossen · keine Balancefreigabe"
                : "Partien: noch kein Nachweis"),
          );
        } else {
          line("Technische Prüfungen: noch kein gebundener Nachweis");
          line("Erste Spieltests: noch kein Nachweis");
        }
      }
      if (cardResources.artworks.error)
        line("Bildnachweise nicht prüfbar", "text-warning");
      else {
        const assets = cardResources.artworks.data.assets.filter(
          (a) => a.cardId === cardId,
        );
        line(
          assets.length
            ? assets.some((a) => a.artifactHash === hash)
              ? "Bildentwurf vorhanden · Auswahl offen"
              : "Bildentwurf vorhanden · Motivprüfung offen"
            : "Bildentwurf: noch nicht vorhanden",
        );
      }
      const adopted =
        revision &&
        studioState.snapshot.setProject?.artifacts.some(
          (r) => r.id === revision.id && r.hash === revision.hash,
        );
      line(
        adopted
          ? "Kanonisch als Setentwurf übernommen"
          : "Noch nicht kanonisch ins Set übernommen",
      );
      return node;
    }

    async function showCardResources(
      body,
      artworkArea,
      slot,
      revision,
      context,
    ) {
      await loadCardResources();
      if (!body.isConnected) return;
      const cardId = `card:${slot.id}`;
      const previewSection = el(
        "section",
        "result-section card-previews",
        el("h3", "", "Vollständige Kartenproben · DE / EN"),
        el(
          "p",
          "info-line",
          "Vorhandene Typvorlagen im Format 63 × 88 mm. Bild und vollständiger Regeltext im Kartenkontext; zum Vergrößern die Karte öffnen.",
        ),
      );
      if (cardResources.previews.error)
        previewSection.append(
          el("p", "form-error", cardResources.previews.error),
        );
      else {
        const previews = cardResources.previews.data.records
          .filter((record) => record.cardId === cardId)
          .sort((a, b) => a.locale.localeCompare(b.locale));
        if (!previews.length)
          previewSection.append(
            el(
              "p",
              "info-line",
              "Für diese Karte sind noch keine vollständigen Kartenproben gerendert.",
            ),
          );
        const grid = el("div", "card-preview-grid");
        for (const preview of previews) {
          const exact = preview.artifactHash === revision?.hash;
          const image = el("img", "card-preview-image");
          image.alt = `${preview.title} – vollständige ${preview.locale === "de" ? "deutsche" : "englische"} Kartenprobe`;
          image.loading = "lazy";
          image.decoding = "async";
          image.src = preview.imageUrl;
          image.addEventListener("error", () =>
            image.replaceWith(
              el(
                "p",
                "form-error",
                "Gebundene Kartenprobe konnte nicht geladen werden. Probenstand prüfen.",
              ),
            ),
          );
          const link = el("a", "card-preview-link", image);
          link.href = preview.imageUrl;
          link.target = "_blank";
          link.rel = "noopener";
          link.setAttribute(
            "aria-label",
            `${preview.title} (${preview.locale.toUpperCase()}) in voller Größe öffnen`,
          );
          grid.append(
            el(
              "figure",
              "artwork-figure",
              link,
              el(
                "figcaption",
                "",
                badge(preview.locale === "de" ? "Deutsch" : "English", "blue"),
                el(
                  "p",
                  exact ? "text-small text-muted" : "review-note",
                  exact
                    ? "Vollständiger Text dieser Entwurfsfassung."
                    : "Probe einer anderen Entwurfsfassung; aktueller Textabgleich offen.",
                ),
                el(
                  "p",
                  preview.layout.belowProfileMinimum
                    ? "review-note"
                    : "text-small text-muted",
                  preview.layout.belowProfileMinimum
                    ? `Kompaktsatz mit ${preview.layout.printedFontPt.toLocaleString("de-DE", { maximumFractionDigits: 1 })} pt. Unter dem bisherigen Vorlagenminimum; Lesbarkeit bei Kartengröße noch zu überarbeiten.`
                    : "Regeltext passt innerhalb der bisherigen Schriftgrößen der Typvorlage. Bild- und Satzprobe, keine endgültige Druckfassung.",
                ),
              ),
            ),
          );
        }
        previewSection.append(grid);
      }
      body.prepend(previewSection);
      artworkArea.replaceChildren(el("h3", "", "Bildentwürfe"));
      if (cardResources.artworks.error)
        artworkArea.append(el("p", "form-error", cardResources.artworks.error));
      else {
        const assets = cardResources.artworks.data.assets.filter(
          (a) => a.cardId === cardId,
        );
        if (!assets.length)
          artworkArea.append(
            el(
              "p",
              "info-line",
              "Für diese Karte ist noch kein Bildentwurf im Manifest enthalten.",
            ),
          );
        const grid = el("div", "card-artwork-grid");
        for (const asset of assets) {
          const image = el("img", "card-artwork");
          image.alt = `${asset.title.de} – Bildentwurf`;
          image.loading = "lazy";
          image.decoding = "async";
          image.src = asset.imageUrl;
          image.addEventListener("error", () => {
            image.replaceWith(
              el(
                "p",
                "form-error",
                "Gebundenes PNG konnte nicht geladen oder geprüft werden. Bildquelle im Manifest prüfen.",
              ),
            );
          });
          grid.append(
            el(
              "figure",
              "artwork-figure",
              image,
              el(
                "figcaption",
                "",
                badge("Bildentwurf · nicht ausgewählt", "blue"),
                el("p", "", asset.brief),
                el(
                  "p",
                  "text-small text-muted",
                  asset.artifactHash === revision?.hash
                    ? "Motiv an diese Entwurfsfassung gebunden; keine endgültige Auswahl."
                    : "Motivprüfung für diese Kartenfassung offen. Das Bild ist an eine andere Entwurfsfassung gebunden.",
                ),
                el(
                  "code",
                  "artwork-binding",
                  `Bildquelle ${asset.artifactHash}`,
                ),
              ),
            ),
          );
        }
        artworkArea.append(grid);
      }
      if (context.kind === "tested") return;
      const normal = cardResources.implementations.data?.records.find(
        (record) => record.cardId === cardId,
      );
      const implementationSection = el(
        "section",
        "result-section",
        el("h3", "", "Normale Umsetzung"),
      );
      if (cardResources.implementations.error)
        implementationSection.append(
          el("p", "form-error", cardResources.implementations.error),
        );
      else if (normal)
        implementationSection.append(
          el(
            "p",
            "info-line",
            studioState.currentView === "archive"
              ? "Im Produktionsstand registriert"
              : "Im normalen Set verfügbar · Katalog, Deckbau und Spiel",
          ),
          definitions([
            ["Definition", String(normal.cardDefinitionId)],
            [
              "Entwurfsabgleich",
              normal.artifactHash === revision?.hash &&
              normal.matchesPrintedDraft
                ? "Deutsche und englische Texte sowie gedruckte Werte stimmen überein."
                : "Die normale Umsetzung und die angezeigte Entwurfsfassung weichen voneinander ab.",
            ],
          ]),
          el(
            "p",
            "info-line",
            "Codepräsenz ist kein Nachweis für bestandene Prüfungen oder gespielte Partien.",
          ),
        );
      else
        implementationSection.append(
          el("p", "info-line", "Noch keine normale Umsetzung registriert."),
        );
      body.append(implementationSection);
      const section = el(
        "section",
        "result-section experimental-evidence",
        el("h3", "", "Prüfungen und Spielnachweise"),
      );
      if (cardResources.evidence.error)
        section.append(el("p", "form-error", cardResources.evidence.error));
      else {
        const records = cardResources.evidence.data.records.filter(
          (r) => r.cardId === cardId,
        );
        if (!records.length)
          section.append(
            el(
              "p",
              "info-line",
              "Für diese Karte liegen hier noch keine gebundenen Prüfungs- oder Spielnachweise vor.",
            ),
          );
        for (const record of records) {
          const exact = record.artifactHash === revision?.hash;
          section.append(
            el(
              "p",
              exact ? "info-line" : "review-note",
              exact
                ? "Die Prüfungen und Partien beziehen sich auf diese Entwurfsfassung und den unten benannten Teststand."
                : "Nachweise einer früheren Entwurfsfassung. Sie gelten nicht pauschal für den aktuellen Vorschlag oder die übrigen Setkarten.",
            ),
            definitions([
              [
                "Nachgewiesene Testumsetzung",
                `Definition ${record.implementation.cardDefinitionId} · damaliger Testsetstand`,
              ],
              [
                "Technische Prüfungen",
                record.checks
                  .map(
                    (c) =>
                      `${c.kind === "engine" ? "Engine" : "KI"}: ${num(c.count)} bestanden`,
                  )
                  .join(" · "),
              ],
              ...(record.games
                ? [
                    [
                      "Erste Spieltests",
                      `${num(record.games.controlGames)} Kontroll- und ${num(record.games.candidateGames)} Kandidatenpartien abgeschlossen`,
                    ],
                    [
                      "Ergebnisse / Replay",
                      `${num(record.games.regularResults)} reguläre Ergebnisse · ${num(record.games.replayPassed)} geprüfte Replays · ${num(record.games.illegalActions)} illegale Aktionen`,
                    ],
                    ["Paarungen", record.games.pairingIds.join(" · ")],
                  ]
                : [
                    [
                      "Partien",
                      "Kein vollständiger Spielvergleich für diese Entwurfsfassung belegt.",
                    ],
                  ]),
              ["Gebundene Fassung", record.artifactHash],
            ]),
            el(
              "ul",
              "evidence-limitations",
              record.limitations.map((text) => el("li", "", text)),
            ),
            button(
              "Geprüfte Fassung ansehen",
              () =>
                showProjectCard(
                  slot,
                  {
                    content: record.content,
                    hash: record.artifactHash,
                    id: record.artifactRevisionId,
                    author: {
                      roleId: "Externer Pilotnachweis",
                      taskId: "Im Nachweis nicht enthalten",
                    },
                  },
                  { kind: "tested" },
                ),
              "button button-subtle",
            ),
          );
        }
      }
      body.append(section);
    }

    function showProjectDialog() {
      const available = projectMacroRuns();
      const source = select(
        available.map((run) => [run.id, run.name]),
        available[0]?.id,
      );
      const titleDe = input(
        "text",
        "Deutscher Arbeitstitel",
        "Wartungsfenster",
      );
      const titleEn = input(
        "text",
        "Englischer Arbeitstitel",
        "Maintenance Window",
      );
      const goal = el("textarea");
      goal.value =
        "Entwickle aus dem geprüften Gerüst einen vollständigen zweisprachigen Setentwurf gemäß Setbrief und geltenden Designvorgaben, mit unabhängigen Prüfungen und begründeten Überarbeitungen.";
      titleDe.required = true;
      titleEn.required = true;
      goal.required = true;
      formDialog(
        "Dauerhaften Setauftrag anlegen",
        "Der Controller prüft die unabhängige Annahme der gewählten Gerüstrunde und übernimmt auch ihre offenen Befunde als Pflichtarbeit. Nach dem Anlegen lässt sich der Setauftrag starten; die einzelnen Arbeitsrunden plant das Team selbst.",
        el(
          "div",
          "form-grid",
          field("Vorgelegte Gerüstrunde", source),
          field("Deutscher Titel", titleDe),
          field("Englischer Titel", titleEn),
          field("Arbeitsziel", goal),
        ),
        "Setauftrag anlegen",
        () =>
          command("create_project", {
            macroRunId: source.value,
            title: { de: titleDe.value, en: titleEn.value },
            goal: goal.value,
            concurrency: 3,
          }),
        true,
      );
    }

    function projectCardDisplayId(
      slot,
      project = studioState.snapshot.setProject,
    ) {
      const slots = project?.artifacts.find(
        (revision) => revision.content.kind === "set_skeleton",
      )?.content.slots;
      if (!slots)
        throw new Error("Kartenkennungen benötigen das gebundene Setgerüst.");
      const numbered = slots.flatMap((entry) => {
        const match = /^(.+)-([cr])(\d+)$/.exec(entry.id);
        return match ? [{ entry, match }] : [];
      });
      // Sets without an authored numbering scheme retain their own identifiers.
      if (!numbered.length) return slot.id;
      const prefix = numbered[0].match[1];
      const next = { corp: 0, runner: 0 };
      const labels = new Map();
      for (const { entry, match } of numbered) {
        if (
          match[1] !== prefix ||
          match[2] !== (entry.side === "corp" ? "c" : "r")
        )
          throw new Error(
            "Das Setgerüst enthält widersprüchliche Kartenkennungen.",
          );
        next[entry.side] = Math.max(next[entry.side], Number(match[3]));
        labels.set(entry.id, entry.id);
      }
      // New slots are appended by the controller. Retired slots reserve their number.
      for (const entry of slots) {
        if (labels.has(entry.id)) continue;
        const number = String(++next[entry.side]).padStart(2, "0");
        labels.set(
          entry.id,
          `${prefix}-${entry.side === "corp" ? "c" : "r"}${number}`,
        );
      }
      const label = labels.get(slot.id);
      if (!label)
        throw new Error(
          "Die Karte ist nicht an das aktuelle Setgerüst gebunden.",
        );
      return label;
    }

    function projectCardBanner(
      slot,
      project = studioState.snapshot.setProject,
      printedNumber,
    ) {
      const identifier = el(
        "span",
        "card-id",
        printedNumber === undefined
          ? projectCardDisplayId(slot, project)
          : printedNumber,
      );
      identifier.title = `Interne Studio-ID: ${slot.id}`;
      return el(
        "div",
        "card-tile-banner",
        identifier,
        el("span", "card-side", slot.side === "corp" ? "KORP" : "RUNNER"),
      );
    }

    function showProjectCard(slot, revision, context = { kind: "accepted" }) {
      const content = revision?.content;
      const displayId =
        context.kind === "tested"
          ? slot.id
          : context.kind === "pool"
            ? context.collectorNumber
            : projectCardDisplayId(slot);
      const node = dialog(
        `${context.kind === "tested" ? "Geprüfte Fassung · " : context.kind === "proposal" ? "Vorschlag · " : ""}${content ? content.texts.de.title : slot.id}`,
        true,
      );
      const body = el(
        "div",
        "dialog-body",
        el(
          "div",
          "badges",
          badge((content?.side || slot.side) === "corp" ? "Korp" : "Runner"),
          badge(designTypeNames[content?.cardType || slot.cardType]),
          context.kind === "tested" ? null : badge(rarityNames[slot.rarity]),
        ),
        definitions([
          ["Kartenkennung", displayId],
          ...(displayId === slot.id ? [] : [["Interne Studio-ID", slot.id]]),
        ]),
        context.kind === "tested"
          ? el(
              "p",
              "info-line",
              "Vollständiger Kartensnapshot aus dem Nachweis; aktuelle Slotfunktion und Rarität werden nicht auf diese Fassung übertragen.",
            )
          : definitions([
              ["Funktion im Set", slot.function],
              ["Komplexitätsziel", slot.complexityTarget],
            ]),
      );
      if (context.kind !== "tested" && slot.deckIdeas.length)
        body.append(
          el("h3", "section-gap", "Deckideen"),
          el("p", "", slot.deckIdeas.join(" · ")),
        );
      if (!content) {
        body.append(
          empty(
            "Kartenentwurf noch offen",
            "Der Platz ist im gemeinsamen Setgerüst vorgesehen. Eine Kartenfassung wurde noch nicht übernommen.",
          ),
        );
        const artworkArea = el(
          "div",
          "card-artwork-area section-gap",
          el("p", "info-line", "Kartenbilder werden geprüft …"),
        );
        body.append(artworkArea);
        void showCardResources(body, artworkArea, slot, revision, context);
      } else {
        const header = content.characteristics;
        const fields = [
          ["Installationskosten", "installCost"],
          ["Rezkosten", "rezCost"],
          ["Ausspielkosten", "playCost"],
          ["Trashkosten", "trashCost"],
          ["MU", "memoryCost"],
          ["Entwicklungsbedarf", "advancementRequirement"],
          ["Agendapunkte", "agendaPoints"],
        ]
          .filter(([, key]) => header[key] !== null)
          .map(([label, key]) => [label, num(header[key])]);
        if (header.strength)
          fields.push([
            "Stärke",
            header.strength.kind === "fixed"
              ? num(header.strength.value)
              : header.strength.note,
          ]);
        if (header.subtypes.length)
          fields.push(["Untertypen", header.subtypes.join(" · ")]);
        if (header.unique) fields.push(["Einzigartig", "Ja"]);
        body.append(definitions(fields));
        const languages = el("div", "two-columns section-gap");
        for (const [locale, label] of [
          ["de", "Deutsch"],
          ["en", "English"],
        ]) {
          const text = content.texts[locale];
          languages.append(
            el(
              "section",
              "result-section",
              el("h3", "", label),
              el("h4", "section-gap", text.title),
              text.subtitle ? el("p", "", text.subtitle) : null,
              el(
                "pre",
                "source-text",
                text.rulesText.length === 0
                  ? locale === "de"
                    ? "Keine zusätzlichen Regeln."
                    : "No additional rules."
                  : text.rulesText,
              ),
            ),
          );
        }
        const artworkArea = el(
          "div",
          "card-artwork-area",
          el("p", "info-line", "Kartenbilder werden geprüft …"),
        );
        body.append(
          el(
            "div",
            "card-language-and-art section-gap",
            languages,
            artworkArea,
          ),
          el("h3", "section-gap", "Designnotizen"),
          el("p", "", content.designNotes),
          el(
            "p",
            "info-line",
            context.kind === "proposal"
              ? "Vorgeschlagene Fassung; noch nicht als Setkarte übernommen. Eine Ergebnisannahme ist keine Design-, Spiel- oder Balancefreigabe."
              : context.kind === "tested"
                ? "Getrennte geprüfte Entwurfsfassung. Diese Nachweise gelten nur für genau diese Fassung im experimentellen Testset. Native Prüfungen und gespielte Partien sind getrennte Stufen."
                : "Als Designstand übernommen; keine technische Spiel- oder Balancefreigabe.",
          ),
          el(
            "details",
            "result-section",
            el("summary", "", "Herkunft der Fassung"),
            definitions([
              ["Autorrolle", roleLabel(revision.author.roleId)],
              ["Auftrag", revision.author.taskId],
              [
                "Auftragseingabe",
                revision.author.inputHash ||
                  "Im externen Nachweis nicht enthalten",
              ],
              [
                "Sitzung",
                revision.author.sessionId ||
                  "Im externen Nachweis nicht enthalten",
              ],
              ["Fassungskennung", revision.id],
              [
                "Revisionsbindung",
                revision.hash ||
                  "Kein Revisionshash im Task-Payload; keine Hashgleichheit behauptet.",
              ],
            ]),
          ),
        );
        void showCardResources(body, artworkArea, slot, revision, context);
      }
      node.append(
        body,
        el(
          "div",
          "dialog-actions",
          button("Schließen", () => node.close(), "button button-subtle"),
        ),
      );
      node.showModal();
    }

    function registeredCards() {
      const resource = cardResources.implementations;
      if (resource.error) return { cards: null, error: resource.error };
      const contexts = new Map();
      const projectIds = new Set();
      for (const project of resource.data.sets) {
        if (
          !project?.project ||
          typeof project.project.id !== "string" ||
          projectIds.has(project.project.id) ||
          typeof project.project.title?.de !== "string" ||
          !project.project.title.de.trim() ||
          !Array.isArray(project.artifacts)
        )
          return {
            cards: null,
            error:
              "Der Kartenpool enthält keine eindeutigen Setdaten. Bitte aktualisieren.",
          };
        projectIds.add(project.project.id);
        const skeletons = project.artifacts.filter(
          (revision) => revision.content.kind === "set_skeleton",
        );
        if (skeletons.length > 1)
          return {
            cards: null,
            error:
              "Der Kartenpool enthält mehrere aktuelle Gerüste desselben Sets.",
          };
        const slots = new Map(
          (skeletons[0]?.content.slots ?? []).map((slot) => [slot.id, slot]),
        );
        for (const revision of project.artifacts.filter(
          (revision) => revision.content.kind === "card",
        )) {
          if (contexts.has(revision.id))
            return {
              cards: null,
              error:
                "Eine Kartenfassung ist im Kartenpool mehreren Sets zugeordnet.",
            };
          contexts.set(revision.id, {
            revision,
            project,
            slot: slots.get(revision.content.slotId),
          });
        }
      }
      const cards = [];
      for (const record of resource.data.records) {
        const context = contexts.get(record.artifactRevisionId);
        const revision = context?.revision;
        const slot = context?.slot;
        if (
          !revision ||
          !slot ||
          revision.artifactId !== record.cardId ||
          slot.state !== "active" ||
          record.artifactRevisionId !== revision.id ||
          record.artifactHash !== revision.hash
        )
          return {
            cards: null,
            error:
              "Die Kartenpoolzuordnung zu " +
              record.cardId +
              " passt nicht zum geladenen Studio. Bitte aktualisieren.",
          };
        cards.push({
          record,
          revision,
          slot,
          set: context.project.project,
          project: context.project,
        });
      }
      return { cards, error: null };
    }

    function cardsView() {
      const historical = studioState.currentView === "archive";
      const pool = registeredCards();
      const counts = basicDesignUI.cardCounts();
      const stage = (title, count, description, action) =>
        el(
          "section",
          "card-workflow-stage",
          el("h3", "", title),
          el("strong", "card-workflow-number", count),
          el("p", "text-small text-muted", description),
          action,
        );
      const overview = el(
        "div",
        "card-workflow",
        stage(
          "Im Kartenpool",
          pool.error ? "Nicht verfügbar" : num(pool.cards.length),
          "Im Spiel und im Deckbau verfügbar. Die Karten findest du unten.",
          null,
        ),
        stage(
          "Entwürfe",
          num(counts.drafts),
          "Ideen und Kartentexte vor deiner Freigabe zur Umsetzung.",
          button(
            "Entwürfe ansehen",
            () => navigate("design"),
            "button button-subtle",
          ),
        ),
        stage(
          "In Umsetzung",
          num(counts.production),
          "Freigegebene Karten mit noch offenen Arbeitsschritten.",
          button(
            "Umsetzung ansehen",
            () => navigate("production"),
            "button button-subtle",
          ),
        ),
      );
      overview.setAttribute("aria-label", "Kartenstände");
      const body = el(
        "div",
        "",
        sectionHeading(
          historical ? "Produktionsnachweise" : "Karten im Studio",
          historical
            ? "Zum Zeitpunkt der Umsetzung gebundene Studioentwürfe."
            : "Hier findest du den Kartenpool und den Weg zu Entwürfen und laufender Umsetzung.",
        ),
        historical ? null : overview,
      );
      if (pool.error) {
        body.append(
          panel(
            "Kartenpool nicht verfügbar",
            el(
              "div",
              "stack",
              el("p", "form-error", pool.error),
              button("Neu laden", () => void refresh(), "button button-subtle"),
            ),
            "Der Kartenbestand konnte nicht zuverlässig geladen werden.",
          ),
        );
        return body;
      }
      const search = input(
        "text",
        "Name oder Kartenkennung",
        cardSearch,
        "card-search",
      );
      search.addEventListener("input", () => {
        cardSearch = search.value;
        render();
      });
      const side = select(
        [
          ["all", "Alle Seiten"],
          ["corp", "Korp"],
          ["runner", "Runner"],
        ],
        cardSide,
        "card-side",
      );
      side.addEventListener("change", () => {
        cardSide = side.value;
        render();
      });
      const types = [...new Set(pool.cards.map(({ slot }) => slot.cardType))];
      const sets = new Map(pool.cards.map(({ set }) => [set.id, set]));
      const set = select(
        [
          ["all", "Alle Sets"],
          ...[...sets.values()].map((item) => [item.id, item.title.de]),
        ],
        cardSet,
        "card-set",
      );
      set.addEventListener("change", () => {
        cardSet = set.value;
        render();
      });
      const type = select(
        [
          ["all", "Alle Kartentypen"],
          ...types.map((value) => [value, designTypeNames[value]]),
        ],
        cardType,
        "card-type",
      );
      type.addEventListener("change", () => {
        cardType = type.value;
        render();
      });
      const filtered = pool.cards.filter(
        ({ slot, revision, set, record }) =>
          (cardSet === "all" || set.id === cardSet) &&
          (cardSide === "all" || slot.side === cardSide) &&
          (cardType === "all" || slot.cardType === cardType) &&
          (
            record.collectorNumber +
            " " +
            slot.id +
            " " +
            revision.content.texts.de.title +
            " " +
            revision.content.texts.en.title
          )
            .toLocaleLowerCase("de")
            .includes(cardSearch.toLocaleLowerCase("de")),
      );
      const grouped = new Map();
      for (const card of filtered) {
        if (!grouped.has(card.set.id)) grouped.set(card.set.id, []);
        grouped.get(card.set.id).push(card);
      }
      body.append(
        sectionHeading(
          historical ? "Im Studio umgesetzt" : "Im Kartenpool",
          num(filtered.length) +
            " von " +
            num(pool.cards.length) +
            " Karten · zum Öffnen eine Karte auswählen",
        ),
        el(
          "div",
          "filters",
          filterField("Suche", search),
          sets.size > 1 ? filterField("Set", set) : null,
          filterField("Seite", side),
          filterField("Kartentyp", type),
        ),
        ...(filtered.length
          ? [...grouped].map(([setId, cards]) => {
              const section = el(
                "section",
                "card-pool-set stack",
                el(
                  "header",
                  "section-heading",
                  el(
                    "div",
                    "",
                    el("h3", "", cards[0].set.title.de),
                    el("p", "task-subtitle", num(cards.length) + " Karten"),
                  ),
                ),
                el(
                  "div",
                  "card-grid",
                  cards.map(({ slot, revision, record, project }) => {
                    const tile = button(
                      "",
                      () =>
                        showProjectCard(slot, revision, {
                          kind: "pool",
                          project,
                          collectorNumber: record.collectorNumber,
                        }),
                      "card-tile",
                    );
                    tile.dataset.side = slot.side;
                    tile.append(
                      projectCardBanner(slot, project, record.collectorNumber),
                      el(
                        "div",
                        "card-tile-body",
                        el("h3", "", revision.content.texts.de.title),
                        el(
                          "p",
                          "card-tile-subtitle",
                          designTypeNames[slot.cardType] +
                            " · " +
                            rarityNames[slot.rarity],
                        ),
                        el(
                          "div",
                          "badges",
                          badge(
                            historical ? "Studiofassung" : "Im Kartenpool",
                            historical ? "neutral" : "green",
                          ),
                          record.matchesPrintedDraft
                            ? null
                            : badge("Studioentwurf abweichend", "amber"),
                        ),
                      ),
                    );
                    return tile;
                  }),
                ),
              );
              section.dataset.setId = setId;
              return section;
            })
          : [
              empty(
                pool.cards.length
                  ? "Keine passenden Karten"
                  : historical
                    ? "Keine historischen Kartennachweise"
                    : "Noch keine Karten im Kartenpool",
                pool.cards.length
                  ? "Passe Suche oder Filter an."
                  : "Entwürfe und freigegebene Karten findest du oben.",
              ),
            ]),
        el(
          "p",
          "info-line",
          historical
            ? "Diese Angaben beziehen sich auf die damalige Studiofassung."
            : "Im Kartenpool heißt: im Spiel verfügbar. Prüfungen, gespielte Partien und Abweichungen zwischen Studioentwurf und Umsetzung stehen im Kartendetail.",
        ),
      );
      const notices = [
        ["artworks", "Illustrationen"],
        ["previews", "Kartenbilder"],
        ["evidence", "Prüfungen und Partien"],
      ].filter(([key]) => cardResources[key].error);
      if (notices.length)
        body.append(
          el(
            "details",
            "card-technical-notices",
            el("summary", "", "Technische Hinweise (" + notices.length + ")"),
            ...notices.map(([key, title]) =>
              el("p", "form-error", title + ": " + cardResources[key].error),
            ),
          ),
        );
      return body;
    }
    return { setProjectPanel, setlineView, cardsView };
  },
};
