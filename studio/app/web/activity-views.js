"use strict";
window.NetgridActivityViews = {
  create({
    studioState,
    taskTargetIds,
    taskScopeLabel,
    proposedCards,
    taskCardLabel,
    el,
    button,
    showTaskDetail,
    roleLabel,
    badge,
    taskSummary,
    date,
    taskNames,
    runNames,
    activeTasks,
    runControls,
    definitions,
    duration,
    num,
    empty,
    showRunDialog,
    canWrite,
    setProjectPanel,
    panel,
    reloadSurface,
    statusBadge,
    activityConfirmed,
    navigate,
    sectionHeading,
    recentEvents,
    runReasonView,
    basicDesignUI,
    select,
    render,
    showTaskDialog,
    canEnqueue,
    request,
    dialog,
    setError,
    isQualityRole,
    metric,
    findingNode,
    taskList,
    eventList,
  }) {
    const openedOverviewDetails = new Set();

    let taskFilter = "all";

    function workTargetLabel(task) {
      const ids = taskTargetIds(task);
      if (!ids.length) return "Gesamtset";
      if (ids.length > 3) return taskScopeLabel(task);
      const proposals = proposedCards();
      return ids
        .map((id) => {
          if (id === "set-skeleton") return "Setgerüst";
          const draft = proposals.cards?.find(
            (item) => "card:" + item.content.slotId === id,
          );
          return draft ? draft.content.texts.de.title : taskCardLabel(id);
        })
        .join(" · ");
    }

    function workElapsed(startedAt) {
      const start = Date.parse(startedAt);
      if (!Number.isFinite(start)) return "Dauer nicht erfasst";
      const seconds = Math.max(0, Math.floor((Date.now() - start) / 1000));
      if (seconds < 60) return seconds + " Sek.";
      if (seconds < 3600)
        return Math.floor(seconds / 60) + " Min. " + (seconds % 60) + " Sek.";
      return (
        Math.floor(seconds / 3600) +
        " Std. " +
        Math.floor((seconds % 3600) / 60) +
        " Min."
      );
    }

    function updateWorkTimers() {
      for (const timer of document.querySelectorAll("[data-work-started]"))
        timer.textContent =
          "Läuft seit " + workElapsed(timer.dataset.workStarted);
    }

    function activeWorkCard(task) {
      const stage = {
        implementation: "Regelumsetzung und Tests",
        illustration: "Illustration",
        layout: "Kartenbilder DE/EN",
      }[task.basicDesign?.productionStage];
      const elapsed = el(
        "span",
        "work-elapsed",
        "Läuft seit " + workElapsed(task.startedAt),
      );
      if (task.startedAt) elapsed.dataset.workStarted = task.startedAt;
      const detail = button(
        "Details",
        () => showTaskDetail(task.id),
        "button button-small button-subtle",
      );
      detail.setAttribute(
        "aria-label",
        "Auftragsdetails: " +
          roleLabel(task.roleId) +
          " · " +
          workTargetLabel(task),
      );
      const node = el(
        "article",
        "work-job",
        el(
          "div",
          "work-job-heading",
          el("h3", "", stage ?? roleLabel(task.roleId)),
          badge("In Bearbeitung", "blue"),
        ),
        el("p", "work-target", workTargetLabel(task)),
        stage ? null : el("p", "work-objective", taskSummary(task)),
        el(
          "div",
          "work-job-times",
          elapsed,
          el(
            "span",
            "",
            task.lastActivityAt
              ? "Letzte Agentenmeldung: " + date(task.lastActivityAt, true)
              : "Noch keine Agentenmeldung nachgewiesen",
          ),
        ),
        el("div", "work-job-footer", detail),
      );
      node.dataset.taskId = task.id;
      return node;
    }

    function queueCondition(task) {
      if (task.submissionBlock)
        return { ready: false, reason: task.submissionBlock.message };
      const dependencies = task.dependsOn.map((id) =>
        studioState.snapshot.tasks.find((item) => item.id === id),
      );
      const pending = dependencies.filter(
        (item) =>
          !item ||
          !(
            item.status === "accepted" ||
            (task.roleId === "review-acceptance" && item.status === "submitted")
          ),
      );
      if (pending.length)
        return {
          ready: false,
          reason:
            "Wartet auf " +
            pending
              .map((item) =>
                item
                  ? roleLabel(item.roleId) +
                    " (" +
                    (taskNames[item.status] || item.status) +
                    ")"
                  : "einen im Ausschnitt fehlenden Vorauftrag",
              )
              .join(" · "),
        };
      const role = studioState.snapshot.roles.find(
        (item) => item.id === task.roleId,
      );
      if (!role?.executable)
        return {
          ready: false,
          reason: "Für diese Rolle ist keine Ausführung angebunden.",
        };
      return {
        ready: true,
        reason:
          studioState.snapshot.run?.status === "running"
            ? "Voraufträge erfüllt · wartet auf Vergabe"
            : "Voraufträge erfüllt · Lauf derzeit " +
              (runNames[studioState.snapshot.run?.status] || "nicht gestartet"),
      };
    }

    function upcomingWorkRow(task, reason) {
      const row = button("", () => showTaskDetail(task.id), "work-queue-row");
      row.dataset.taskId = task.id;
      row.append(
        el(
          "div",
          "",
          el("p", "list-row-title", roleLabel(task.roleId)),
          el("p", "work-target", workTargetLabel(task)),
          el("p", "work-queue-note", reason),
        ),
        el("span", "work-detail-arrow", "Details →"),
      );
      return row;
    }

    function rememberOverviewDetails(node, key) {
      node.id = "overview-" + key;
      node.open = openedOverviewDetails.has(key);
      node.addEventListener("toggle", () => {
        if (node.open) openedOverviewDetails.add(key);
        else openedOverviewDetails.delete(key);
      });
      return node;
    }

    function overview() {
      const run = studioState.snapshot.run;
      const running = activeTasks().sort(
        (a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt),
      );
      const queued = studioState.snapshot.tasks.filter(
        (task) => task.status === "queued",
      );
      const ready = queued.filter((task) => queueCondition(task).ready);
      const waiting = queued.filter((task) => !queueCondition(task).ready);
      const submitted = studioState.snapshot.tasks.filter(
        (task) =>
          task.status === "submitted" && task.roleId !== "review-acceptance",
      );
      const failures = studioState.snapshot.tasks.filter((task) =>
        ["failed", "stale", "changes_requested"].includes(task.status),
      );
      const project = studioState.snapshot.setProject;
      const administration = el(
        "details",
        "overview-administration",
        el("summary", "", "Steuerung und Gesamtstand"),
        el(
          "div",
          "work-admin-body",
          run
            ? el(
                "section",
                "panel panel-body",
                el("h3", "", run.name),
                runControls(),
                definitions([
                  ["Aktive Laufzeit", duration(run.activeMs)],
                  ["Gleichzeitig erlaubt", "Bis zu " + run.limits.concurrency],
                  ["Auftragsgrenze", num(run.limits.maxTasks)],
                  [
                    "Laufzeitgrenze",
                    run.limits.maxMinutes === null
                      ? "Keine zusätzliche Grenze"
                      : duration(run.limits.maxMinutes * 60000),
                  ],
                ]),
              )
            : empty(
                "Noch kein Lauf",
                "Ein erster Auftrag kann angelegt werden.",
                button(
                  "Lauf anlegen",
                  showRunDialog,
                  "button button-primary",
                  !canWrite(),
                ),
              ),
          setProjectPanel(true),
          usagePanel(),
          panel(
            "Werkzeugstand",
            el(
              "div",
              "panel-body",
              studioState.snapshot.capabilities.map((capability) =>
                el(
                  "div",
                  "capability",
                  el("h3", "", capability.name),
                  badge(
                    capability.available
                      ? "Verfügbar"
                      : "Noch nicht angebunden",
                    capability.available ? "green" : "neutral",
                  ),
                  el("p", "", capability.reason),
                ),
              ),
            ),
          ),
          button("Oberfläche neu laden", reloadSurface, "button button-subtle"),
        ),
      );
      rememberOverviewDetails(administration, "administration");
      const openAdministration = () => {
        administration.open = !administration.open;
        if (administration.open)
          administration.scrollIntoView({
            block: "nearest",
            behavior: "smooth",
          });
      };
      const title =
        (studioState.snapshot.catalogEnabled
          ? run?.assessment
            ? run.name
            : running.length
              ? run?.name
              : "Offene Arbeit"
          : null) ||
        project?.project.title.de ||
        studioState.snapshot.setBrief?.title ||
        run?.name ||
        "NETGRID Designstudio";
      const head = el(
        "header",
        "work-overview-heading",
        el(
          "div",
          "work-overview-title",
          el("h2", "", title),
          el(
            "div",
            "work-status-line",
            studioState.snapshot.runOwnedByDesign &&
              run?.status === "review_ready" &&
              !studioState.snapshot.basicDesignOrders.length
              ? badge("Abgeschlossen", "green")
              : run
                ? statusBadge(run.status, runNames)
                : badge("Noch kein Lauf"),
            badge(
              num(running.length) +
                (activityConfirmed() ? " aktuell aktiv" : " zuletzt aktiv"),
              running.length ? "blue" : "neutral",
            ),
          ),
        ),
        el(
          "div",
          "button-row work-overview-links",
          button(
            "Karten",
            () => navigate("cards"),
            "button button-small button-subtle",
          ),
          button(
            studioState.snapshot.catalogEnabled ? "Set prüfen" : "Setlinie",
            () =>
              navigate(
                studioState.snapshot.catalogEnabled ? "reviews" : "setline",
              ),
            "button button-small button-subtle",
          ),
          button(
            "Steuerung",
            openAdministration,
            "button button-small button-subtle",
          ),
        ),
      );
      const activeSection = el(
        "section",
        "active-work-section",
        sectionHeading(
          activityConfirmed() ? "Jetzt in Arbeit" : "Zuletzt gemeldete Arbeit",
          running.length
            ? activityConfirmed()
              ? "Laufende Aufträge · Dauer seit dem bestätigten Start"
              : "Workeraktivität unbestätigt"
            : "Im geladenen Stand wird gerade kein Auftrag bearbeitet.",
          button(
            "Alle Aufträge",
            () => navigate("team"),
            "button button-small button-subtle",
          ),
        ),
        running.length
          ? el("div", "active-work-grid", running.map(activeWorkCard))
          : el(
              "p",
              "work-empty",
              queued.length
                ? num(queued.length) +
                    " Aufträge sind eingeplant. Ihre Vorbedingungen stehen unten."
                : "Es sind keine weiteren Aufträge eingeplant.",
            ),
        running.length
          ? el(
              "p",
              "work-activity-note",
              "Dauer ist verstrichene Zeit, kein Fertigstellungsgrad. Agentenmeldungen sind noch keine eingereichten Ergebnisse.",
            )
          : null,
      );
      const nextSection = panel(
        "Als Nächstes",
        ready.length
          ? el(
              "div",
              "work-queue",
              ready.map((task) =>
                upcomingWorkRow(task, queueCondition(task).reason),
              ),
            )
          : el(
              "p",
              "work-empty",
              "Kein weiterer Auftrag ohne offene Vorbedingungen in der Warteschlange.",
            ),
        num(ready.length) + " eingeplant · die Vergabe bleibt beim Controller",
      );
      const waitingRows = waiting.map((task) =>
        upcomingWorkRow(task, queueCondition(task).reason),
      );
      const waitingSection = panel(
        "Wartende Übergaben",
        el(
          "div",
          "",
          waitingRows.length
            ? el("div", "work-queue", waitingRows)
            : el(
                "p",
                "work-empty",
                "Keine Aufträge mit offenen Vorbedingungen.",
              ),
          submitted.length
            ? el(
                "div",
                "work-submitted-summary",
                el(
                  "p",
                  "",
                  num(submitted.length) +
                    " Ergebnisse sind vorgelegt und warten auf Abnahme oder Weiterverarbeitung.",
                ),
                button(
                  "Vorgelegte Ergebnisse ansehen",
                  () => {
                    taskFilter = "submitted";
                    navigate("team");
                  },
                  "button button-small button-subtle",
                ),
              )
            : null,
        ),
        num(waiting.length) +
          " mit offenen Vorbedingungen · " +
          num(submitted.length) +
          " vorgelegt",
      );
      const submissions = new Map();
      for (const event of recentEvents(studioState.snapshot.events))
        if (event.type === "task.submitted" && !submissions.has(event.taskId))
          submissions.set(event.taskId, event);
      const results = studioState.snapshot.tasks
        .filter((task) => task.result)
        .sort(
          (a, b) =>
            (submissions.get(b.id)?.id ?? -1) -
            (submissions.get(a.id)?.id ?? -1),
        )
        .slice(0, 6);
      const resultRows = results.map((task) => {
        const event = submissions.get(task.id);
        const row = button(
          "",
          () => showTaskDetail(task.id),
          "work-result-row",
        );
        row.dataset.taskId = task.id;
        row.append(
          el(
            "div",
            "work-result-heading",
            el("strong", "", roleLabel(task.roleId)),
            task.roleId === "review-acceptance" && task.status === "submitted"
              ? badge("Abnahmeprotokoll", "blue")
              : statusBadge(task.status),
          ),
          el("p", "work-target", workTargetLabel(task)),
          el("p", "work-result-summary", task.result.summary),
          el(
            "p",
            "text-small text-muted",
            event
              ? "Eingereicht " + date(event.at)
              : "Einreichungszeit im geladenen Verlauf nicht enthalten",
          ),
          el("span", "work-detail-arrow", "Ergebnis ansehen →"),
        );
        return row;
      });
      const resultSection = panel(
        "Neue fachliche Ergebnisse",
        resultRows.length
          ? el("div", "work-results", resultRows)
          : el(
              "p",
              "work-empty",
              "Noch kein fachliches Ergebnis in dieser Runde eingereicht. Laufende Modellarbeit bleibt oben sichtbar.",
            ),
        "Zuletzt bestätigte Einreichungen · technische Heartbeats ändern diese Reihenfolge nicht",
        button(
          "Verlauf",
          () => navigate("events"),
          "button button-small button-subtle",
        ),
      );
      return el(
        "div",
        "work-overview",
        head,
        run?.reason &&
          (!studioState.snapshot.catalogEnabled ||
            ["paused", "attention"].includes(run.status))
          ? el("div", "work-run-warning", runReasonView(run.reason))
          : null,
        studioState.snapshot.catalogEnabled && !running.length && !queued.length
          ? null
          : activeSection,
        basicDesignUI.summary(),
        failures.length
          ? panel(
              "Konkrete Blockaden und Rückgaben",
              el(
                "div",
                "work-queue",
                failures.map((task) =>
                  upcomingWorkRow(
                    task,
                    task.error?.message ||
                      task.reviewFeedback ||
                      "Dieser Auftrag benötigt Klärung.",
                  ),
                ),
              ),
              num(failures.length) +
                " betroffene Aufträge · andere Arbeit kann weiterlaufen",
            )
          : null,
        rememberOverviewDetails(
          el(
            "details",
            "overview-administration",
            el("summary", "", "Arbeitsdetails und letzte Ergebnisse"),
            el(
              "div",
              "work-admin-body",
              el(
                "div",
                "two-columns work-next-columns",
                nextSection,
                waitingSection,
              ),
              resultSection,
            ),
          ),
          "work-details",
        ),
        administration,
      );
    }

    function usagePanel() {
      const run = studioState.snapshot.run;
      if (!run)
        return panel(
          "Laufgrenzen & Verbrauch",
          empty(
            "Noch kein Lauf",
            "Laufzeit, Parallelität und Verbrauch werden mit einem Studiolauf gebunden.",
          ),
        );
      const total = run.usage.input + run.usage.output;
      return panel(
        "Laufgrenzen & Verbrauch",
        el(
          "div",
          "panel-body",
          definitions([
            ["Erfasste Tokens", num(total)],
            [
              "Eingabe / Ausgabe",
              `${num(run.usage.input)} / ${num(run.usage.output)}`,
            ],
            ["Davon Eingabe im Cache", num(run.usage.cached)],
            [
              "Tokengrenze",
              run.limits.tokenBudget === null
                ? "Keine gesonderte Grenze gesetzt"
                : num(run.limits.tokenBudget),
            ],
            [
              "Aktive Laufzeit",
              `${duration(run.activeMs)} / ${run.limits.maxMinutes === null ? "keine Laufzeitgrenze" : duration(run.limits.maxMinutes * 60000)}`,
            ],
          ]),
          usageCoverageNotice(studioState.snapshot.usageCoverage),
          el(
            "p",
            "info-line",
            "Verbrauch laufender Modellaufrufe kann erst nach deren Abschluss vollständig erfasst werden. Es werden keine Eurokosten geschätzt.",
          ),
        ),
      );
    }

    function usageCoverageNotice(coverage) {
      if (!coverage)
        return el(
          "p",
          "form-error",
          "Vollständigkeit des Verbrauchsnachweises ist nicht belegt.",
        );
      if (coverage.complete)
        return el(
          "p",
          "info-line",
          "Alle abgeschlossenen Aufrufe dieses Laufs sind erfasst. Die Mengen sind keine Abrechnungsübersicht des Kontos.",
        );
      const parts = [];
      if (coverage.activeTasks)
        parts.push(`${num(coverage.activeTasks)} laufende Aufrufe`);
      if (coverage.unmeasuredAttempts)
        parts.push(
          `${num(coverage.unmeasuredAttempts)} Versuche ohne Verbrauchsnachweis`,
        );
      if (coverage.partialAttempts)
        parts.push(
          `${num(coverage.partialAttempts)} Versuche mit vorläufigen Sitzungszählern`,
        );
      return el(
        "p",
        "form-error",
        `Verbrauch unvollständig: ${parts.join(" · ")}. Angezeigt werden ausschließlich belegte Mengen.`,
      );
    }

    function teamView() {
      const stateSelect = select(
        [["all", "Alle Arbeitsschritte"], ...Object.entries(taskNames)],
        taskFilter,
        "task-filter",
      );
      stateSelect.setAttribute(
        "aria-label",
        "Arbeitsschritte nach Status filtern",
      );
      stateSelect.addEventListener("change", () => {
        taskFilter = stateSelect.value;
        render();
      });
      const tasks = studioState.snapshot.tasks.filter(
        (task) => taskFilter === "all" || task.status === taskFilter,
      );
      return el(
        "div",
        "",
        sectionHeading(
          "Fachrollen im Studio",
          "Aufgaben werden innerhalb der eingestellten Parallelität ausgeführt.",
          button(
            "Arbeitsschritt erstellen",
            () => showTaskDialog(),
            "button button-primary",
            !canEnqueue(),
          ),
        ),
        el("div", "team-grid", studioState.snapshot.roles.map(roleTile)),
        el(
          "div",
          "section-gap",
          sectionHeading(
            "Arbeitsschritte",
            `${num(tasks.length)} einzelne KI-Arbeitsschritte in dieser Ansicht`,
            stateSelect,
          ),
          el("section", "panel", taskTable(tasks)),
        ),
        el(
          "p",
          "info-line",
          "Ein Heartbeat belegt die Verfügbarkeit des Controllers. Inhaltlicher Fortschritt wird durch beobachtete Aktivitäten und vorgelegte Ergebnisse sichtbar.",
        ),
      );
    }

    function roleTile(item) {
      const tasks = studioState.snapshot.tasks.filter(
        (task) => task.roleId === item.id,
      );
      const running = tasks.filter((task) => task.status === "running");
      const queued = tasks.filter((task) => task.status === "queued");
      const latest = tasks.at(-1);
      const label = running.length
        ? `${running.length} aktiv`
        : !item.executable
          ? "Noch nicht ausführbar"
          : queued.length
            ? `${queued.length} eingeplant`
            : item.id === "review-acceptance"
              ? "Automatische Abnahme"
              : "Bereit";
      const assignment = running[0] || latest;
      return el(
        "article",
        "panel role-tile",
        badge(label, running.length ? "blue" : "neutral"),
        el("h3", "", item.name),
        el("p", "role-description", item.description),
        item.execution
          ? el(
              "p",
              "text-small text-muted",
              `${item.execution.model} · ${item.execution.reasoningEffort} · für neue Aufträge`,
            )
          : null,
        item.id === "review-acceptance"
          ? el(
              "p",
              "info-line",
              "Automatisch für eingereichte Ergebnisse; diese Rolle wird nicht frei beauftragt.",
            )
          : null,
        el(
          "div",
          "role-assignment",
          assignment
            ? [
                button(
                  taskScopeLabel(assignment),
                  () => showTaskDetail(assignment.id),
                  "",
                ),
                el(
                  "p",
                  "",
                  `${taskNames[assignment.status] || assignment.status} · ${date(assignment.lastActivityAt || assignment.updatedAt)}`,
                ),
              ]
            : el("p", "", "Noch kein Auftrag zugeordnet."),
        ),
      );
    }

    let runLimit = 12,
      runQuery = "";
    function runsView() {
      const runs = [
        studioState.snapshot.run,
        ...(studioState.snapshot.previousRuns || []).slice().reverse(),
      ].filter(
        (r) =>
          r &&
          (r.name + " " + r.id + " " + date(r.createdAt))
            .toLowerCase()
            .includes(runQuery.toLowerCase()),
      );
      const search = el("input");
      search.id = "run-query";
      search.type = "text";
      search.placeholder = "Läufe durchsuchen";
      search.setAttribute("aria-label", search.placeholder);
      search.value = runQuery;
      search.oninput = () => {
        runQuery = search.value;
        runLimit = 12;
        render();
      };
      return el(
        "div",
        "",
        sectionHeading(
          "Gespeicherte Läufe",
          "Ziele, Ergebnisse und gemessener Verbrauch bleiben über Arbeitsrunden hinweg nachvollziehbar.",
        ),
        search,
        runs.length
          ? el(
              "div",
              "findings",
              runs.slice(0, runLimit).map((run) =>
                el(
                  "article",
                  "panel",
                  el(
                    "div",
                    "badges",
                    statusBadge(run.status, runNames),
                    run.id === studioState.snapshot.run?.id
                      ? badge("Aktueller Lauf", "blue")
                      : null,
                  ),
                  el("h3", "", run.name),
                  definitions([
                    ["Angelegt", date(run.createdAt)],
                    [
                      "Aktive Zeit",
                      `${Math.round(run.activeMs / 60000)} Minuten`,
                    ],
                    [
                      "Gemessene Tokens",
                      num(run.usage.input + run.usage.output),
                    ],
                  ]),
                  run.reason ? el("p", "info-line", run.reason) : null,
                  button(
                    "Laufakte öffnen",
                    () => void showRunDetail(run.id),
                    "button button-subtle",
                    !studioState.connected,
                  ),
                ),
              ),
            )
          : empty(
              runQuery ? "Keine passenden Läufe" : "Noch kein Lauf",
              "Ein angelegter Lauf erscheint hier.",
            ),
        runs.length > runLimit
          ? button("Weitere anzeigen", () => {
              runLimit += 12;
              render();
            })
          : null,
      );
    }

    async function showRunDetail(id) {
      try {
        const detail = await request(`/api/runs/${encodeURIComponent(id)}`);
        const node = dialog(detail.run.name, true);
        const body = el(
          "div",
          "dialog-body",
          statusBadge(detail.run.status, runNames),
          definitions([
            ["Laufkennung", detail.run.id],
            ["Angelegt", date(detail.run.createdAt)],
            ["Aufträge", num(detail.tasks.length)],
            ["Gemessene Eingabetokens", num(detail.run.usage.input)],
            ["Davon aus Cache", num(detail.run.usage.cached)],
            ["Gemessene Ausgabetokens", num(detail.run.usage.output)],
          ]),
          usageCoverageNotice(detail.usageCoverage),
          el(
            "p",
            "info-line",
            "Diese Akte zeigt gespeicherte Arbeit. Ihre Ergebnisse gelten für die jeweils gebundene Eingabefassung.",
          ),
        );
        if (detail.setBrief)
          body.append(
            el(
              "details",
              "result-section",
              el("summary", "", "Erster gebundener Setbrief dieses Laufs"),
              el("p", "mono", detail.setBrief.hash),
              el("pre", "source-text", detail.setBrief.body),
            ),
          );
        for (const task of detail.tasks) {
          const observed = task.execution?.observed;
          body.append(
            el(
              "details",
              "result-section",
              el(
                "summary",
                "",
                `${roleLabel(task.roleId)}${task.cardId ? ` · ${task.cardId}` : ""} · ${taskNames[task.status] || task.status}`,
              ),
              el("p", "result-summary", taskSummary(task)),
              definitions([
                ["Auftrag", task.id],
                ["Versuch", task.attempt],
                ["Eingabebindung", task.inputHash],
                ["Sitzung", task.sessionId || "Nicht zugeordnet"],
                [
                  "Gebundene Ausführung",
                  task.execution
                    ? `${task.execution.requested.model} · ${task.execution.requested.reasoningEffort}`
                    : "Keine erfasste Modellbindung",
                ],
                [
                  "Konfigurationsquelle",
                  task.execution
                    ? task.execution.requested.source
                    : "Nicht erfasst",
                ],
                [
                  "Beobachtete Ausführung",
                  observed
                    ? `${observed.model} · ${observed.reasoningEffort}`
                    : "Kein erfasster Ausführungsnachweis",
                ],
              ]),
              task.result
                ? [
                    el("p", "", task.result.summary),
                    el(
                      "details",
                      "section-gap",
                      el("summary", "", "Vollständiges gespeichertes Ergebnis"),
                      el(
                        "pre",
                        "source-text",
                        JSON.stringify(task.result, null, 2),
                      ),
                    ),
                  ]
                : null,
              task.acceptance
                ? el(
                    "p",
                    "info-line",
                    `Unabhängige Abnahme: ${task.acceptance.decision === "accept" ? "Angenommen" : task.acceptance.decision === "blocked" ? "Prüfgrundlage unzureichend; kein Autorenversuch" : "Überarbeitung verlangt"} · ${task.acceptance.reason}`,
                  )
                : null,
              task.error
                ? el(
                    "p",
                    "form-error",
                    `${task.error.code}: ${task.error.message}`,
                  )
                : null,
            ),
          );
        }
        node.append(body);
        node.showModal();
      } catch (error) {
        setError(error.message);
      }
    }

    function taskTable(tasks) {
      if (!tasks.length)
        return empty(
          "Keine Arbeitsschritte in dieser Ansicht",
          "Neue Aufgaben, Ergebnisse und Wiederholungen erscheinen hier mit ihrem gebundenen Eingabestand.",
        );
      return el(
        "div",
        "table-wrap",
        el(
          "table",
          "",
          el(
            "thead",
            "",
            el(
              "tr",
              "",
              ["Auftrag", "Rolle", "Status", "Letzte Aktivität"].map((title) =>
                el("th", "", title),
              ),
            ),
          ),
          el(
            "tbody",
            "",
            [...tasks].reverse().map((task) =>
              el(
                "tr",
                "",
                el(
                  "td",
                  "",
                  button(
                    taskSummary(task),
                    () => showTaskDetail(task.id),
                    "task-title",
                  ),
                  el(
                    "p",
                    "task-subtitle",
                    `${taskScopeLabel(task)} · Versuch ${task.attempt}`,
                  ),
                ),
                el("td", "", roleLabel(task.roleId)),
                el("td", "", statusBadge(task.status)),
                el(
                  "td",
                  "timestamp",
                  date(task.lastActivityAt || task.updatedAt),
                ),
              ),
            ),
          ),
        ),
      );
    }

    function qualityView() {
      const qualityTasks = studioState.snapshot.tasks.filter((task) =>
        isQualityRole(task.roleId),
      );
      const findings = qualityTasks.flatMap((task) =>
        task.result
          ? task.result.findings.map((finding) => ({ task, finding }))
          : [],
      );
      const qualityRole = studioState.snapshot.roles.find((item) =>
        isQualityRole(item.id),
      );
      const counts = (severity) =>
        findings.filter((item) => item.finding.severity === severity).length;
      return el(
        "div",
        "",
        sectionHeading(
          "Die Umgebung steht selbst auf dem Prüfstand.",
          "Zuverlässigkeit, Zusammenarbeit, Monitoring und begründeter Aufwand.",
          button(
            "Umgebung prüfen lassen",
            () => showTaskDialog(null, qualityRole?.id),
            "button button-primary",
            !canEnqueue() || !qualityRole,
          ),
        ),
        el(
          "div",
          "metric-grid",
          metric(
            "Qualitätsaufträge",
            qualityTasks.length,
            "Aufträge an die unabhängige Rolle",
          ),
          metric(
            "Kritische Befunde",
            counts("critical"),
            "Gespeicherte Befunde dieser Prüfrunde",
          ),
          metric(
            "Wesentliche Befunde",
            counts("major"),
            "Konkrete Verbesserungsansätze",
          ),
          metric(
            "Weitere Vorschläge",
            counts("minor") + counts("idea"),
            "Korrekturen und Entwicklungsideen",
          ),
        ),
        el(
          "div",
          "two-columns",
          panel(
            "Befunde & Vorschläge",
            findings.length
              ? el(
                  "div",
                  "panel-body findings",
                  findings.map(({ task, finding }) =>
                    findingNode(finding, task),
                  ),
                )
              : empty(
                  "Noch keine Qualitätsbefunde",
                  "Ein Qualitätsauftrag untersucht den tatsächlichen Zustand der Umgebung. Ergebnisse erscheinen mit Beobachtung, Beleg und Empfehlung.",
                ),
          ),
          el(
            "div",
            "stack",
            panel(
              "Prüfaufträge",
              qualityTasks.length
                ? taskList([...qualityTasks].reverse())
                : empty(
                    "Unabhängige Prüfung bereit",
                    "Die Qualitätsrolle kann auch Aufgabenverteilung und Übergaben des Koordinators hinterfragen.",
                  ),
            ),
            panel(
              "Prüfprinzip",
              el(
                "div",
                "panel-body",
                el(
                  "p",
                  "text-small text-muted",
                  "Verbesserungen brauchen einen beobachteten Anlass und einen überprüfbaren Nutzen. Die Rolle kann Ursachen-Fixes vorschlagen; ihre eigenen Änderungen erhalten eine unabhängige Abnahme.",
                ),
                el(
                  "p",
                  "info-line",
                  "Ein angenommener Vorschlag ist noch kein Nachweis, dass die technische Änderung umgesetzt wurde.",
                ),
              ),
            ),
          ),
        ),
      );
    }

    function eventsView() {
      return el(
        "div",
        "",
        sectionHeading(
          "Arbeitsverlauf",
          `${num(studioState.snapshot.events.length)} gespeicherte Ereignisse im geladenen Ausschnitt`,
          badge("Neueste zuerst", "blue"),
        ),
        el(
          "section",
          "panel",
          eventList(recentEvents(studioState.snapshot.events)),
        ),
        el(
          "p",
          "info-line",
          "Der Verlauf zeigt gespeicherte Aktivitäten und ausdrücklich ausgegebene Ergebnisse. Fehler und Unterbrechungen bleiben sichtbar.",
        ),
      );
    }
    return {
      overview,
      teamView,
      qualityView,
      eventsView,
      runsView,
      showRunDetail,
      updateWorkTimers,
    };
  },
};
