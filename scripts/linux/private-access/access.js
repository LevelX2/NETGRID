"use strict";
const byId = (id) => document.getElementById(id);
const world = new Image();
world.src = byId("worldImage").href;
void world.decode().then(
  () =>
    document.body.style.setProperty(
      "--world-image",
      'url("' + world.src + '")',
    ),
  () => console.error("netgrid_login_world_decode_failed"),
);
const wordmark = byId("wordmark");
void wordmark.decode().then(
  () => wordmark.classList.add("decoded"),
  () => console.error("netgrid_login_wordmark_decode_failed"),
);

const form = document.querySelector("form");
const submit = byId("submit");
const statusLine = byId("status");
const password = byId("password");
const repeat = byId("repeat");
const code = byId("code");
const login = byId("login");
const displayName = byId("displayName");
let displayEdited = false;
login.addEventListener("input", () => {
  if (!displayName.disabled && !displayEdited) displayName.value = login.value;
});
displayName.addEventListener("input", () => {
  displayEdited = true;
});
const email = byId("email");
const modes = {
  login: "Anmelden",
  invite: "Einladung einlösen",
  verify: "E-Mail-Adresse bestätigen",
  activate: "Spielerkonto anlegen",
  forgot: "Passwort vergessen?",
  reset: "Passwort zurücksetzen",
  recover: "Neues Passwort festlegen",
};
const buttons = document.querySelectorAll("nav button");
const validToken = /^[A-Za-z0-9_-]{43}$/;
let mode;
let emailMode;
function updateOptionalAction() {
  if (mode === "verify" && emailMode === "optional") {
    submit.textContent = email.value.trim()
      ? "Bestätigungslink senden"
      : "Ohne E-Mail weiter";
    statusLine.textContent = "";
  }
}
email.addEventListener("input", updateOptionalAction);
function select(next, token = "", skipEmail = false) {
  const enabled = emailMode === "required" || emailMode === "optional";
  mode = enabled && next === "invite" && !skipEmail ? "verify" : next;
  const optional = mode === "verify" && emailMode === "optional";
  form.reset();
  displayEdited = false;
  statusLine.textContent = "";
  const loggingIn = mode === "login";
  const request = mode === "verify" || mode === "forgot";
  const signup = mode === "invite" || mode === "activate";
  const needsCode = mode !== "forgot" && !loggingIn;
  byId("title").textContent = optional ? "Einladung einlösen" : modes[mode];
  submit.textContent = signup
    ? "Konto aktivieren"
    : request
      ? "Link senden"
      : modes[mode];
  byId("loginField").hidden = login.disabled = !loggingIn && !signup;
  byId("loginLabel").textContent = signup
    ? "Anmeldename wählen"
    : "Anmeldename";
  byId("nameHint").hidden = !signup;
  byId("displayField").hidden = displayName.disabled = !signup;
  byId("emailField").hidden = email.disabled = !request;
  byId("emailLabel").textContent = optional
    ? "E-Mail-Adresse (optional)"
    : "E-Mail-Adresse";
  email.required = !optional;
  updateOptionalAction();
  byId("emailHint").hidden = !request;
  byId("emailHint").textContent = optional
    ? "Mit bestätigter Adresse kannst du dein Passwort selbst zurücksetzen. Lässt du das Feld leer, hilft dir bei einem vergessenen Passwort die Administration. Du kannst die Adresse später unter Sicherheit ergänzen."
    : mode === "verify"
      ? "Über den Link in der E-Mail wählst du Anmeldenamen, Anzeigenamen und Passwort. Deine Einladung bleibt bis dahin gültig."
      : "Gib die bestätigte E-Mail-Adresse deines Spielerkontos ein.";
  code.disabled = !needsCode;
  byId("codeField").hidden = !needsCode || validToken.test(token);
  byId("passwordField").hidden = password.disabled = request;
  byId("repeatField").hidden = repeat.disabled = loggingIn || request;
  byId("hint").hidden = loggingIn || request;
  repeat.required = !repeat.disabled;
  code.required = needsCode;
  byId("codeField").querySelector("span").textContent =
    mode === "reset" || mode === "recover"
      ? "Rücksetzcode"
      : mode === "activate"
        ? "Bestätigungscode"
        : "Einladungscode";
  byId("passwordLabel").textContent = loggingIn ? "Passwort" : "Neues Passwort";
  password.autocomplete = loggingIn ? "current-password" : "new-password";
  code.value = token;
  for (const button of buttons) {
    const target = button.dataset.mode;
    button.hidden =
      target === mode ||
      (target === "verify" &&
        !(mode === "invite" && emailMode === "optional")) ||
      (target === "forgot" && !enabled) ||
      (target === "invite" && mode === "verify") ||
      (target === "reset" && enabled && mode !== "forgot");
  }
}
function busy(value) {
  for (const button of [submit, ...buttons]) button.disabled = value;
}
for (const button of buttons)
  button.onclick = () =>
    select(
      button.dataset.mode,
      button.dataset.mode === "verify" ? code.value.trim() : "",
    );
