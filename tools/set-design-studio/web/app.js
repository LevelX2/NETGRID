"use strict";

(() => {
  const $ = (selector) => document.querySelector(selector);
  const viewNames = {
    overview: "Übersicht",
    setline: "Setlinie",
    cards: "Karten",
    team: "Team & Aufträge",
    quality: "Studioqualität",
    events: "Ereignisse",
    runs: "Läufe",
  };
  const taskNames = {
    queued: "Eingeplant",
    running: "In Arbeit",
    submitted: "Ergebnis vorgelegt",
    accepted: "Review angenommen",
    changes_requested: "Überarbeitung angefordert",
    failed: "Fehlgeschlagen",
    cancelled: "Abgebrochen",
    stale: "Eingabe veraltet",
  };
  const runNames = {
    ready: "Bereit",
    running: "Lauf aktiv",
    paused: "Pausiert",
    review_ready: "Prüfrunde vorgelegt",
    attention: "Prüfung erforderlich",
    cancelled: "Abgebrochen",
  };
  const verdictNames = {
    pass: "Kriterium erfüllt",
    revise: "Überarbeitung empfohlen",
    blocked: "Offener Sperrgrund",
    not_evaluated: "Nicht bewertet",
  };
  const severityNames = {
    critical: "Kritisch",
    major: "Wesentlich",
    minor: "Gering",
    idea: "Vorschlag",
  };
  const gateNames = {
    rules: "Regeln",
    names: "Name",
    balance: "Balance",
    implementation: "Implementierung",
    ai: "KI-Nutzbarkeit",
    art: "Illustration",
  };
  const tones = {
    running: "blue",
    submitted: "amber",
    accepted: "green",
    changes_requested: "amber",
    failed: "red",
    stale: "amber",
    cancelled: "neutral",
    queued: "neutral",
    ready: "neutral",
    paused: "amber",
    review_ready: "green",
    attention: "red",
    pass: "green",
    revise: "amber",
    blocked: "red",
    not_evaluated: "neutral",
    critical: "red",
    major: "amber",
    minor: "blue",
    idea: "neutral",
  };
  const numbers = new Intl.NumberFormat("de-DE");
  const datetime = new Intl.DateTimeFormat("de-DE", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  });
  const timeOnly = new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Europe/Berlin",
  });
  let snapshot = null;
  let csrfToken = null;
  let currentView = "overview";
  let selectedCardId = null;
  let cardSearch = "";
  let cardSide = "all";
  let cardGroup = "all";
  let cardLocale = "de";
  let showingSourceCandidates = false;
  let cardCollection = "proposals";
  let proposalSnapshot = null;
  let proposalState = null;
  let cardResourcesPromise = null;
  let cardResources = Object.fromEntries(
    ["artworks", "evidence", "proposals"].map((key) => [
      key,
      { data: null, error: "Noch kein bestätigter Nachweis geladen." },
    ]),
  );
  let taskFilter = "all";
  let connected = false;
  let busy = false;
  let refreshPromise = null;
  let refreshAgain = false;
  let eventSource = null;
  let notificationTimer = null;
  const ambiguousCommands = new Map();

  function el(tag, className, ...children) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      element.append(
        child instanceof Node ? child : document.createTextNode(String(child)),
      );
    }
    return element;
  }

  function button(
    text,
    callback,
    className = "button button-subtle",
    disabled = false,
  ) {
    const node = el("button", className, text);
    node.type = "button";
    node.disabled = disabled;
    node.addEventListener("click", callback);
    return node;
  }

  function badge(text, tone = "neutral") {
    return el(
      "span",
      `badge${tone !== "neutral" ? ` badge-${tone}` : ""}`,
      text,
    );
  }
  function statusBadge(status, labels = taskNames) {
    return badge(labels[status] || status, tones[status] || "neutral");
  }
  function num(value) {
    return numbers.format(value);
  }
  function date(value, short = false) {
    return value
      ? (short ? timeOnly : datetime).format(new Date(value))
      : "Noch nicht vorhanden";
  }
  function role(id) {
    return snapshot.roles.find((item) => item.id === id);
  }
  function card(id) {
    return snapshot.cards.find((item) => item.id === id);
  }
  function cardLabel(id) {
    if (!id) return "Gesamtes Studio";
    const item = card(id);
    if (item) return `${item.id} · ${item.title}`;
    const artifacts = snapshot.setProject?.artifacts;
    const draft = artifacts?.find(
      (revision) =>
        revision.content.kind === "card" &&
        `card:${revision.content.slotId}` === id,
    );
    if (draft)
      return `${draft.content.slotId} · ${draft.content.texts[cardLocale].title}`;
    const slot = artifacts
      ?.find((revision) => revision.content.kind === "set_skeleton")
      ?.content.slots.find((slot) => `card:${slot.id}` === id);
    return slot ? `${slot.id} · ${slot.function}` : `Unbekannte Karte: ${id}`;
  }
  function roleLabel(id) {
    const item = role(id);
    return item ? item.name : `Unbekannte Rolle: ${id}`;
  }
  function taskScopeLabel(task) {
    return task.workflow?.targetIds.length
      ? task.workflow.targetIds.map(cardLabel).join(" · ")
      : cardLabel(task.cardId);
  }
  function groupLabel(value) {
    return value === "pilot" ? "Pilotgruppe" : "Redline / Override";
  }
  function canWrite() {
    return !!(
      snapshot &&
      csrfToken &&
      connected &&
      snapshot.controller.online &&
      !busy
    );
  }
  function projectOwnsWorkspace() {
    return (
      !!snapshot?.setProject &&
      !["cancelled", "design_ready"].includes(snapshot.setProject.status)
    );
  }
  function canEnqueue() {
    return (
      canWrite() &&
      !!snapshot.run &&
      snapshot.setProject?.runId !== snapshot.run.id
    );
  }
  function activeTasks() {
    return snapshot.tasks.filter((task) => task.status === "running");
  }
  function isQualityRole(id) {
    return (
      id === "studio-quality" ||
      /(?:quality|umgebungs|studioqualit)/i.test(id + " " + roleLabel(id))
    );
  }
  function duration(ms) {
    if (!Number.isFinite(ms) || ms < 0) return "Nicht erfasst";
    const minutes = Math.floor(ms / 60000);
    return minutes >= 60
      ? `${Math.floor(minutes / 60)} Std. ${minutes % 60} Min.`
      : `${minutes} Min.`;
  }

  function notice(message) {
    clearTimeout(notificationTimer);
    $("#notice").textContent = message;
    $("#notice").hidden = false;
    notificationTimer = setTimeout(() => {
      $("#notice").hidden = true;
    }, 6500);
  }

  function setError(message) {
    $("#alert-banner").textContent = message;
    $("#alert-banner").hidden = false;
  }

  function updateConnection() {
    const label = $("#connection-status");
    label.dataset.state =
      connected && snapshot?.controller.online ? "live" : "stale";
    label.textContent = connected
      ? snapshot?.controller.online
        ? "Live verbunden"
        : "Controller inaktiv"
      : snapshot
        ? "Gespeicherter Stand · veraltet"
        : "Keine Verbindung";
    $("#new-run-button").disabled = !canWrite() || projectOwnsWorkspace();
    $("#new-run-button").title = projectOwnsWorkspace()
      ? "Der aktive Setauftrag plant seine Arbeitsrunden selbst."
      : "Neue begrenzte Arbeitsrunde anlegen";
    if (snapshot)
      $("#snapshot-meta").textContent =
        `Stand ${date(snapshot.serverTime)} · Revision ${num(snapshot.revision)}${connected ? "" : " · Aktualität nicht bestätigt"}`;
  }

  async function request(path, options = {}) {
    let response;
    try {
      response = await fetch(path, {
        credentials: "same-origin",
        cache: "no-store",
        ...options,
      });
    } catch (error) {
      const failure = new Error(
        `Controller nicht erreichbar: ${error.message}`,
      );
      failure.network = true;
      throw failure;
    }
    let body;
    try {
      body = await response.json();
    } catch {
      const failure = new Error(
        `Ungültige Antwort vom Controller (HTTP ${response.status}).`,
      );
      failure.status = response.status;
      throw failure;
    }
    if (!response.ok) {
      const failure = new Error(
        body?.error?.message ||
          `Anfrage fehlgeschlagen (HTTP ${response.status}).`,
      );
      failure.code = body?.error?.code;
      failure.status = response.status;
      throw failure;
    }
    return body;
  }

  function validateSnapshot(value) {
    if (
      !value ||
      !Number.isInteger(value.revision) ||
      typeof value.serverTime !== "string" ||
      !value.controller ||
      typeof value.controller.online !== "boolean" ||
      !Array.isArray(value.roles) ||
      !Array.isArray(value.cards) ||
      !Array.isArray(value.tasks) ||
      !Array.isArray(value.events) ||
      !Array.isArray(value.capabilities) ||
      !("run" in value)
    ) {
      throw new Error(
        "Der Controller hat keinen vollständigen Studio-Arbeitsstand geliefert. Die Anzeige wird nicht als aktuell übernommen.",
      );
    }
    return value;
  }

  async function refresh() {
    if (refreshPromise) {
      refreshAgain = true;
      return refreshPromise;
    }
    refreshPromise = (async () => {
      try {
        const [state] = await Promise.all([
          request("/api/state"),
          loadCardResources(true),
        ]);
        const next = validateSnapshot(state);
        snapshot = next;
        connected = true;
        $("#alert-banner").hidden = true;
        render();
      } catch (error) {
        connected = false;
        setError(
          `${error.message}${snapshot ? "\nDer zuletzt geladene Stand bleibt sichtbar. Schreibbefehle sind bis zur erneuten Verbindung gesperrt." : "\nPrüfe, ob der lokale Studio-Controller läuft, und aktualisiere den Stand."}`,
        );
        updateConnection();
        if (!snapshot)
          $("#main").replaceChildren(
            empty(
              "Studio nicht erreichbar",
              "Es liegen noch keine bestätigten Daten für die Anzeige vor.",
              button("Erneut verbinden", reconnect, "button button-primary"),
            ),
          );
      } finally {
        refreshPromise = null;
        if (refreshAgain) {
          refreshAgain = false;
          void refresh();
        }
      }
    })();
    return refreshPromise;
  }

  async function reconnect() {
    try {
      const session = await request("/api/session");
      if (
        typeof session.csrfToken !== "string" ||
        session.csrfToken.length < 16
      )
        throw new Error(
          "Der Controller hat keine gültige Sitzung für Schreibbefehle geliefert.",
        );
      csrfToken = session.csrfToken;
      await refresh();
      if (!eventSource) connectEvents();
    } catch (error) {
      connected = false;
      setError(error.message);
      updateConnection();
    }
  }

  function connectEvents() {
    eventSource = new EventSource("/api/events");
    eventSource.addEventListener("change", () => {
      void refresh();
    });
    eventSource.addEventListener("open", () => {
      void refresh();
    });
    eventSource.addEventListener("error", () => {
      connected = false;
      setError(
        "Die Live-Verbindung ist unterbrochen. Der angezeigte Stand ist möglicherweise veraltet. Die Verbindung wird erneut aufgebaut.",
      );
      updateConnection();
      render();
    });
  }

  async function command(name, payload) {
    if (!canWrite())
      throw new Error(
        "Schreibbefehle sind erst mit einer aktuellen Controller-Verbindung und gültiger Sitzung möglich.",
      );
    const identity = JSON.stringify({ command: name, payload });
    const idempotencyKey =
      ambiguousCommands.get(identity) || crypto.randomUUID();
    ambiguousCommands.set(identity, idempotencyKey);
    busy = true;
    updateConnection();
    try {
      const response = await request("/api/commands", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          command: name,
          idempotencyKey,
          expectedRevision: snapshot.revision,
          payload,
        }),
      });
      if (response.ok !== true)
        throw new Error(
          "Der Controller hat die Befehlsannahme nicht bestätigt.",
        );
      ambiguousCommands.delete(identity);
      await refresh();
      return response;
    } catch (error) {
      if (error.status && error.status < 500)
        ambiguousCommands.delete(identity);
      if (error.status === 409) {
        await refresh();
        throw new Error(
          `${error.message} Der Arbeitsstand wurde neu geladen. Bitte die Eingaben prüfen und erneut senden.`,
        );
      }
      if (error.status === 401 || error.status === 403) csrfToken = null;
      if (error.network) {
        connected = false;
        setError(
          `${error.message} Die Befehlsannahme ist unklar. Ein erneuter identischer Auftrag verwendet dieselbe Befehlskennung.`,
        );
      }
      throw error;
    } finally {
      busy = false;
      render();
    }
  }

  function empty(title, text, action) {
    return el(
      "div",
      "empty-state",
      el("h3", "", title),
      el("p", "", text),
      action,
    );
  }
  function panel(title, body, subtitle, action) {
    return el(
      "section",
      "panel",
      el(
        "div",
        "panel-heading",
        el(
          "div",
          "",
          el("h2", "", title),
          subtitle ? el("p", "", subtitle) : null,
        ),
        action,
      ),
      body,
    );
  }
  function sectionHeading(title, subtitle, action) {
    return el(
      "div",
      "section-heading",
      el(
        "div",
        "",
        el("h2", "", title),
        subtitle ? el("p", "", subtitle) : null,
      ),
      action,
    );
  }
  function metric(label, value, detail) {
    return el(
      "div",
      "metric",
      el("p", "metric-label", label),
      el("span", "metric-value", num(value)),
      el("p", "metric-detail", detail),
    );
  }

  function runControls() {
    const run = snapshot.run;
    if (!run) return null;
    return el(
      "div",
      "button-row run-controls",
      button(
        run.status === "paused" || run.status === "attention"
          ? "Fortsetzen"
          : "Starten",
        () => simpleCommand("start", {}, "Lauf gestartet."),
        "button button-primary",
        !canWrite() || !["ready", "paused", "attention"].includes(run.status),
      ),
      button(
        "Pausieren",
        () =>
          simpleCommand(
            "pause",
            {},
            "Neue Aufgaben pausiert. Aktive Arbeit wird am sicheren Übergabepunkt beendet.",
          ),
        "button button-subtle",
        !canWrite() || run.status !== "running",
      ),
      button(
        "Abbrechen",
        showCancelDialog,
        "button button-danger",
        !canWrite() || run.status === "cancelled",
      ),
    );
  }

  async function simpleCommand(name, payload, success) {
    try {
      await command(name, payload);
      notice(success);
    } catch (error) {
      setError(error.message);
    }
  }

  function runReasonView(reason) {
    if (!reason)
      return el(
        "p",
        "run-description",
        "Aufträge, Eingaben und Ergebnisse sind an diesen Lauf gebunden.",
      );
    const code = /^([A-Z][A-Z0-9_]+):/.exec(reason)?.[1];
    if (!code) return el("p", "run-description", reason);
    const affected = snapshot.tasks.filter((task) => task.error?.code === code);
    const naming =
      code === "PROJECT_ISSUE_SCOPE" &&
      affected.length > 0 &&
      affected.every((task) => task.roleId === "naming-editor");
    return el(
      "div",
      "run-description",
      el(
        "p",
        "",
        naming
          ? "Namensprüfung blockiert – Korrektur erforderlich"
          : "Störung im Arbeitslauf – Details prüfen",
      ),
      affected.map((task) =>
        button(
          `${roleLabel(task.roleId)} · Auftrag ${task.id}`,
          () => showTaskDetail(task.id),
          "button button-small button-subtle",
        ),
      ),
      el(
        "details",
        "technical-reason",
        el("summary", "", "Technische Details"),
        el("pre", "source-text", reason),
        ...affected.map((task) =>
          el(
            "pre",
            "source-text",
            `${task.id}\n${task.error.code}: ${task.error.message}`,
          ),
        ),
      ),
    );
  }

  function overview() {
    const run = snapshot.run;
    const running = activeTasks();
    const queued = snapshot.tasks.filter((task) => task.status === "queued");
    const awaiting = snapshot.tasks.filter(
      (task) => task.status === "submitted",
    );
    const issues = snapshot.tasks.filter((task) =>
      ["failed", "stale", "changes_requested"].includes(task.status),
    );
    const accepted = snapshot.tasks.filter(
      (task) => task.status === "accepted",
    );
    const hero = run
      ? el(
          "section",
          "run-panel",
          el(
            "div",
            "",
            el("p", "eyebrow", "Aktueller Studiolauf"),
            statusBadge(run.status, runNames),
            el("h2", "", run.name),
            runReasonView(run.reason),
            el(
              "div",
              "run-meta",
              el("span", "", `Aktive Laufzeit ${duration(run.activeMs)}`),
              el(
                "span",
                "",
                `Bis zu ${run.limits.concurrency} gleichzeitig erlaubt`,
              ),
              el("span", "", `${num(running.length)} aktuell aktiv`),
              el(
                "span",
                "",
                `Grenze ${run.limits.maxTasks} Aufträge / ${run.limits.maxMinutes === null ? "keine Laufzeitgrenze" : duration(run.limits.maxMinutes * 60000)}`,
              ),
            ),
          ),
          runControls(),
        )
      : el(
          "section",
          "run-panel",
          el(
            "div",
            "",
            el("p", "eyebrow", "NETGRID Designstudio"),
            el("h2", "", "Der nächste Entwurf beginnt hier."),
            el(
              "p",
              "run-description",
              "Lege einen begrenzten Studiolauf an und verteile konkrete Prüf- oder Entwurfsaufträge an das Team.",
            ),
          ),
          button(
            "Ersten Lauf anlegen",
            showRunDialog,
            "button button-primary",
            !canWrite(),
          ),
        );
    const liveList = running.length
      ? taskList(running)
      : empty(
          "Keine aktive Bearbeitung",
          queued.length
            ? `${num(queued.length)} Aufgaben warten auf ihre Ausführung oder Abhängigkeiten.`
            : "Neue Aufträge werden hier sichtbar, sobald ein Agent sie übernimmt.",
          snapshot.run
            ? button(
                "Auftrag erstellen",
                () => showTaskDialog(),
                "button button-subtle",
                !canEnqueue(),
              )
            : null,
        );
    const taskIssues = [...issues, ...awaiting].slice(0, 6);
    const attention = taskIssues.length
      ? taskList(taskIssues)
      : empty(
          "Kein offener Eingriff",
          "Sperrgründe, fehlgeschlagene Aufträge und vorgelegte Ergebnisse werden hier gesammelt.",
        );
    const capabilities = el(
      "div",
      "panel-body",
      snapshot.capabilities.map((capability) =>
        el(
          "div",
          "capability",
          el(
            "div",
            "capability-title",
            el("h3", "", capability.name),
            badge(
              capability.available ? "Verfügbar" : "Noch nicht angebunden",
              capability.available ? "green" : "neutral",
            ),
          ),
          el("p", "", capability.reason),
        ),
      ),
    );
    return el(
      "div",
      "",
      hero,
      setSummary(),
      setProjectPanel(true),
      el(
        "div",
        "metric-grid",
        metric(
          snapshot.setProject
            ? "Kanonische Kartenentwürfe"
            : "Kartenkandidaten",
          snapshot.setProject
            ? snapshot.setProject.counts.cards
            : snapshot.cards.length,
          snapshot.setProject
            ? snapshot.setProject.counts.slots === 0
              ? "Setgerüst noch offen"
              : `${num(snapshot.setProject.counts.slots)} Plätze im übernommenen Setgerüst`
            : "Importierter Entwurfsbestand",
        ),
        metric(
          "In Bearbeitung",
          running.length,
          `${num(queued.length)} Aufgaben eingeplant`,
        ),
        metric(
          "Ergebnisse vorgelegt",
          awaiting.length,
          `${num(accepted.length)} Reviews angenommen`,
        ),
        metric(
          "Prüfung erforderlich",
          issues.length,
          "Fehler, Rückgaben oder veraltete Eingaben",
        ),
      ),
      el(
        "div",
        "two-columns",
        el(
          "div",
          "stack",
          panel(
            "Aktive Arbeit",
            liveList,
            "Konkrete Aufträge und letzter bestätigter Stand",
            button(
              "Alle Aufträge",
              () => navigate("team"),
              "button button-small button-subtle",
            ),
          ),
          panel("Aufmerksamkeit", attention, "Ergebnisse und offene Eingriffe"),
        ),
        el(
          "div",
          "stack",
          panel(
            "Werkzeugstand",
            capabilities,
            "Die tatsächlich angebundenen Fähigkeiten",
          ),
          usagePanel(),
        ),
      ),
      el(
        "div",
        "section-gap",
        panel(
          "Zuletzt im Studio",
          eventList(recentEvents(snapshot.events, 5)),
          "Letzte fünf gespeicherte Aktionen · neueste zuerst",
          button(
            "Verlauf öffnen",
            () => navigate("events"),
            "button button-small button-subtle",
          ),
        ),
      ),
      el(
        "p",
        "info-line",
        "Entwurfsreviews und Namensprüfungen sind theoretische Beurteilungen. Spielbarkeit, KI-Nutzbarkeit und Balance durch Partien benötigen eigene Nachweise.",
      ),
    );
  }

  function usagePanel() {
    const run = snapshot.run;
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
        usageCoverageNotice(snapshot.usageCoverage),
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

  function setReviewTasks() {
    return snapshot.tasks.filter(
      (task) => task.roleId === "set-reviewer" && task.cardId === null,
    );
  }

  function setSummary() {
    const tasks = setReviewTasks();
    const latest = tasks.at(-1);
    const brief = snapshot.setBrief;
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

  function setlineView() {
    const brief = snapshot.setBrief;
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
    const corpus = snapshot.cards.filter((item) => item.side === "corp").length;
    const runners = snapshot.cards.filter(
      (item) => item.side === "runner",
    ).length;
    const groups = new Set(snapshot.cards.map((item) => item.group));
    const globalComments = snapshot.events.filter(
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
            !canWrite() || !snapshot.run,
          ),
          button(
            "Setprüfung beauftragen",
            () => showTaskDialog(null, "set-reviewer"),
            "button button-primary",
            !canEnqueue() || !role("set-reviewer")?.executable,
          ),
        ),
      ),
      setProjectPanel(true),
      el(
        "div",
        "metric-grid",
        metric(
          snapshot.setProject
            ? "Importierte Anregungsquellen"
            : "Kandidaten im Set",
          snapshot.cards.length,
          "Aktueller importierter Entwurfsbestand",
        ),
        metric(
          snapshot.setProject ? "Korp-Quellen" : "Korp-Karten",
          corpus,
          "Importierter Entwurfsbestand der Korp",
        ),
        metric(
          snapshot.setProject ? "Runner-Quellen" : "Runner-Karten",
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
                  `${num(snapshot.cards.filter((item) => item.group === group).length)} Kandidaten`,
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
  const rarityNames = { common: "Common", uncommon: "Uncommon", rare: "Rare" };

  function setProjectPanel(compact) {
    if (!Object.hasOwn(snapshot, "setProject"))
      return panel(
        "Dauerhafter Setauftrag",
        empty(
          "Status nicht verfügbar",
          "Der Controller hat keinen Setauftragsstatus übermittelt. Projektbefehle sind mit diesem Stand gesperrt.",
        ),
      );
    const current = snapshot.setProject;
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
          !canWrite(),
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
          !canWrite(),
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
        ["Offene Befunde", num(current.counts.open)],
        [
          "Aktuelle Vorschläge",
          proposedCards().error
            ? "Nicht prüfbar – Diagnose unter Karten"
            : num(proposedCards().cards.length),
        ],
        [
          "Gleichzeitig erlaubt",
          `Bis zu ${num(snapshot.run?.limits.concurrency ?? 0)}`,
        ],
        ["Aktuell aktiv", num(activeTasks().length)],
      ]),
      current.reason &&
        !(currentView === "overview" && current.reason === snapshot.run?.reason)
        ? runReasonView(current.reason)
        : null,
      el(
        "p",
        "info-line",
        current.counts.cards > 0
          ? "Diese Fassungen sind als Designentwurf übernommen. Spielbarkeit, Balance und Illustrationen benötigen eigene Nachweise."
          : "Noch keine Kartenfassung wurde in den Setentwurf übernommen. Vorgelegte Vorschläge, experimentelle Umsetzungen und erste Partien werden getrennt nachgewiesen.",
      ),
      controls,
      el(
        "p",
        "info-line",
        "Das Team plant Aufgaben und unabhängige Abnahmen selbst. Einzelne manuelle Aufträge und Annahmen stehen innerhalb dieses Setauftrags nicht zur Verfügung.",
      ),
    );
    if (currentView === "setline") {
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
          "Karten und Vorschläge öffnen",
          () => {
            showingSourceCandidates = false;
            navigate("cards");
          },
          "button button-subtle",
        ),
      );
    else {
      body.append(el("p", "section-gap", current.project.goal));
      const skeleton = current.artifacts.find(
        (revision) => revision.content.kind === "set_skeleton",
      )?.content;
      if (skeleton) {
        const slots = skeleton.slots.filter((slot) => slot.state === "active");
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
            el(
              "div",
              "card-tile-banner",
              el("span", "card-id", slot.id),
              el("span", "card-side", slot.side === "corp" ? "KORP" : "RUNNER"),
            ),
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
    return [snapshot.run, ...snapshot.previousRuns.slice().reverse()].filter(
      (run) => run?.status === "review_ready",
    );
  }

  function proposedCards() {
    if (proposalSnapshot === snapshot) return proposalState;
    proposalSnapshot = snapshot;
    try {
      const current = snapshot.setProject;
      if (!current) return (proposalState = { cards: [], error: null });
      const source = cardResources.proposals;
      if (source.error) throw new Error(source.error);
      const data = source.data;
      if (
        !data ||
        data.projectId !== current.project.id ||
        data.runId !== current.runId ||
        data.setRevision !== current.project.setRevision ||
        !Array.isArray(data.proposals)
      )
        throw new Error(
          "Gespeicherte Vorschläge gehören nicht zum aktuellen Setauftrag und Setstand. Stand erneut laden.",
        );
      const slots = current.artifacts.find(
        (r) => r.content.kind === "set_skeleton",
      )?.content.slots;
      const tasks = snapshot.tasks.filter(
        (task) =>
          task.workflow?.projectId === current.project.id &&
          task.runId === current.runId &&
          task.workflow.kind === "design" &&
          ["submitted", "accepted"].includes(task.status),
      );
      const expected = tasks.flatMap(
        (task) => task.workflow.proposedRevisionIds,
      );
      if (
        new Set(expected).size !== expected.length ||
        expected.length !== data.proposals.length ||
        data.proposals.some((p) => !expected.includes(p.revision?.id))
      )
        throw new Error(
          "Taskstand und gespeicherte Vorschlagsfassungen stimmen nicht überein. Stand erneut laden.",
        );
      const latest = new Map();
      for (const entry of data.proposals) {
        const revision = entry.revision;
        const task = tasks.find((t) => t.id === entry.taskId);
        const content = revision?.content;
        const slot = slots?.find(
          (s) => s.id === content?.slotId && s.state === "active",
        );
        if (
          !task ||
          !slot ||
          content?.kind !== "card" ||
          revision.projectId !== current.project.id ||
          revision.artifactId !== "card:" + content.slotId ||
          !task.workflow.targetIds.includes(revision.artifactId) ||
          !task.workflow.proposedRevisionIds.includes(revision.id) ||
          revision.author?.taskId !== task.id ||
          revision.author.inputHash !== task.inputHash ||
          revision.author.sessionId !== task.sessionId ||
          revision.author.roleId !== task.roleId ||
          !/^[0-9a-f]{64}$/.test(revision.hash) ||
          slot.side !== content.side ||
          slot.cardType !== content.cardType
        )
          throw new Error(
            "Widersprüchliche Autoren-, Slot- oder Hashbindung im Vorschlagsbeleg.",
          );
        const time = Date.parse(task.startedAt || task.createdAt);
        if (!Number.isFinite(time))
          throw new Error("Vorschlagsreihenfolge ist nicht zeitlich gebunden.");
        const candidate = {
          slot,
          content,
          task,
          revisionId: revision.id,
          revision,
          time,
        };
        const previous = latest.get(revision.artifactId);
        if (
          !previous ||
          revision.baseSetRevision > previous.revision.baseSetRevision ||
          (revision.baseSetRevision === previous.revision.baseSetRevision &&
            time > previous.time)
        )
          latest.set(revision.artifactId, candidate);
        else if (time === previous.time && task.id !== previous.task.id)
          throw new Error(
            "Mehrdeutige neueste Vorschlagsfassung für denselben Slot.",
          );
      }
      return (proposalState = {
        cards: [...latest.values()].sort((a, b) =>
          a.content.slotId.localeCompare(b.content.slotId),
        ),
        error: null,
      });
    } catch (error) {
      return (proposalState = { cards: null, error: error.message });
    }
  }

  function loadCardResources(force = false) {
    if (cardResourcesPromise && !force) return cardResourcesPromise;
    cardResourcesPromise = Promise.allSettled([
      request("/api/artworks").then((value) => {
        if (
          value?.schemaVersion !== "netgrid.set-design-art-assets.v1" ||
          value.setId !== "maintenance-window" ||
          !Array.isArray(value.assets)
        )
          throw new Error("Ungültiger Bildmanifestvertrag.");
        const ids = new Set();
        for (const asset of value.assets) {
          if (
            !/^[a-z0-9][a-z0-9-]{0,127}$/.test(asset.id) ||
            ids.has(asset.id) ||
            asset.status !== "draft" ||
            typeof asset.cardId !== "string" ||
            !/^[0-9a-f]{64}$/.test(asset.artifactHash) ||
            !/^[0-9a-f]{64}$/.test(asset.sha256) ||
            asset.imageUrl !==
              `/api/artworks/${asset.id}/${asset.sha256}.png` ||
            typeof asset.title?.de !== "string" ||
            typeof asset.title?.en !== "string" ||
            typeof asset.brief !== "string"
          )
            throw new Error(
              "Bildkennung, Entwurfsbindung oder Bildadresse ist widersprüchlich.",
            );
          ids.add(asset.id);
        }
        return value;
      }),
      request("/api/card-evidence").then((value) => {
        if (
          value?.schemaVersion !== "netgrid.set-design-external-evidence.v1" ||
          !Array.isArray(value.records)
        )
          throw new Error(
            "Ungültiger Vertrag für experimentelle Kartennachweise.",
          );
        return value;
      }),
      request("/api/card-proposals").then((value) => {
        if (
          !value ||
          !Array.isArray(value.proposals) ||
          !Array.isArray(value.reviewTasks) ||
          !("projectId" in value) ||
          !("runId" in value)
        )
          throw new Error("Gespeicherte Vorschlagsbelege sind unvollständig.");
        return value;
      }),
    ]).then((results) => {
      for (const [index, key] of [
        "artworks",
        "evidence",
        "proposals",
      ].entries()) {
        const result = results[index];
        cardResources[key] =
          result.status === "fulfilled"
            ? { data: result.value, error: null }
            : { data: null, error: result.reason.message };
      }
      proposalSnapshot = null;
      return cardResources;
    });
    return cardResourcesPromise;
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
    const current = snapshot.setProject;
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
              task.workflow?.projectId === snapshot.setProject?.project.id &&
              task.workflow.targetIds.includes(cardId) &&
              task.workflow.reviewedRevisionHashes.includes(hash) &&
              task.workflow.reviewedSlotHashes[cardId] === slotHash &&
              task.status === "accepted" &&
              task.acceptance?.decision === "accept" &&
              task.acceptance.reviewerSessionId !== task.sessionId &&
              task.acceptance.reviewerRoleId !== task.roleId,
          )
        : [];
    const returned = reviews.some((task) => task.result?.verdict === "revise");
    const report = reviews.some((task) => task.result?.verdict === "pass");
    line(
      returned
        ? "Regelprüfung: Überarbeitung verlangt"
        : report
          ? "Regelprüfung: aktuelle Fassung geprüft"
          : "Regelprüfung: noch kein aktueller Nachweis",
      returned ? "text-warning" : "",
    );
    if (cardResources.evidence.error)
      line("Umsetzungs-/Spielnachweise nicht prüfbar", "text-warning");
    else {
      const records = cardResources.evidence.data.records.filter(
        (r) => r.cardId === cardId,
      );
      const exact = records.find((r) => r.artifactHash === hash);
      if (exact) {
        line("Experimentell im Testset implementiert");
        line("Erste Spieltests abgeschlossen · keine Balancefreigabe");
      } else if (records.length) {
        line("Frühere Fassung: experimentell implementiert");
        line("Frühere Fassung: erste Spieltests abgeschlossen");
      } else {
        line("Experimentelle Umsetzung: noch kein Nachweis");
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
      snapshot.setProject?.artifacts.some(
        (r) => r.id === revision.id && r.hash === revision.hash,
      );
    line(
      adopted
        ? "Kanonisch als Setentwurf übernommen"
        : "Noch nicht kanonisch ins Set übernommen",
    );
    return node;
  }

  async function showCardResources(body, artworkArea, slot, revision, context) {
    await loadCardResources();
    if (!body.isConnected) return;
    const cardId = `card:${slot.id}`;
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
              el("code", "artwork-binding", `Bildquelle ${asset.artifactHash}`),
            ),
          ),
        );
      }
      artworkArea.append(grid);
    }
    if (context.kind === "tested") return;
    const section = el(
      "section",
      "result-section experimental-evidence",
      el("h3", "", "Experimentelle Umsetzung und Nachweise"),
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
            "Für diese Karte liegen hier noch keine experimentellen Implementierungs- oder Spielnachweise vor.",
          ),
        );
      for (const record of records) {
        const exact = record.artifactHash === revision?.hash;
        section.append(
          el(
            "p",
            exact ? "info-line" : "review-note",
            exact
              ? "Nachweise für genau diese Entwurfsfassung. Keine Set- oder Produktionsfreigabe."
              : "Nachweise einer früheren Entwurfsfassung. Sie gelten nicht pauschal für den aktuellen Vorschlag oder die übrigen Setkarten.",
          ),
          definitions([
            [
              "Experimentelle Umsetzung",
              `Definition ${record.implementation.cardDefinitionId} · ausschließlich Testset`,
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
            [
              "Erste Spieltests",
              `${num(record.games.controlGames)} Kontroll- und ${num(record.games.candidateGames)} Kandidatenpartien abgeschlossen`,
            ],
            [
              "Ergebnisse / Replay",
              `${num(record.games.regularResults)} reguläre Ergebnisse · ${num(record.games.replayPassed)} geprüfte Replays · ${num(record.games.illegalActions)} illegale Aktionen`,
            ],
            ["Gebundene Fassung", record.artifactHash],
            ["Paarungen", record.games.pairingIds.join(" · ")],
          ]),
          el(
            "ul",
            "evidence-limitations",
            record.limitations.map((text) => el("li", "", text)),
          ),
          button(
            "Getestete Fassung ansehen",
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

  function cardCollections() {
    const proposals = proposedCards();
    const current = snapshot.setProject;
    return el(
      "div",
      "card-collections",
      ...[
        [
          "proposals",
          current
            ? `${proposals.error ? "Nicht prüfbar" : num(proposals.cards.length)} vorgeschlagene Karten`
            : "Neue Vorschläge",
          !showingSourceCandidates && cardCollection === "proposals",
        ],
        [
          "accepted",
          current
            ? `${num(current.counts.cards)}/${num(current.counts.slots)} übernommen`
            : "Übernommener Setstand",
          !showingSourceCandidates && cardCollection === "accepted",
        ],
        [
          "sources",
          `${num(snapshot.cards.length)} importierte Vorentwürfe`,
          showingSourceCandidates || !current,
        ],
      ]
        .filter(([kind]) => current || kind === "sources")
        .map(([kind, label, selected]) => {
          const node = button(
            label,
            () => {
              showingSourceCandidates = kind === "sources";
              cardCollection = kind;
              selectedCardId = null;
              render();
            },
            `button ${selected ? "button-primary" : "button-subtle"}`,
          );
          node.setAttribute("aria-pressed", String(selected));
          return node;
        }),
    );
  }

  function proposalCardsView() {
    const state = proposedCards();
    if (state.error)
      return el(
        "section",
        "panel panel-body",
        el("h3", "", "Vorschläge nicht prüfbar"),
        el("p", "form-error", state.error),
        button(
          "Diesen Stand neu prüfen",
          () => void refresh(),
          "button button-subtle",
        ),
      );
    return el(
      "section",
      "",
      sectionHeading(
        "Aktuelle Kartenvorschläge",
        `${num(state.cards.length)} neueste vorgelegte Fassungen · getrennt vom übernommenen Setbestand`,
      ),
      el(
        "p",
        "info-line",
        `${num(snapshot.setProject.counts.cards)}/${num(snapshot.setProject.counts.slots)} übernommen zählt ausschließlich den kanonischen Setentwurf. Vorgelegte Entwürfe und experimentelle Umsetzungen haben einen eigenen Stand.`,
      ),
      state.cards.length
        ? el(
            "div",
            "card-grid",
            state.cards.map((draft) => {
              const tile = button(
                "",
                () =>
                  showProjectCard(draft.slot, draft.revision, {
                    kind: "proposal",
                  }),
                "card-tile",
              );
              tile.dataset.side = draft.content.side;
              tile.append(
                el(
                  "div",
                  "card-tile-banner",
                  el("span", "card-id", draft.content.slotId),
                  el(
                    "span",
                    "card-side",
                    draft.content.side === "corp" ? "KORP" : "RUNNER",
                  ),
                ),
                el(
                  "div",
                  "card-tile-body",
                  el("h3", "", draft.content.texts.de.title),
                  el("p", "card-tile-subtitle", draft.content.texts.en.title),
                  badge("Vorgeschlagene Fassung", "blue"),
                  el(
                    "p",
                    "text-small text-muted",
                    `${designTypeNames[draft.content.cardType]} · ${roleLabel(draft.task.roleId)}`,
                  ),
                  cardStages(
                    `card:${draft.content.slotId}`,
                    draft.revision,
                    "proposal",
                  ),
                ),
              );
              return tile;
            }),
          )
        : empty(
            "Noch keine aktuellen Kartenvorschläge",
            "Die importierten Vorentwürfe sind über den Bestandswähler weiterhin vollständig zugänglich.",
          ),
    );
  }

  function showProjectDialog() {
    const available = projectMacroRuns();
    const source = select(
      available.map((run) => [run.id, run.name]),
      available[0]?.id,
    );
    const titleDe = input("text", "Deutscher Arbeitstitel", "Wartungsfenster");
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

  function showProjectCard(slot, revision, context = { kind: "accepted" }) {
    const content = revision?.content;
    const node = dialog(
      `${context.kind === "tested" ? "Getestete Fassung · " : context.kind === "proposal" ? "Vorschlag · " : ""}${content ? content.texts.de.title : slot.id}`,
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
      context.kind === "tested"
        ? el(
            "p",
            "info-line",
            "Vollständiger getesteter Kartensnapshot; aktuelle Slotfunktion und Rarität werden nicht auf diese frühere Fassung übertragen.",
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
        el("div", "card-language-and-art section-gap", languages, artworkArea),
        el("h3", "section-gap", "Designnotizen"),
        el("p", "", content.designNotes),
        el(
          "p",
          "info-line",
          context.kind === "proposal"
            ? "Vorgeschlagene Fassung; noch nicht als Setkarte übernommen. Eine Ergebnisannahme ist keine Design-, Spiel- oder Balancefreigabe."
            : context.kind === "tested"
              ? "Getrennte getestete Entwurfsfassung. Diese Nachweise gelten nur für genau diese Fassung im experimentellen Testset."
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

  function definitions(items) {
    return el(
      "dl",
      "definition-list",
      items.flatMap(([label, value]) => [
        el("dt", "", label),
        el("dd", "", value),
      ]),
    );
  }

  function taskList(tasks) {
    return el(
      "ul",
      "row-list",
      tasks.map((task) => el("li", "", makeTaskRow(task))),
    );
  }

  function taskTouchesCard(task, cardId) {
    return (
      task.cardId === cardId ||
      (Array.isArray(task.reviewOf) &&
        task.reviewOf.some((taskId) =>
          snapshot.tasks.some(
            (reviewed) => reviewed.id === taskId && reviewed.cardId === cardId,
          ),
        ))
    );
  }

  function makeTaskRow(task) {
    const node = button(
      "",
      () => showTaskDetail(task.id),
      "list-row list-row-button",
    );
    node.append(
      el(
        "div",
        "",
        el("p", "list-row-title", roleLabel(task.roleId)),
        el("p", "list-row-detail", taskScopeLabel(task)),
        el("p", "list-row-detail", task.objective),
      ),
      statusBadge(task.status),
    );
    return node;
  }

  function cardsView() {
    if (snapshot.setProject && !showingSourceCandidates)
      return el(
        "div",
        "",
        sectionHeading(
          "Karten im Studio",
          "Vorentwürfe, aktuelle Vorschläge und übernommener Setstand sind getrennte Arbeitsstände.",
        ),
        cardCollections(),
        cardCollection === "accepted"
          ? setProjectPanel(false)
          : proposalCardsView(),
        ...["artworks", "evidence"]
          .filter((key) => cardResources[key].error)
          .map((key) =>
            el(
              "p",
              "form-error",
              `${key === "artworks" ? "Bildnachweise" : "Experimentelle Nachweise"}: ${cardResources[key].error}`,
            ),
          ),
      );
    if (selectedCardId) {
      const item = card(selectedCardId);
      if (item) return cardDetail(item);
      selectedCardId = null;
    }
    const search = input(
      "text",
      "Karte oder Kennung suchen",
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
    const group = select(
      [
        ["all", "Alle Gruppen"],
        ["pilot", "Pilotgruppe"],
        ["redline-override", "Redline / Override"],
      ],
      cardGroup,
      "card-group",
    );
    group.addEventListener("change", () => {
      cardGroup = group.value;
      render();
    });
    const filtered = snapshot.cards.filter(
      (item) =>
        (cardSide === "all" || item.side === cardSide) &&
        (cardGroup === "all" || item.group === cardGroup) &&
        `${item.id} ${item.title}`
          .toLocaleLowerCase("de")
          .includes(cardSearch.toLocaleLowerCase("de")),
    );
    return el(
      "div",
      "",
      cardCollections(),
      sectionHeading(
        "Importierte Vorentwürfe",
        `${num(snapshot.cards.length)} ursprüngliche Ideen · ${num(filtered.length)} in dieser Ansicht · keine übernommenen Setkarten`,
        snapshot.setProject
          ? button(
              "Setentwurf anzeigen",
              () => {
                showingSourceCandidates = false;
                render();
              },
              "button button-subtle",
            )
          : null,
      ),
      el(
        "div",
        "filters",
        filterField("Suche", search),
        filterField("Seite", side),
        filterField("Kandidatengruppe", group),
      ),
      filtered.length
        ? el("div", "card-grid", filtered.map(cardTile))
        : el(
            "section",
            "panel",
            empty(
              "Keine passenden Karten",
              "Passe Suche oder Filter an. Der importierte Bestand bleibt unverändert.",
            ),
          ),
      el(
        "p",
        "info-line",
        "Die Galerie zeigt gebundene Entwürfe. Ein angenommenes Review übernimmt keine Karte automatisch in den spielbaren Kartenpool.",
      ),
    );
  }

  function cardTile(item) {
    const tasks = snapshot.tasks.filter((task) =>
      taskTouchesCard(task, item.id),
    );
    const tile = button(
      "",
      () => {
        selectedCardId = item.id;
        render();
        $("#main").focus();
      },
      "card-tile",
    );
    tile.dataset.side = item.side;
    tile.append(
      el(
        "div",
        "card-tile-banner",
        el("span", "card-id", item.id),
        el("span", "card-side", item.side === "corp" ? "KORP" : "RUNNER"),
      ),
      el(
        "div",
        "card-tile-body",
        el("h3", "", item.title),
        el(
          "p",
          "card-tile-subtitle",
          `${groupLabel(item.group)} · Fassung ${item.revision}`,
        ),
        el(
          "div",
          "badges",
          badge(
            `Regeln: ${gateLabel(item.gates.rules)}`,
            gateTone(item.gates.rules),
          ),
          badge(
            `Balance: ${gateLabel(item.gates.balance)}`,
            gateTone(item.gates.balance),
          ),
        ),
        el(
          "div",
          "card-tile-foot",
          el("span", "", `${num(tasks.length)} Aufträge`),
          el(
            "span",
            "",
            `${num(tasks.filter((task) => task.status === "running").length)} aktiv`,
          ),
        ),
        cardStages(item.id, null, "source"),
      ),
    );
    return tile;
  }

  function gateLabel(value) {
    const labels = {
      open: "Offen",
      pending: "Offen",
      passed: "Geprüft",
      pass: "Geprüft",
      accepted: "Geprüft",
      not_implemented: "Nicht implementiert",
      not_tested: "Nicht getestet",
      not_evaluated: "Nicht bewertet",
      unknown: "Ungeklärt",
      missing: "Fehlt",
      stale: "Veraltet",
      failed: "Fehlgeschlagen",
      draft: "Entwurf",
      review: "Im Review",
      proposed: "Vorgeschlagen",
    };
    return labels[value] || value;
  }
  function gateTone(value) {
    return ["passed", "pass", "accepted"].includes(value)
      ? "green"
      : ["failed", "blocked"].includes(value)
        ? "red"
        : ["stale", "review"].includes(value)
          ? "amber"
          : "neutral";
  }

  function cardDetail(item) {
    const tasks = snapshot.tasks.filter((task) =>
      taskTouchesCard(task, item.id),
    );
    const relatedEvents = snapshot.events.filter(
      (event) =>
        event.cardId === item.id ||
        tasks.some((task) => task.id === event.taskId),
    );
    const context = el(
      "details",
      "context-details",
      el("summary", "", "Gemeinsamen Entwurfskontext anzeigen"),
      el("pre", "source-text", item.context),
    );
    const originalSource = el(
      "details",
      "original-source",
      el("summary", "", "Originaldokument anzeigen"),
      el("pre", "source-text", item.body),
      context,
    );
    const sourceBody = el(
      "div",
      "panel-body",
      originalSource,
      el(
        "div",
        "source-binding",
        el("p", "", `${item.sourcePath}:${item.sourceLine}`),
        el("p", "mono", `Karte ${item.hash}`),
        el("p", "mono", `Quelle ${item.sourceHash}`),
      ),
    );
    const language = select(
      [
        ["de", "Deutsch"],
        ["en", "English"],
      ],
      cardLocale,
      "card-text-language",
    );
    language.addEventListener("change", () => {
      cardLocale = language.value;
      render();
    });
    const localized = item.texts?.[cardLocale];
    const localizedBody = localized
      ? el("div", "panel-body", localeTextNode(localized))
      : el(
          "div",
          "panel-body",
          el(
            "div",
            "locale-missing",
            el(
              "h3",
              "",
              cardLocale === "en"
                ? "Englischer Kartentext fehlt"
                : "Deutscher Kartentext fehlt",
            ),
            el(
              "p",
              "",
              "Für diese Sprache ist noch keine gebundene Textfassung vorhanden. Ein zweisprachiger Textauftrag kann einen überprüfbaren Vorschlag liefern.",
            ),
          ),
        );
    const gatesBody = el(
      "div",
      "panel-body",
      el(
        "div",
        "gates",
        Object.entries(item.gates).map(([key, value]) =>
          el(
            "div",
            "gate",
            el("span", "", gateNames[key] || key),
            badge(gateLabel(value), gateTone(value)),
          ),
        ),
      ),
    );
    const mainColumn = el(
      "div",
      "stack",
      panel(
        "Kartentext",
        localizedBody,
        "Getrennte Sprachfassungen des neuen Entwurfs",
        filterField("Sprache des Kartentexts", language),
      ),
      panel(
        "Quellakte und Bindungen",
        sourceBody,
        "Regeln und Begründungen aus der importierten Quelle",
      ),
      panel(
        "Aufträge & Reviews",
        tasks.length
          ? taskList([...tasks].reverse())
          : empty(
              "Noch kein Kartenreview",
              "Erstelle einen konkreten Auftrag für eine der Design- oder Prüfrollen.",
            ),
      ),
    );
    const sideColumn = el(
      "div",
      "stack",
      panel(
        "Getrennte Prüfstände",
        gatesBody,
        "Jeder Nachweis hat eine eigene Aussagekraft",
      ),
      panel(
        "Kartenverlauf",
        eventList(recentEvents(relatedEvents, 6)),
        "Zugeordnete Aktivitäten · neueste zuerst",
      ),
    );
    return el(
      "div",
      "",
      button(
        "Zur Kartenübersicht",
        () => {
          selectedCardId = null;
          render();
        },
        "button button-small button-subtle",
      ),
      el(
        "div",
        "detail-header",
        el(
          "div",
          "",
          el(
            "div",
            "badges",
            badge(item.id),
            badge(item.side === "corp" ? "Korp" : "Runner"),
            badge(groupLabel(item.group)),
          ),
          el("h2", "", item.title),
          el(
            "p",
            "detail-meta",
            `Entwurfsfassung ${item.revision} · ${num(tasks.length)} zugeordnete Aufträge`,
          ),
        ),
        el(
          "div",
          "button-row",
          button(
            "Auftrag erstellen",
            () => showTaskDialog(item.id),
            "button button-primary",
            !canEnqueue(),
          ),
          button(
            "DE/EN-Texte prüfen",
            () => showTaskDialog(item.id, "rules-editor", "localization"),
            "button button-subtle",
            !canEnqueue() || !role("rules-editor")?.executable,
          ),
          button(
            "Kommentar",
            () => showCommentDialog(item.id),
            "button button-subtle",
            !canWrite(),
          ),
        ),
      ),
      el("div", "two-columns", mainColumn, sideColumn),
      el(
        "p",
        "info-line",
        "Überarbeitungen in Agentenergebnissen sind ausdrücklich Vorschläge. Quelltext und vorgeschlagene Fassung werden getrennt angezeigt; eine theoretische Beurteilung belegt keine Spielstärke.",
      ),
    );
  }

  function teamView() {
    const stateSelect = select(
      [["all", "Alle Aufträge"], ...Object.entries(taskNames)],
      taskFilter,
      "task-filter",
    );
    stateSelect.setAttribute("aria-label", "Aufträge nach Status filtern");
    stateSelect.addEventListener("change", () => {
      taskFilter = stateSelect.value;
      render();
    });
    const tasks = snapshot.tasks.filter(
      (task) => taskFilter === "all" || task.status === taskFilter,
    );
    return el(
      "div",
      "",
      sectionHeading(
        "Fachrollen im Studio",
        "Aufgaben werden innerhalb der eingestellten Parallelität ausgeführt.",
        button(
          "Auftrag erstellen",
          () => showTaskDialog(),
          "button button-primary",
          !canEnqueue(),
        ),
      ),
      el("div", "team-grid", snapshot.roles.map(roleTile)),
      el(
        "div",
        "section-gap",
        sectionHeading(
          "Auftragsübersicht",
          `${num(tasks.length)} Aufträge in dieser Ansicht`,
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
    const tasks = snapshot.tasks.filter((task) => task.roleId === item.id);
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

  function runsView() {
    const runs = [
      snapshot.run,
      ...(snapshot.previousRuns || []).slice().reverse(),
    ].filter(Boolean);
    return el(
      "div",
      "",
      sectionHeading(
        "Gespeicherte Läufe",
        "Ziele, Ergebnisse und gemessener Verbrauch bleiben über Arbeitsrunden hinweg nachvollziehbar.",
      ),
      runs.length
        ? el(
            "div",
            "findings",
            runs.map((run) =>
              el(
                "article",
                "panel",
                el(
                  "div",
                  "badges",
                  statusBadge(run.status, runNames),
                  run.id === snapshot.run?.id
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
                  ["Gemessene Tokens", num(run.usage.input + run.usage.output)],
                ]),
                run.reason ? el("p", "info-line", run.reason) : null,
                button(
                  "Laufakte öffnen",
                  () => void showRunDetail(run.id),
                  "button button-subtle",
                  !connected,
                ),
              ),
            ),
          )
        : empty("Noch kein Lauf", "Ein angelegter Lauf erscheint hier."),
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
            el("p", "result-summary", task.objective),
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
        "Keine Aufträge in dieser Ansicht",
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
                  task.objective,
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
    const qualityTasks = snapshot.tasks.filter((task) =>
      isQualityRole(task.roleId),
    );
    const findings = qualityTasks.flatMap((task) =>
      task.result
        ? task.result.findings.map((finding) => ({ task, finding }))
        : [],
    );
    const qualityRole = snapshot.roles.find((item) => isQualityRole(item.id));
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
                findings.map(({ task, finding }) => findingNode(finding, task)),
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

  function findingNode(finding, task) {
    return el(
      "article",
      "finding",
      el(
        "div",
        "badges",
        statusBadge(finding.severity, severityNames),
        badge(finding.category),
      ),
      el("h3", "", finding.observation),
      el("span", "finding-label", "Beleg"),
      el("p", "", finding.evidence),
      el("span", "finding-label", "Empfehlung"),
      el("p", "", finding.recommendation),
      task
        ? el(
            "div",
            "section-gap",
            button(
              `${roleLabel(task.roleId)} · ${taskNames[task.status] || task.status}`,
              () => showTaskDetail(task.id),
              "button button-small button-subtle",
            ),
          )
        : null,
    );
  }

  function eventsView() {
    return el(
      "div",
      "",
      sectionHeading(
        "Arbeitsverlauf",
        `${num(snapshot.events.length)} gespeicherte Ereignisse im geladenen Ausschnitt`,
        badge("Neueste zuerst", "blue"),
      ),
      el("section", "panel", eventList(recentEvents(snapshot.events))),
      el(
        "p",
        "info-line",
        "Der Verlauf zeigt gespeicherte Aktivitäten und ausdrücklich ausgegebene Ergebnisse. Fehler und Unterbrechungen bleiben sichtbar.",
      ),
    );
  }

  function recentEvents(events, limit = events.length) {
    return [...events]
      .sort((left, right) => right.id - left.id)
      .slice(0, limit);
  }

  function eventList(events) {
    if (!events.length)
      return empty(
        "Noch keine Ereignisse",
        "Bestätigte Aktionen des Controllers und der Agenten werden hier sichtbar.",
      );
    return el(
      "div",
      "",
      events.map((event) =>
        el(
          "div",
          "event-row",
          el("time", "timestamp", date(event.at)),
          el(
            "div",
            "",
            el("p", "event-message", event.message),
            el("p", "event-type", event.type),
          ),
          event.taskId &&
            snapshot.tasks.some((task) => task.id === event.taskId)
            ? button(
                "Auftrag",
                () => showTaskDetail(event.taskId),
                "button button-small button-subtle",
              )
            : null,
        ),
      ),
    );
  }

  function render() {
    if (!snapshot) {
      updateConnection();
      return;
    }
    const focused = document.activeElement;
    const focusId = focused?.id;
    const selection =
      focused instanceof HTMLInputElement
        ? [focused.selectionStart, focused.selectionEnd]
        : null;
    $("#page-title").textContent = viewNames[currentView];
    $("#page-eyebrow").textContent = snapshot.run
      ? snapshot.run.name
      : "Arbeitsbereich";
    for (const link of document.querySelectorAll("#navigation a")) {
      if (link.dataset.view === currentView)
        link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    $("#nav-card-count").textContent =
      snapshot.setProject && !showingSourceCandidates
        ? `${num(snapshot.setProject.counts.cards)} übernommen · ${proposedCards().error ? "?" : num(proposedCards().cards.length)} Vorschläge`
        : num(snapshot.cards.length);
    const activeCount = snapshot.tasks.filter(
      (task) => task.status === "running" || task.status === "queued",
    ).length;
    $("#nav-task-count").textContent = activeCount ? num(activeCount) : "";
    const views = {
      overview,
      setline: setlineView,
      cards: cardsView,
      team: teamView,
      quality: qualityView,
      events: eventsView,
      runs: runsView,
    };
    $("#main").replaceChildren(views[currentView]());
    updateConnection();
    if (focusId && !$("#dialog-root dialog[open]")) {
      const replacement = document.getElementById(focusId);
      if (replacement) {
        replacement.focus({ preventScroll: true });
        if (
          selection &&
          replacement instanceof HTMLInputElement &&
          replacement.type === "text"
        )
          replacement.setSelectionRange(selection[0], selection[1]);
      }
    }
  }

  function navigate(view) {
    location.hash = view;
  }
  function route() {
    const requested = location.hash.slice(1);
    currentView = Object.hasOwn(viewNames, requested) ? requested : "overview";
    if (currentView !== "cards") selectedCardId = null;
    render();
  }

  function input(type, placeholder, value, id) {
    const node = el("input");
    node.type = type;
    node.placeholder = placeholder;
    if (value !== undefined) node.value = value;
    if (id) node.id = id;
    return node;
  }
  function select(items, value, id) {
    const node = el("select");
    for (const [key, label] of items) {
      const option = el("option", "", label);
      option.value = key;
      node.append(option);
    }
    if (value !== undefined) node.value = value;
    if (id) node.id = id;
    return node;
  }
  function field(label, control, help) {
    return el(
      "label",
      "form-field",
      el("span", "", label),
      control,
      help ? el("small", "", help) : null,
    );
  }
  function filterField(label, control) {
    return el("label", "filter-field", el("span", "", label), control);
  }

  function dialog(title, wide = false) {
    const node = el("dialog", `dialog${wide ? " dialog-wide" : ""}`);
    const heading = el("h2", "", title);
    heading.id = `dialog-${crypto.randomUUID()}`;
    node.setAttribute("aria-labelledby", heading.id);
    const close = button("×", () => node.close(), "dialog-close");
    close.setAttribute("aria-label", "Dialog schließen");
    node.append(el("div", "dialog-header", heading, close));
    node.addEventListener("close", () => node.remove());
    $("#dialog-root").append(node);
    return node;
  }

  function formDialog(
    title,
    description,
    content,
    submitText,
    onSubmit,
    wide = false,
  ) {
    const node = dialog(title, wide);
    const form = el("form");
    const error = el("p", "form-error");
    error.hidden = true;
    error.setAttribute("role", "alert");
    const body = el(
      "div",
      "dialog-body",
      description ? el("p", "", description) : null,
      content,
      error,
    );
    const submit = el("button", "button button-primary", submitText);
    submit.type = "submit";
    form.append(
      body,
      el(
        "div",
        "dialog-actions",
        button("Schließen", () => node.close(), "button button-subtle"),
        submit,
      ),
    );
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      error.hidden = true;
      const buttons = [...node.querySelectorAll("button")];
      buttons.forEach((item) => {
        item.disabled = true;
      });
      const previousText = submit.textContent;
      submit.textContent = "Wird übermittelt …";
      try {
        await onSubmit();
        node.close();
      } catch (failure) {
        error.textContent = failure.message;
        error.hidden = false;
        buttons.forEach((item) => {
          item.disabled = false;
        });
        submit.textContent = previousText;
        error.scrollIntoView({ block: "nearest" });
      }
    });
    node.append(form);
    node.showModal();
    return node;
  }

  function showRunDialog() {
    if (projectOwnsWorkspace()) {
      notice("Der offene Setauftrag plant seine Arbeitsrunden selbst.");
      return;
    }
    const name = input(
      "text",
      "Zum Beispiel: Maintenance Window · Pilotprüfung",
      "Maintenance Window · Pilotprüfung",
    );
    name.required = true;
    name.maxLength = 160;
    const concurrency = input("number", "", 2);
    concurrency.min = "1";
    concurrency.max = "3";
    concurrency.required = true;
    const maxTasks = input("number", "", 24);
    maxTasks.min = "1";
    maxTasks.max = "100";
    maxTasks.required = true;
    const maxMinutes = input("number", "", 30);
    maxMinutes.min = "1";
    maxMinutes.max = "2880";
    maxMinutes.required = true;
    const tokenBudget = input("number", "Optional", "");
    tokenBudget.min = "1";
    tokenBudget.step = "1";
    const seed = input("checkbox");
    seed.checked = snapshot.cards.length > 0;
    seed.disabled = snapshot.cards.length === 0;
    const seedCard = select(
      snapshot.cards.map((item) => [item.id, `${item.id} · ${item.title}`]),
    );
    const seedOptions = el(
      "div",
      "",
      field("Karte für die Prüfrunde", seedCard),
      el(
        "p",
        "text-small text-muted",
        "Acht Fachaufträge bereiten Designperspektiven, Regeln, Name, Koordination, globale Setprüfung und Studioqualität vor. Automatische unabhängige Abnahmen und erforderliche Überarbeitungen kommen innerhalb der Laufgrenzen hinzu.",
      ),
    );
    function updateSeed() {
      seedOptions.hidden = !seed.checked;
      seedCard.disabled = !seed.checked;
      maxTasks.min = seed.checked ? "16" : "1";
    }
    seed.addEventListener("change", updateSeed);
    updateSeed();
    const seedChoice = el(
      "label",
      "check-field",
      seed,
      el("span", "", "Kleine Prüfrunde vorbereiten"),
    );
    formDialog(
      "Studiolauf anlegen",
      "Binde einen überschaubaren Arbeitsumfang. Weitere Fachaufträge kannst du anschließend für diesen Lauf anlegen.",
      el(
        "div",
        "",
        field("Name des Laufs", name),
        el(
          "div",
          "form-grid",
          field(
            "Parallele Aufträge",
            concurrency,
            "Zwischen 1 und 3 gleichzeitig.",
          ),
          field("Höchstens so viele Aufträge", maxTasks),
          field("Aktive Laufzeit in Minuten", maxMinutes),
          field(
            "Tokengrenze",
            tokenBudget,
            "Optional; laufende Modellaufrufe können bereits Verbrauch erzeugen.",
          ),
        ),
        seedChoice,
        seedOptions,
      ),
      "Lauf anlegen",
      async () => {
        const payload = {
          name: name.value.trim(),
          limits: {
            concurrency: Number(concurrency.value),
            maxTasks: Number(maxTasks.value),
            maxMinutes: Number(maxMinutes.value),
            tokenBudget:
              tokenBudget.value === "" ? null : Number(tokenBudget.value),
          },
        };
        if (seed.checked) payload.seedCardId = seedCard.value;
        await command("create_run", payload);
        notice(
          seed.checked
            ? "Studiolauf mit kleiner Prüfrunde angelegt. Der Lauf kann jetzt gestartet werden."
            : "Studiolauf angelegt. Nun können konkrete Aufträge eingeplant werden.",
        );
      },
    );
  }

  function showTaskDialog(cardId, roleId, template) {
    if (!canEnqueue()) {
      notice(
        "Aufträge dieses Setauftrags entstehen aus dem unabhängig geprüften Folgeplan.",
      );
      return;
    }
    if (roleId === "review-acceptance") {
      notice(
        "Die unabhängige Ergebnisabnahme wird automatisch für eingereichte Ergebnisse beauftragt.",
      );
      return;
    }
    const roles = snapshot.roles.map((item) => [item.id, item.name]);
    const roleSelect = select(roles, roleId);
    for (const option of roleSelect.options)
      if (option.value === "review-acceptance") {
        option.disabled = true;
        option.textContent = `${role(option.value).name} · automatisch`;
      } else option.disabled = !role(option.value).executable;
    const cardSelect = select(
      [
        ["", "Gesamtes Studio / kein Kartenbezug"],
        ...snapshot.cards.map((item) => [
          item.id,
          `${item.id} · ${item.title}`,
        ]),
      ],
      cardId === null ? "" : cardId,
    );
    const objective = el("textarea");
    objective.required = true;
    objective.maxLength = 12000;
    objective.placeholder =
      "Welche konkrete Frage soll die Rolle untersuchen? Welche Gegenprobe oder welches Ergebnis wird erwartet?";
    objective.rows = 5;
    if (roleId && isQualityRole(roleId))
      objective.value =
        "Prüfe den gebundenen Zustand der Arbeitsumgebung auf Zuverlässigkeit, klare Übergaben, sinnvolle Reviews und wahrheitsgemäßes Monitoring. Benenne beobachtete Probleme mit Belegen und priorisierte Verbesserungen.";
    if (roleId === "set-reviewer")
      objective.value =
        "Prüfe den gebundenen Setbrief und den gesamten Kandidatenpool auf eine tragende gemeinsame Spielidee, Überschneidungen, wirksame Gegenmittel, eigenständige Seiten und vertretbare Gesamtkomplexität. Benenne konkrete Widersprüche, zu streichende oder zu vereinfachende Karten und die nötigen Gegenproben. Einzelreviews sind Eingaben, keine automatische Setabnahme.";
    if (template === "localization")
      objective.value =
        "Prüfe und formuliere die Kartentexte dieses neuen Setkandidaten von Anfang an auf Deutsch und Englisch. Liefere localizations mit vollständigem de und en: title, subtitle (oder null) und rulesText. Beide Fassungen müssen dieselben präzisen Kosten, Ziele, Timingpunkte und Wirkungen ausdrücken. Berücksichtige Setbrief, Kartentyp und Namensregeln; eine bloße wörtliche Übersetzung genügt nicht. Kennzeichne offene Regelfragen. Keine Übernahme in Engine oder Quellkarte und keine Übersetzung bestehender alter Sets.";
    const dependencies = input(
      "text",
      "Optional: Auftrags-IDs mit Komma trennen",
      "",
    );
    const roleDescription = el("p", "text-small text-muted");
    function updateRole() {
      const item = role(roleSelect.value);
      roleDescription.textContent = item
        ? `${item.description}${item.executable ? "" : " Diese Rolle ist derzeit nicht ausführbar."}`
        : "Diese Rolle ist im aktuellen Stand nicht vorhanden.";
    }
    roleSelect.addEventListener("change", updateRole);
    updateRole();
    formDialog(
      "Auftrag erstellen",
      "Jeder Auftrag bindet die aktuelle Karte, Rolle und Eingabefassung. Erforderliche Vorgänger müssen angenommen sein. Die unabhängige Abnahme wird automatisch eingeplant.",
      el(
        "div",
        "",
        el(
          "div",
          "form-grid",
          field("Fachrolle", roleSelect),
          field("Kartenbezug", cardSelect),
        ),
        roleDescription,
        field("Konkreter Auftrag", objective),
        field(
          "Abhängigkeiten",
          dependencies,
          "Nur IDs vorhandener Aufträge dieses Laufs. Ohne Abhängigkeiten urteilt die Rolle unabhängig.",
        ),
      ),
      "Auftrag einplanen",
      async () => {
        await command("enqueue", {
          roleId: roleSelect.value,
          cardId: cardSelect.value || null,
          objective: objective.value.trim(),
          dependsOn: dependencies.value
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
        });
        notice("Auftrag mit der aktuellen Eingabefassung eingeplant.");
      },
    );
  }

  function showCommentDialog(
    cardId,
    title = "Kommentar zum Arbeitsstand",
    description = cardLabel(cardId),
  ) {
    const text = el("textarea");
    text.required = true;
    text.maxLength = 12000;
    text.rows = 5;
    formDialog(
      title,
      description,
      field(
        "Kommentar zum Entwurfsstand",
        text,
        "Der Kommentar wird mit dem aktuellen Bezug gespeichert. Laufende Aufträge ändern sich dadurch nicht; verbindliche Vorgaben bitte im Chat einbringen.",
      ),
      "Kommentar speichern",
      async () => {
        await command("comment", { cardId, text: text.value.trim() });
        notice("Kommentar gespeichert.");
      },
    );
  }

  function showCancelDialog() {
    formDialog(
      "Studiolauf abbrechen",
      "Aktive Aufträge werden abgebrochen. Unvollständige Arbeit bleibt als solche sichtbar; bereits gespeicherte Ergebnisse werden erhalten.",
      el(
        "p",
        "text-small text-muted",
        "Zum geordneten Auslaufen neuer Aufgaben kannst du stattdessen den Lauf pausieren.",
      ),
      "Lauf abbrechen",
      async () => {
        await command("cancel", {});
        notice("Abbruch des Studiolaufs angefordert.");
      },
    );
  }

  function showTaskDetail(taskId) {
    const task = snapshot.tasks.find((item) => item.id === taskId);
    if (!task) {
      setError(
        `Der Auftrag ${taskId} ist im aktuellen Arbeitsstand nicht vorhanden.`,
      );
      return;
    }
    const node = dialog(roleLabel(task.roleId), true);
    const body = el(
      "div",
      "dialog-body",
      el(
        "div",
        "badges",
        statusBadge(task.status),
        badge(taskScopeLabel(task)),
        badge(`Versuch ${task.attempt}`),
      ),
      el("p", "result-summary", task.objective),
      definitions([
        ["Auftragskennung", task.id],
        ["Eingeplant", date(task.createdAt)],
        ["Gestartet", date(task.startedAt)],
        ["Letzte Aktivität", date(task.lastActivityAt)],
        ["Eingabebindung", el("span", "mono", task.inputHash)],
        ["Rollenrevision", el("span", "mono", task.roleRevision)],
        ["Sitzung", task.sessionId || "Noch nicht zugeordnet"],
      ]),
    );
    if (task.execution) {
      const observed = task.execution.observed;
      body.append(
        el(
          "section",
          "result-section",
          el("h3", "", "Modell und Reasoning"),
          definitions([
            [
              "Für diesen Auftrag gebunden",
              `${task.execution.requested.model} · ${task.execution.requested.reasoningEffort}`,
            ],
            [
              "Tatsächlich beobachtet",
              observed
                ? `${observed.model} · ${observed.reasoningEffort}`
                : "Noch kein Ausführungsnachweis vorhanden",
            ],
            ["Konfigurationsquelle", task.execution.requested.source],
          ]),
        ),
      );
    }
    if (task.dependsOn.length)
      body.append(
        el(
          "div",
          "result-section",
          el("h3", "", "Abhängige Eingaben"),
          el("p", "mono", task.dependsOn.join("\n")),
        ),
      );
    if (Array.isArray(task.reviewOf) && task.reviewOf.length) {
      body.append(
        el(
          "div",
          "result-section",
          el("h3", "", "Unabhängige Abnahme dieser Ergebnisse"),
          el(
            "p",
            "",
            "Dieser Auftrag beurteilt bereits vorgelegte Arbeit anderer Rollen anhand der gebundenen Eingaben.",
          ),
          el(
            "div",
            "button-row section-gap",
            task.reviewOf.map((reviewedId) =>
              taskReferenceButton(reviewedId, node),
            ),
          ),
        ),
      );
    }
    if (task.acceptance) {
      const acceptance = task.acceptance;
      body.append(
        el(
          "section",
          "acceptance-card result-section",
          el(
            "div",
            "badges",
            badge("Unabhängige Abnahme", "blue"),
            badge(
              acceptance.decision === "accept"
                ? "Angenommen"
                : acceptance.decision === "blocked"
                  ? "Prüfgrundlage unzureichend"
                  : "Zur Überarbeitung zurückgegeben",
              acceptance.decision === "accept" ? "green" : "amber",
            ),
          ),
          el("h3", "", "Herkunft der Abnahmeentscheidung"),
          definitions([
            ["Abnehmende Rolle", roleLabel(acceptance.reviewerRoleId)],
            [
              "Abnahmesitzung",
              acceptance.reviewerSessionId || "Keine Sitzung zugeordnet",
            ],
          ]),
          el(
            "span",
            "finding-label",
            acceptance.decision === "accept"
              ? "Begründung der Annahme"
              : acceptance.decision === "blocked"
                ? "Bereitstellung der Prüfgrundlage korrigieren; kein Autorenversuch"
                : "Konkrete Rückgabe an den ursprünglichen Autor",
          ),
          el("p", "acceptance-reason", acceptance.reason),
          el(
            "div",
            "section-gap",
            taskReferenceButton(acceptance.reviewerTaskId, node),
          ),
        ),
      );
    } else if (["accepted", "changes_requested"].includes(task.status)) {
      const manualEvent = recentEvents(
        snapshot.events.filter(
          (event) => event.type === "task.review" && event.taskId === task.id,
        ),
        1,
      )[0];
      if (manualEvent) {
        body.append(
          el(
            "section",
            "acceptance-card result-section",
            el(
              "div",
              "badges",
              badge("Manueller Nutzereingriff", "amber"),
              statusBadge(task.status),
            ),
            el("h3", "", "Manuelle Entscheidung"),
            el("p", "acceptance-reason", manualEvent.message),
            el("p", "task-subtitle", date(manualEvent.at)),
          ),
        );
      } else if (task.status === "accepted") {
        body.append(
          el(
            "p",
            "info-line",
            "Annahme ohne unabhängigen Abnahmenachweis: Für diesen Ergebnisstand ist kein Abnahmeauftrag eines anderen Agenten hinterlegt.",
          ),
        );
      }
    }
    if (task.error)
      body.append(
        el("p", "form-error", `${task.error.code}: ${task.error.message}`),
      );
    if (task.reviewFeedback)
      body.append(
        el(
          "div",
          "result-section",
          el("h3", "", "Rückmeldung an die Autorrolle"),
          el("p", "", task.reviewFeedback),
        ),
      );
    if (
      (!task.reviewOf || task.reviewOf.length === 0) &&
      task.status === "changes_requested" &&
      task.attempt >= 3
    ) {
      body.append(
        el(
          "p",
          "form-error",
          "Die Grenze von drei automatischen Autorenversuchen ist erreicht. Die konkrete Rückgabe bleibt offen und benötigt eine bewusste Entscheidung.",
        ),
      );
    }
    if (task.usage)
      body.append(
        el(
          "div",
          "result-section",
          el("h3", "", "Erfasster Verbrauch"),
          el(
            "p",
            "",
            `${num(task.usage.input)} Eingabetokens · ${num(task.usage.cached)} davon im Cache · ${num(task.usage.output)} Ausgabetokens`,
          ),
          el(
            "p",
            "info-line",
            task.usageEvidence?.source === "session_counters"
              ? "Vorläufig aus Sitzungszählern belegt; eine abschließende SDK-Verbrauchsmeldung fehlt."
              : "Abschließende Verbrauchsmeldung des SDK-Aufrufs.",
          ),
        ),
      );
    if (task.usageDiagnostic)
      body.append(
        el(
          "p",
          "form-error",
          `Verbrauchsdiagnose ${task.usageDiagnostic.code}: ${task.usageDiagnostic.message}`,
        ),
      );
    if (task.status === "failed" && !task.usage && task.startedAt)
      body.append(
        el(
          "p",
          "form-error",
          "Für diesen fehlgeschlagenen Versuch liegt kein vollständiger Verbrauchsnachweis vor.",
        ),
      );
    if (task.result) {
      const result = task.result;
      body.append(
        el(
          "div",
          "result-section",
          el(
            "div",
            "badges",
            statusBadge(result.verdict, verdictNames),
            badge("Theoretische Agentenbeurteilung"),
          ),
          el("p", "result-summary", result.summary),
        ),
      );
      if (result.findings.length)
        body.append(
          el(
            "div",
            "result-section",
            el("h3", "", "Befunde und Belege"),
            el(
              "div",
              "findings",
              result.findings.map((finding) => findingNode(finding)),
            ),
          ),
        );
      if (result.proposal)
        body.append(
          el(
            "div",
            "result-section",
            el("h3", "", "Vorgeschlagene Fassung"),
            el(
              "div",
              "result-proposal",
              el("h4", "", result.proposal.title),
              el("pre", "source-text", result.proposal.body),
              el("p", "", result.proposal.rationale),
            ),
          ),
        );
      if (result.localizations) {
        body.append(
          el(
            "section",
            "result-section",
            el("h3", "", "Zweisprachiger Textvorschlag"),
            el(
              "div",
              "badges",
              badge(
                task.status === "accepted"
                  ? "Review angenommen · Textvorschlag"
                  : "Vorgeschlagen",
                task.status === "accepted" ? "green" : "amber",
              ),
              badge("Entwurf · keine Spielabnahme"),
            ),
            el(
              "div",
              "locale-grid section-gap",
              [
                ["de", "Deutsch (DE)"],
                ["en", "English (EN)"],
              ].map(([locale, label]) =>
                el(
                  "section",
                  "locale-proposal",
                  el("h4", "locale-label", label),
                  result.localizations[locale]
                    ? localeTextNode(result.localizations[locale])
                    : el(
                        "p",
                        "locale-missing",
                        "Diese Sprachfassung fehlt im Ergebnis.",
                      ),
                ),
              ),
            ),
          ),
        );
      }
      if (
        Array.isArray(result.reviewDecisions) &&
        result.reviewDecisions.length
      ) {
        body.append(
          el(
            "section",
            "result-section",
            el("h3", "", "Entscheidungen zu vorgelegten Ergebnissen"),
            el(
              "p",
              "text-small text-muted",
              "Jede Entscheidung gilt für den benannten Auftrag und seine konkrete Eingabebindung.",
            ),
            el(
              "div",
              "findings section-gap",
              result.reviewDecisions.map((decision) => {
                const reviewed = snapshot.tasks.find(
                  (item) => item.id === decision.taskId,
                );
                return el(
                  "article",
                  "finding",
                  badge(
                    decision.decision === "accept"
                      ? "Annahme"
                      : decision.decision === "blocked"
                        ? "Prüfgrundlage unzureichend"
                        : "Rückgabe zur Überarbeitung",
                    decision.decision === "accept" ? "green" : "amber",
                  ),
                  el(
                    "h3",
                    "",
                    reviewed
                      ? `${roleLabel(reviewed.roleId)} · ${cardLabel(reviewed.cardId)}`
                      : `Auftrag ${decision.taskId}`,
                  ),
                  el("p", "", decision.reason),
                  el("span", "finding-label", "Gebundene Eingabe"),
                  el("p", "mono", decision.inputHash),
                  el(
                    "div",
                    "section-gap",
                    taskReferenceButton(decision.taskId, node),
                  ),
                );
              }),
            ),
          ),
        );
      }
      body.append(
        el(
          "div",
          "result-section",
          el("h3", "", "Nächster konkreter Schritt"),
          el("p", "", result.nextStep),
        ),
      );
      if (task.status === "submitted")
        body.append(
          el(
            "p",
            "info-line",
            "Das Ergebnis liegt zur unabhängigen Abnahme vor. Konkrete Rückgaben gehen an den ursprünglichen Autor; Kartenregeln und Spielabnahme benötigen weiterhin ihre eigenen Nachweise.",
          ),
        );
    } else
      body.append(
        el(
          "p",
          "info-line",
          task.status === "running"
            ? "Der Agent bearbeitet den Auftrag. Ein vollständiges Ergebnis liegt noch nicht vor."
            : "Für diesen Auftrag ist noch kein vollständiges Agentenergebnis gespeichert.",
        ),
      );
    body.append(
      el(
        "p",
        "info-line",
        `Detailstand beim Öffnen: ${date(snapshot.serverTime)}. Mit „Aktualisieren“ kannst du neue Aktivitäten und Ergebnisse laden.`,
      ),
    );
    const actions = el(
      "div",
      "dialog-actions",
      button("Schließen", () => node.close(), "button button-subtle"),
      button(
        "Aktualisieren",
        async () => {
          await refresh();
          node.close();
          showTaskDetail(taskId);
        },
        "button button-subtle",
      ),
    );
    if (
      task.status === "failed" &&
      task.attempt === 1 &&
      task.sessionId &&
      task.startedAt &&
      !task.usage
    )
      actions.append(
        button(
          "Verbrauch abgleichen",
          async () => {
            try {
              await command("reconcile_usage", { taskId });
              node.close();
              showTaskDetail(taskId);
            } catch (error) {
              showDialogError(body, error.message);
            }
          },
          "button button-subtle",
          !canWrite(),
        ),
      );
    if (["failed", "stale", "changes_requested"].includes(task.status))
      actions.append(
        button(
          task.status === "changes_requested"
            ? "Überarbeitung einplanen"
            : "Erneut einplanen",
          async () => {
            try {
              await command("retry", { taskId });
              node.close();
              notice(
                "Auftrag erneut eingeplant. Die aktuelle Eingabefassung und die Reviewrückmeldung werden neu gebunden.",
              );
            } catch (error) {
              showDialogError(body, error.message);
            }
          },
          "button button-primary",
          !canWrite(),
        ),
      );
    if (
      task.result &&
      !task.workflow &&
      ["submitted", "accepted", "changes_requested"].includes(task.status)
    ) {
      actions.append(
        button(
          "Manuell zurückgeben",
          () => {
            node.close();
            showReviewDialog(taskId, "changes_requested");
          },
          "button button-subtle",
          !canWrite(),
        ),
        button(
          task.status === "accepted"
            ? "Manuell erneut annehmen"
            : "Manuell annehmen",
          () => {
            node.close();
            showReviewDialog(taskId, "accept");
          },
          "button button-primary",
          !canWrite(),
        ),
      );
    }
    node.append(body, actions);
    node.showModal();
  }

  function taskReferenceButton(taskId, currentDialog) {
    const referenced = snapshot.tasks.find((item) => item.id === taskId);
    return button(
      referenced
        ? `${roleLabel(referenced.roleId)} · Auftrag öffnen`
        : `Auftrag ${taskId} nicht im geladenen Stand`,
      () => {
        currentDialog.close();
        showTaskDetail(taskId);
      },
      "button button-small button-subtle",
      !referenced,
    );
  }

  function localeTextNode(text) {
    return el(
      "div",
      "locale-text",
      el("h3", "locale-title", text.title),
      text.subtitle === null ? null : el("p", "locale-subtitle", text.subtitle),
      el("pre", "source-text locale-rules", text.rulesText),
    );
  }

  function showDialogError(body, message) {
    let error = body.querySelector("[data-command-error]");
    if (!error) {
      error = el("p", "form-error");
      error.dataset.commandError = "true";
      error.setAttribute("role", "alert");
      body.append(error);
    }
    error.textContent = message;
    error.scrollIntoView({ block: "nearest" });
  }

  function showReviewDialog(taskId, decision) {
    const task = snapshot.tasks.find((item) => item.id === taskId);
    if (!task) {
      setError("Der Auftrag ist im aktuellen Stand nicht vorhanden.");
      return;
    }
    if (task.workflow) {
      notice(
        "Projektfassungen und Prüfleistungen benötigen eine unabhängige Agentenentscheidung.",
      );
      return;
    }
    const comment = el("textarea");
    comment.required = true;
    comment.maxLength = 12000;
    comment.rows = 4;
    const accepting = decision === "accept";
    formDialog(
      accepting ? "Ergebnis manuell annehmen" : "Ergebnis manuell zurückgeben",
      `${roleLabel(task.roleId)} · ${taskScopeLabel(task)}`,
      el(
        "div",
        "",
        field(
          accepting
            ? "Begründung der manuellen Annahme"
            : "Konkrete Kritik für die Autorüberarbeitung",
          comment,
        ),
        el(
          "p",
          "info-line",
          "Dies ist ein ausdrücklicher Nutzereingriff. Die Entscheidung wird mit deinem Kommentar am gebundenen Auftrag protokolliert. Technische Spielbarkeit und Kartenpoolfreigabe bleiben eigene Schritte.",
        ),
      ),
      accepting ? "Manuell annehmen" : "Manuell zurückgeben",
      async () => {
        await command("review", {
          taskId,
          decision,
          comment: comment.value.trim(),
        });
        notice(
          accepting
            ? "Ergebnis manuell als Arbeitsgrundlage angenommen."
            : "Ergebnis manuell mit konkreter Kritik zurückgegeben.",
        );
      },
    );
  }

  $("#refresh-button").addEventListener("click", reconnect);
  $("#new-run-button").addEventListener("click", showRunDialog);
  window.addEventListener("hashchange", route);
  window.addEventListener("pagehide", () => {
    if (eventSource) eventSource.close();
  });
  route();
  void reconnect();
})();
