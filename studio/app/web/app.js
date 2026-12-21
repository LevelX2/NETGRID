"use strict";

(() => {
  function uuidV4() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
    return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
  }
  const $ = (selector) => document.querySelector(selector);
  const viewNames = {
    overview: "Übersicht",
    design: "Grunddesign",
    production: "Umsetzung",
    setline: "Setlinie",
    cards: "Karten",
    reviews: "Prüfungen",
    archive: "Studiohistorie",
    team: "Team & Schritte",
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
  const cardLocale = "de";
  let connected = false;
  let busy = false;
  let refreshPromise = null;
  let requestedRevision = -1;
  const confirmedCardApprovals = new Map();
  let eventSource = null;
  let reconnectPromise = null;
  let reconnectTimer = null;
  let reconnectDelay = 1000;
  let connectionEpoch = 0;
  let connectionAbort = new AbortController();
  let pageSuspended = false;
  let notificationTimer = null;
  let approvalWrites = Promise.resolve();
  const ambiguousCommands = new Map();
  const basicDesignUI = window.NetgridBasicDesign.create({
    cardDetails: (card) => catalogUI.cardDetails(card),
    getSnapshot: () => snapshot,
    activityConfirmed,
    refresh,
    el,
    button,
    badge,
    panel,
    sectionHeading,
    field,
    input,
    select,
    formDialog,
    navigate,
    canWrite,
    canApproveCard: () =>
      !!(snapshot && csrfToken && connected && snapshot.controller.online),
    render,
    command,
    request,
    showError: setError,
    notice,
  });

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
    const ids = taskTargetIds(task);
    if (!ids.length)
      return task.basicDesign || task.workflow
        ? "Gesamtes Set"
        : "Gesamtes Studio";
    if (ids.length > 3) return `${num(ids.length)} Karten`;
    return ids.map(taskCardLabel).join(" · ");
  }
  function taskTargetIds(task) {
    if (task.basicDesign) return task.basicDesign.targetIds;
    if (task.workflow?.targetIds.length) return task.workflow.targetIds;
    if (task.cardId) return [task.cardId];
    return [
      ...new Set(
        (task.reviewOf || []).flatMap((id) => {
          const reviewed = snapshot.tasks.find((item) => item.id === id);
          return (
            reviewed?.basicDesign?.targetIds ||
            reviewed?.workflow?.targetIds ||
            (reviewed?.cardId ? [reviewed.cardId] : [])
          );
        }),
      ),
    ];
  }
  function taskCardLabel(id) {
    if (id === "set-skeleton") return "Setgerüst";
    const basic = snapshot.basicDesignCards.find(
      (item) => item.targetId === id,
    );
    if (basic)
      return basic.current
        ? basic.current.sketch.workingTitle
        : basic.target.title;
    const source = card(id);
    if (source) return source.title;
    const artifacts = snapshot.setProject?.artifacts;
    const draft = artifacts?.find(
      (revision) =>
        revision.content.kind === "card" &&
        `card:${revision.content.slotId}` === id,
    );
    if (draft) return draft.content.texts[cardLocale].title;
    const slot = artifacts
      ?.find((revision) => revision.content.kind === "set_skeleton")
      ?.content.slots.find((item) => `card:${item.id}` === id);
    return slot ? `Kartenplatz: ${slot.function}` : `Kartenbezug fehlt: ${id}`;
  }
  function taskSummary(task) {
    const production = {
      implementation:
        "Setzt die freigegebene Karte in den Spielregeln um und führt die passenden Regeltests aus.",
      illustration:
        "Prüft vorhandene Bilder und erzeugt bei Bedarf eine passende neue Illustration.",
      layout:
        "Erstellt die vollständigen deutschen und englischen Kartenbilder und prüft Satz und Lesbarkeit.",
    };
    const specialist = {
      "rules-editor":
        "Prüft Regeltext, Timing, Kosten und die Übereinstimmung der deutschen und englischen Fassung mit dem freigegebenen Entwurf.",
      "naming-editor":
        "Prüft den deutschen und englischen Namen auf Bedeutung, Motiv und Namensüberschneidungen.",
      "art-director":
        "Entwickelt das Bildmotiv zur Karte und legt fest, was eine passende Illustration zeigen soll.",
      implementation:
        "Prüft, wie die freigegebene Wirkung in den Spielregeln umgesetzt und getestet werden kann.",
      "balance-reviewer":
        "Prüft Stärke, Kombinationen und Gegenmöglichkeiten im vorhandenen Kartenpool.",
      "set-reviewer":
        "Prüft den Zusammenhang des Sets, seine Spielideen und das Zusammenspiel der Karten.",
      "playtest-analyst":
        "Plant Spielversuche und bewertet die tatsächlich vorhandenen Spielergebnisse.",
      "studio-quality":
        "Prüft Arbeitsablauf, Fortschritt und Zuverlässigkeit des Designstudios.",
    };
    if (task.basicDesign) {
      const basic = task.basicDesign;
      if (basic.kind === "production")
        return (
          production[basic.productionStage] ||
          "Die Beschreibung dieses Produktionsschritts fehlt."
        );
      if (basic.kind === "elaboration")
        return "Arbeitet den freigegebenen Entwurf zu genauen Kartenwerten und gleichbedeutenden deutschen und englischen Regeltexten aus.";
      if (basic.kind === "integration")
        return "Führt die drei Designperspektiven zu einem gemeinsamen Entwurf für deine Entscheidung zusammen.";
      if (basic.kind === "specialist")
        return (
          specialist[task.roleId] ||
          "Die Beschreibung dieser Fachprüfung fehlt."
        );
      if (basic.kind === "perspective")
        return (
          {
            "designer-systems":
              "Überarbeitet Wirkung, Kosten, Deckplatz und Kombinationen mit den vorhandenen Karten.",
            "designer-experience":
              "Überarbeitet Entscheidungen, Verständlichkeit, Merklast und Spielrhythmus.",
            "designer-world":
              "Überarbeitet Namen, Motiv und den Zusammenhang von Spielwelt und Kartenwirkung.",
          }[task.roleId] || "Die Beschreibung dieser Designperspektive fehlt."
        );
    }
    if (task.reviewOf?.length)
      return "Prüft die vorgelegten Ergebnisse anderer Rollen und benennt konkrete nötige Überarbeitungen.";
    if (task.workflow)
      return (
        {
          structure:
            "Entwickelt die Setstruktur und die Aufgaben der einzelnen Kartenplätze.",
          planning:
            "Plant die nächsten konkreten Design- und Prüfaufgaben für das Set.",
          reserve:
            "Plant zusammengehörige Kartenpakete für die weitere Designarbeit.",
          design:
            "Entwickelt die betroffenen Karten mit Werten, Wirkung und einer begründeten Aufgabe im Set.",
          review:
            specialist[task.roleId] ||
            "Prüft die vorgelegten Karten aus der Perspektive dieser Fachrolle.",
          final_review:
            "Prüft das gesamte Set auf Zusammenspiel, Verständlichkeit und offene Designfragen.",
        }[task.workflow.kind] || "Die Beschreibung dieser Auftragsart fehlt."
      );
    return task.objective;
  }
  function groupLabel(value) {
    return value === "pilot" ? "Pilotgruppe" : "Redline / Override";
  }
  function activityConfirmed() {
    return Boolean(connected && snapshot?.controller.online);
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
      !snapshot.run.assessment &&
      !snapshot.basicDesignOrders.some(
        (order) => order.runId === snapshot.run.id,
      ) &&
      !snapshot.runOwnedByDesign &&
      !["cancelled", "review_ready"].includes(snapshot.run.status) &&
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

  function notice(message, options = {}) {
    clearTimeout(notificationTimer);
    $("#notice").classList.toggle("notice-toast", options.toast === true);
    $("#notice").textContent = message;
    $("#notice").hidden = false;
    notificationTimer = setTimeout(() => {
      $("#notice").hidden = true;
    }, options.durationMs ?? 6500);
  }

  function setError(message) {
    $("#alert-banner").textContent = message;
    $("#alert-banner").hidden = false;
  }

  function updateConnection() {
    updateNavigationCounts();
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
    $("#new-run-button").hidden =
      currentView === "design" ||
      !!snapshot?.basicDesignOrders.length ||
      !!snapshot?.runOwnedByDesign ||
      !!snapshot?.run?.assessment;
    $("#import-original-cards-button").hidden =
      !!snapshot?.catalogEnabled && currentView !== "design";
    $("#new-basic-design-button").hidden =
      !!snapshot?.catalogEnabled &&
      !["overview", "design"].includes(currentView);
    $("#new-basic-design-button").disabled = !canWrite();
    $("#import-original-cards-button").disabled = !canWrite();
    $("#new-run-button").title = projectOwnsWorkspace()
      ? "Der aktive Setauftrag plant seine Arbeitsrunden selbst."
      : "Neue begrenzte Arbeitsrunde anlegen";
    if (snapshot)
      $("#snapshot-meta").textContent =
        `Stand ${date(snapshot.serverTime)} · Revision ${num(snapshot.revision)}${connected ? "" : " · Aktualität nicht bestätigt"}`;
  }

  function updateNavigationCounts() {
    const confirmed = activityConfirmed();
    const cards = snapshot ? basicDesignUI.cardCounts() : null;
    const reviews = $("#nav-review-count");
    const open = snapshot?.recommendations?.filter(
      (row) => row.status === "open",
    ).length;
    reviews.textContent = open === undefined ? "–" : num(open) + " offen";
    reviews.title =
      "Offene Empfehlungen aus abgeschlossenen Setprüfungen" +
      (confirmed ? "" : " · Aktualität unbestätigt");
    reviews.dataset.state = confirmed ? "current" : "stale";
    for (const node of document.querySelectorAll("[data-card-phase]")) {
      const count = cards?.[node.dataset.cardPhase];
      const label =
        count === undefined
          ? "– Karten"
          : `${num(count)} ${count === 1 ? "Karte" : "Karten"}`;
      const phase =
        node.dataset.cardPhase === "drafts"
          ? "im Grunddesign"
          : "in der Umsetzung";
      node.textContent = label;
      node.dataset.state = !cards ? "unknown" : confirmed ? "current" : "stale";
      const explanation = cards
        ? `${label} ${phase}. Offener Kartenbestand einschließlich wartender, angehaltener und aktiver Karten.${confirmed ? "" : " Gespeicherter Stand; Aktualität derzeit nicht bestätigt."}`
        : "Kartenbestand noch nicht geladen.";
      node.title = explanation;
      node.setAttribute("aria-label", explanation);
    }
    const counts = {
      overview: 0,
      team: 0,
      setline: 0,
      quality: 0,
    };
    if (confirmed) {
      const tasks = activeTasks();
      counts.overview = counts.team = tasks.length;
      for (const task of tasks) {
        if (isQualityRole(task.roleId)) counts.quality++;
        else if (!task.basicDesign && task.workflow) counts.setline++;
      }
    }
    for (const node of document.querySelectorAll("[data-activity-view]")) {
      const count = counts[node.dataset.activityView];
      node.textContent = confirmed ? `${num(count)} aktiv` : "– aktiv";
      node.dataset.state = confirmed ? (count ? "active" : "idle") : "unknown";
      const explanation = confirmed
        ? `${num(count)} ${count === 1 ? "aktiver Worker" : "aktive Worker"}${["overview", "team"].includes(node.dataset.activityView) ? " insgesamt" : " in diesem Bereich"}.`
        : "Aktivität derzeit nicht bestätigt. Verbindung zum Controller prüfen.";
      node.title = explanation;
      node.setAttribute("aria-label", explanation);
    }
  }

  async function request(path, options = {}) {
    let response;
    try {
      response = await fetch(path, {
        credentials: "same-origin",
        cache: "no-store",
        ...((options.method || "GET") === "GET"
          ? { signal: connectionAbort.signal }
          : {}),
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

  function applyCardApproval(state, update) {
    const { card, orders } = update;
    const updatedOrders = new Map(
      state.basicDesignOrders.map((order) => [order.id, order]),
    );
    for (const order of orders) updatedOrders.set(order.id, order);
    state.basicDesignOrders = [...updatedOrders.values()];
    state.basicDesignCards = state.basicDesignCards.map((current) =>
      current.setId === card.setId && current.targetId === card.targetId
        ? card
        : current,
    );
  }

  async function refresh(revision) {
    if (Number.isInteger(revision)) {
      if (connected && snapshot.revision >= revision) return;
      requestedRevision = Math.max(requestedRevision, revision);
    }
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      const epoch = connectionEpoch;
      try {
        do {
          const minimumRevision = requestedRevision;
          const state = await request("/api/state", {
            headers: { "X-Studio-View": "workspace" },
          });
          if (epoch !== connectionEpoch || pageSuspended) return;
          const next = validateSnapshot(state);
          if (next.revision < minimumRevision)
            throw new Error(
              "Der geladene Arbeitsstand liegt hinter der bestätigten Studiorevision.",
            );
          for (const [confirmedRevision, update] of confirmedCardApprovals) {
            if (confirmedRevision <= next.revision)
              confirmedCardApprovals.delete(confirmedRevision);
            else applyCardApproval(next, update);
          }
          snapshot = next;
          connected = true;
          $("#alert-banner").hidden = true;
          render();
        } while (requestedRevision > snapshot.revision);
        if (needsResources()) void loadCardResources(true);
      } catch (error) {
        if (epoch !== connectionEpoch || pageSuspended) return;
        connected = false;
        setError(
          `${error.message}${snapshot ? "\nDer zuletzt geladene Stand bleibt sichtbar. Schreibbefehle sind bis zur erneuten Verbindung gesperrt." : "\nPrüfe, ob der lokale Studio-Controller läuft, und aktualisiere den Stand."}`,
        );
        updateConnection();
        if (error.network || error.code === "NO_SESSION") {
          invalidateConnection();
          scheduleReconnect();
        }
        if (snapshot) render();
        else
          $("#main").replaceChildren(
            empty(
              "Studio nicht erreichbar",
              "Es liegen noch keine bestätigten Daten für die Anzeige vor.",
              button("Erneut verbinden", reconnect, "button button-primary"),
            ),
          );
      } finally {
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  }

  function invalidateConnection() {
    connectionEpoch++;
    connectionAbort.abort();
    connectionAbort = new AbortController();
    connected = false;
    csrfToken = null;
    requestedRevision = -1;
    confirmedCardApprovals.clear();
    cancelCardResourceRequests();
    if (eventSource) eventSource.close();
    eventSource = null;
  }

  function scheduleReconnect() {
    if (pageSuspended || reconnectTimer !== null) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void reconnect();
    }, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 15000);
  }

  async function establishSession(epoch) {
    const session = await request("/api/session");
    if (epoch !== connectionEpoch || pageSuspended) return;
    if (typeof session.csrfToken !== "string" || session.csrfToken.length < 16)
      throw new Error(
        "Der Controller hat keine gültige Sitzung für Schreibbefehle geliefert.",
      );
    csrfToken = session.csrfToken;
    await refresh();
    if (connected && epoch === connectionEpoch && !eventSource) connectEvents();
  }

  function reconnect() {
    if (pageSuspended) return Promise.resolve();
    if (reconnectPromise) return reconnectPromise;
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    invalidateConnection();
    const epoch = connectionEpoch;
    reconnectPromise = (async () => {
      updateConnection();
      try {
        // A pre-disconnect response must settle without publishing its old
        // snapshot before the new session and CSRF token are established.
        if (refreshPromise) await refreshPromise;
        if (epoch !== connectionEpoch || pageSuspended) return;
        await establishSession(epoch);
        if (connected) {
          reconnectDelay = 1000;
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        } else scheduleReconnect();
      } catch (error) {
        if (epoch !== connectionEpoch || pageSuspended) return;
        connected = false;
        csrfToken = null;
        setError(error.message);
        updateConnection();
        scheduleReconnect();
        if (!snapshot)
          $("#main").replaceChildren(
            empty(
              "Studio nicht erreichbar",
              "Es liegen noch keine bestätigten Daten für die Anzeige vor.",
              button("Erneut verbinden", reconnect, "button button-primary"),
            ),
          );
      }
    })().finally(() => {
      reconnectPromise = null;
      // pagehide/pageshow may occur in one turn while the old handshake is
      // being aborted. Its completion must not swallow the resume request.
      if (!pageSuspended && !connected && !eventSource) scheduleReconnect();
    });
    return reconnectPromise;
  }

  function connectEvents() {
    const source = new EventSource("/api/events");
    eventSource = source;
    source.addEventListener("activity", (event) => {
      if (eventSource !== source || !snapshot) return;
      const { taskId, message, at } = JSON.parse(event.data);
      const task = snapshot.tasks.find((t) => t.id === taskId);
      if (!task || task.status !== "running") return;
      task.lastActivityAt = at;
      const label = document.querySelector(
        '[data-task-id="' +
          CSS.escape(taskId) +
          '"] .work-job-times span:last-child',
      );
      if (label)
        label.textContent = "Letzte Agentenmeldung · " + date(at, true);
      if (currentView === "events") void refresh();
    });
    source.addEventListener("change", (event) => {
      if (eventSource !== source) return;
      const change = JSON.parse(event.data);
      void refresh(change.revision);
    });
    source.addEventListener("error", () => {
      if (eventSource !== source) return;
      invalidateConnection();
      setError(
        "Die Live-Verbindung ist unterbrochen. Der angezeigte Stand ist möglicherweise veraltet. Die Verbindung wird erneut aufgebaut.",
      );
      updateConnection();
      render();
      scheduleReconnect();
    });
  }

  async function command(name, payload) {
    if (
      ["start", "pause", "cancel", "select_basic_design"].includes(name) &&
      typeof payload.sessionId === "string"
    ) {
      if (typeof payload.expectedOrderHash !== "string")
        throw new Error(
          "Die gebundene Auftragsfassung fehlt. Oberfläche neu laden.",
        );
    }
    if (name === "retry") {
      if (
        typeof payload.expectedInputHash !== "string" ||
        !Number.isInteger(payload.expectedAttempt)
      )
        throw new Error(
          "Die gebundene Eingabefassung dieses Versuchs fehlt. Arbeitsstand neu laden.",
        );
    }
    if (name === "approve_basic_design_card") {
      const submit = () => executeCommand(name, payload);
      const queued = approvalWrites.then(submit, submit);
      approvalWrites = queued;
      return queued;
    }
    return executeCommand(name, payload);
  }

  async function executeCommand(name, payload) {
    if (!canWrite())
      throw new Error(
        "Schreibbefehle sind erst mit einer aktuellen Controller-Verbindung und gültiger Sitzung möglich.",
      );
    const identity = JSON.stringify({ command: name, payload });
    const epoch = connectionEpoch;
    const idempotencyKey = ambiguousCommands.get(identity) || uuidV4();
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
      if (response.ok !== true || !Number.isInteger(response.revision))
        throw new Error(
          "Der Controller hat die Befehlsannahme nicht bestätigt.",
        );
      if (
        name === "approve_basic_design_card" &&
        !response.replayed &&
        (response.cardApproval?.card?.setId !== payload.setId ||
          response.cardApproval.card.targetId !== payload.targetId ||
          response.cardApproval.card.approval?.versionHash !==
            payload.versionHash ||
          !Array.isArray(response.cardApproval.orders))
      )
        throw new Error(
          "Die gespeicherte Freigabe ist nicht eindeutig an diese Kartenfassung gebunden.",
        );
      ambiguousCommands.delete(identity);
      if (epoch === connectionEpoch) {
        if (response.cardApproval && snapshot.revision < response.revision) {
          confirmedCardApprovals.set(response.revision, response.cardApproval);
          applyCardApproval(snapshot, response.cardApproval);
        }
        const updated = refresh(response.revision);
        if (name !== "approve_basic_design_card") await updated;
      }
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
      // An old POST keeps its own outcome/idempotency record, but cannot
      // revoke the authority of a newer successful session handshake.
      if (
        epoch === connectionEpoch &&
        (error.status === 401 || error.status === 403)
      ) {
        csrfToken = null;
        if (error.code === "NO_SESSION" || error.code === "INVALID_CSRF") {
          invalidateConnection();
          scheduleReconnect();
        }
      }
      if (error.network) {
        if (epoch === connectionEpoch) {
          invalidateConnection();
          scheduleReconnect();
        }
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

  function reloadSurface() {
    window.location.reload();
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
        el("p", "list-row-detail", taskSummary(task)),
      ),
      statusBadge(task.status),
    );
    return node;
  }

  function reviewSections(finding, text) {
    const section = (title, content) =>
      el("div", "review-section", el("h4", "", title), content);
    const paragraph = (title, value) =>
      section(title, el("p", "", text(value)));
    return [
      paragraph("Einschätzung", finding.observation),
      paragraph("Begründung", finding.evidence),
      ...(finding.comparison
        ? [paragraph("Vergleich", finding.comparison)]
        : []),
      ...(finding.options?.length
        ? [
            section(
              "Möglichkeiten",
              el(
                "ol",
                "review-options",
                finding.options.map((option) => el("li", "", text(option))),
              ),
            ),
          ]
        : []),
      paragraph("Empfehlung", finding.recommendation),
      section(
        "Betroffene Karten",
        text.cards
          ? text.cards(finding)
          : el("p", "", text(finding.affectedCards)),
      ),
    ];
  }
  function findingNode(finding, task, text = (value) => value) {
    return el(
      "article",
      "finding",
      el(
        "div",
        "badges",
        statusBadge(finding.severity, severityNames),
        badge(finding.category),
      ),
      finding.affectedCards
        ? reviewSections(finding, text)
        : [
            el("h3", "", text(finding.observation)),
            el("span", "finding-label", "Beleg"),
            el("p", "", text(finding.evidence)),
            el("span", "finding-label", "Empfehlung"),
            el("p", "", text(finding.recommendation)),
            text.cards?.(finding),
          ],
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
      focused instanceof HTMLInputElement ||
      focused instanceof HTMLTextAreaElement
        ? [focused.selectionStart, focused.selectionEnd]
        : null;
    const alert = $("#production-check-alert");
    const shared = snapshot.sharedCheckFailures
      .map(
        (issue) =>
          "Gemeinsamer Testfehler · " +
          issue.workers
            .map((w) => "Worker " + w.slot + " – " + w.title)
            .join(", ") +
          "\n" +
          issue.test,
      )
      .join("\n\n");
    if (alert.textContent !== shared) alert.textContent = shared;
    alert.hidden = !shared;
    $("#page-title").textContent = viewNames[currentView];
    $("#page-eyebrow").textContent =
      snapshot.catalogEnabled &&
      (!snapshot.run ||
        ["review_ready", "cancelled"].includes(snapshot.run.status))
        ? "NETGRID Designstudio"
        : snapshot.run
          ? snapshot.run.name
          : "Arbeitsbereich";
    for (const link of document.querySelectorAll("#navigation a")) {
      if (["archive", "reviews"].includes(link.dataset.view))
        link.hidden = !snapshot.catalogEnabled;
      if (link.dataset.view === currentView)
        link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    const navigationDetails = $("#navigation-details");
    if (navigationDetails.querySelector('[aria-current="page"]'))
      navigationDetails.open = true;
    $("#nav-card-count").textContent =
      snapshot.catalogEnabled || !needsResources()
        ? ""
        : !hasLoadedCardResources()
          ? "Wird geladen …"
          : cardResources.implementations.error
            ? "Nicht verfügbar"
            : `${num(cardResources.implementations.data.records.length)} im Pool`;
    const views = {
      overview,
      design: basicDesignUI.view,
      production: basicDesignUI.productionView,
      setline: setlineView,
      cards: snapshot.catalogEnabled ? () => catalogUI.view(false) : cardsView,
      reviews: () => catalogUI.view(true),
      archive: () =>
        el(
          "div",
          "stack",
          el(
            "p",
            "info-line",
            "Frühere Studiofassungen und ihre Produktionsnachweise. Aktuelle Karten findest du unter Karten.",
          ),
          cardsView(),
        ),
      team: teamView,
      quality: qualityView,
      events: eventsView,
      runs: runsView,
    };
    const content = views[currentView]();
    $("#main").replaceChildren(content);
    updateConnection();
    if (focusId && !$("#dialog-root dialog[open]")) {
      const replacement = document.getElementById(focusId);
      if (replacement) {
        replacement.focus({ preventScroll: true });
        if (
          selection &&
          (replacement instanceof HTMLTextAreaElement ||
            (replacement instanceof HTMLInputElement &&
              ["search", "text"].includes(replacement.type)))
        )
          replacement.setSelectionRange(selection[0], selection[1]);
      }
    }
  }

  function navigate(view) {
    location.hash = view;
  }
  function needsResources() {
    return (
      currentView === "archive" ||
      currentView === "setline" ||
      (currentView === "cards" && !snapshot?.catalogEnabled)
    );
  }
  function route() {
    const requested = location.hash.slice(1);
    currentView = Object.hasOwn(viewNames, requested) ? requested : "overview";
    if (snapshot && needsResources()) void loadCardResources(true);
    if (["cards", "reviews"].includes(currentView)) catalogUI?.invalidate();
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
    heading.id = `dialog-${uuidV4()}`;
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
  const studioState = {
    get snapshot() {
      return snapshot;
    },
    get currentView() {
      return currentView;
    },
    get connected() {
      return connected;
    },
    get connectionEpoch() {
      return connectionEpoch;
    },
    get pageSuspended() {
      return pageSuspended;
    },
  };
  const {
    loadCardResources,
    proposedCards,
    cardResources,
    cancelCardResourceRequests,
    hasLoadedCardResources,
  } = window.NetgridCardResources.create({ studioState, request, render });
  const {
    showCancelDialog,
    showTaskDetail,
    showRunDialog,
    showCommentDialog,
    showTaskDialog,
  } = window.NetgridTaskDialogs.create({
    reviewText: (task) => catalogUI.reviewText(task.runId, task.result),
    studioState,
    projectOwnsWorkspace,
    notice,
    input,
    select,
    el,
    field,
    formDialog,
    command,
    canEnqueue,
    role,
    isQualityRole,
    cardLabel,
    setError,
    dialog,
    roleLabel,
    statusBadge,
    badge,
    taskScopeLabel,
    taskTargetIds,
    taskCardLabel,
    taskSummary,
    definitions,
    date,
    recentEvents,
    num,
    verdictNames,
    findingNode,
    button,
    refresh,
    canWrite,
  });
  const { setProjectPanel, setlineView, cardsView } =
    window.NetgridCardViews.create({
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
    });
  const {
    overview,
    teamView,
    qualityView,
    eventsView,
    runsView,
    showRunDetail,
    updateWorkTimers,
  } = window.NetgridActivityViews.create({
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
  });

  const catalogUI = window.NetgridCatalog?.create({
    reviewSections,
    dialog,
    basicDesignUI,
    formDialog,
    studioState,
    el,
    field,
    input,
    button,
    select,
    panel,
    badge,
    request,
    command,
    render,
    canWrite,
    navigate,
    roleLabel,
    showRunDetail,
    showTaskDetail,
    date,
    verdictNames,
    taskNames,
    setError,
  });
  $("#refresh-button").addEventListener("click", reloadSurface);
  setInterval(updateWorkTimers, 1000);
  $("#new-run-button").addEventListener("click", showRunDialog);
  $("#new-basic-design-button").addEventListener("click", () =>
    basicDesignUI.openStart(),
  );
  $("#import-original-cards-button").addEventListener("click", () =>
    basicDesignUI.openOriginalImport(),
  );
  window.addEventListener("hashchange", route);
  window.addEventListener("pagehide", () => {
    pageSuspended = true;
    invalidateConnection();
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  });
  window.addEventListener("pageshow", () => {
    pageSuspended = false;
    reconnectDelay = 1000;
    void reconnect();
  });
  window.addEventListener("online", () => void reconnect());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || pageSuspended) return;
    if (
      !connected ||
      !eventSource ||
      eventSource.readyState === EventSource.CLOSED
    )
      void reconnect();
    else void refresh();
  });
  route();
  void reconnect();
})();