async function start() {
  busy(true);
  const query = new URLSearchParams(location.hash.slice(1) || location.search);
  const key = ["verify", "recover", "invite", "reset"].find((k) =>
    query.has(k),
  );
  if (key) history.replaceState(null, "", location.pathname);
  try {
    const response = await fetch("/api/account/access-policy", {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error("policy_unavailable");
    emailMode = (await response.json()).accountEmailMode;
    if (!["off", "optional", "required"].includes(emailMode))
      throw Error("invalid_email_mode");
    if ((key === "verify" || key === "recover") && emailMode === "off")
      throw Error("email_unavailable");
    select(
      key === "verify" ? "activate" : key || "login",
      key ? query.get(key) : "",
    );
    busy(false);
  } catch {
    select("login");
    statusLine.textContent =
      "Kontozugang konnte nicht geladen werden. Öffne den Link erneut oder lade die Seite neu.";
    submit.disabled = false;
  }
}
// Following a second mail link in the same tab changes only the fragment.
window.addEventListener("hashchange", () => {
  if (location.hash) void start();
});
void start();

form.onsubmit = async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  statusLine.textContent = "";
  const token = code.value.trim();
  if (!code.disabled && !validToken.test(token)) {
    statusLine.textContent = "Bitte gib den vollständigen Code ein.";
    return;
  }
  if (mode === "verify" && emailMode === "optional" && !email.value.trim()) {
    select("invite", token, true);
    login.focus();
    return;
  }
  if (!repeat.disabled) {
    if (password.value !== repeat.value) {
      statusLine.textContent = "Die Passwörter stimmen nicht überein.";
      return;
    }
    if (Array.from(password.value.normalize("NFC")).length < 15) {
      statusLine.textContent = "Bitte wähle mindestens 15 Zeichen.";
      return;
    }
  }
  if (!displayName.disabled && !displayName.value.trim()) {
    statusLine.textContent = "Bitte gib einen Anzeigenamen ein.";
    return;
  }
  const credentials = {
    ...(!displayName.disabled ? { displayName: displayName.value.trim() } : {}),
    loginName: login.value.trim(),
    password: password.value,
  };
  const [route, data] = {
    login: ["login", credentials],
    invite: ["invites/" + token + "/accept", credentials],
    reset: ["resets/" + token + "/accept", { newPassword: password.value }],
    verify: ["email/verify", { token, email: email.value.trim() }],
    activate: ["email/activate", { token, ...credentials }],
    forgot: ["email/forgot", { email: email.value.trim() }],
    recover: ["resets/accept", { token, newPassword: password.value }],
  }[mode];
  busy(true);
  try {
    const response = await fetch("/api/account/" + route, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
    });
    if (response.ok) {
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw Error("unexpected_response");
      if (mode === "verify" || mode === "forgot") {
        statusLine.textContent =
          (mode === "verify"
            ? "Für eine freie Adresse erhältst du einen Link, der 30 Minuten gilt."
            : "Wenn die Adresse bestätigt ist, erhältst du einen Link, der eine Stunde gilt.") +
          " Prüfe auch den Spamordner. Du kannst nach einer Minute erneut anfordern.";
        submit.textContent = "Link erneut senden";
        return;
      }
      if (mode === "reset" || mode === "recover") {
        select("login");
        statusLine.textContent =
          "Passwort geändert. Du kannst dich jetzt anmelden.";
        return;
      }
      location.replace("/");
      return;
    }
    if (response.status === 400 && (mode === "invite" || mode === "activate")) {
      const { error } = await response.json();
      statusLine.textContent =
        error?.code === "login_name_unavailable"
          ? "Der Name ist schon vergeben. Wähle einen anderen Namen. Dein Code bleibt gültig."
          : error?.code === "login_name_invalid"
            ? "Bitte prüfe deinen Anmeldenamen."
            : error?.code === "display_name_invalid"
              ? "Bitte prüfe deinen Anzeigenamen."
              : "Bitte prüfe die Passwortregeln.";
      return;
    }
    statusLine.textContent =
      response.status === 429
        ? "Zu viele Versuche. Bitte warte kurz."
        : response.status === 401
          ? "Anmeldename oder Passwort stimmt nicht."
          : response.status === 404
            ? "Dieser Link oder Code ist ungültig, abgelaufen oder bereits verwendet. Fordere bei Bedarf einen neuen Link an."
            : response.status === 400
              ? "Bitte prüfe deine Eingaben."
              : "Der Zugang ist gerade nicht verfügbar.";
  } catch {
    statusLine.textContent =
      "Verbindung fehlgeschlagen. Bitte versuche es erneut.";
  } finally {
    busy(false);
  }
};
