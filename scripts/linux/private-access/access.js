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
const modes = {
  login: "Anmelden",
  invite: "Einladung einlösen",
  reset: "Passwort zurücksetzen",
};
const buttons = document.querySelectorAll("nav button");
let mode;
function select(next, token = "") {
  mode = next;
  form.reset();
  statusLine.textContent = "";
  const loggingIn = mode === "login";
  byId("title").textContent = modes[mode];
  submit.textContent = mode === "invite" ? "Konto aktivieren" : modes[mode];
  byId("loginField").hidden = login.disabled = mode === "reset";
  byId("loginLabel").textContent =
    mode === "invite" ? "Spielername wählen" : "Anmeldename";
  byId("nameHint").hidden = mode !== "invite";
  code.disabled = loggingIn;
  byId("codeField").hidden =
    loggingIn || (mode === "invite" && /^[A-Za-z0-9_-]{43}$/.test(token));
  byId("repeatField").hidden = repeat.disabled = loggingIn;
  byId("hint").hidden = loggingIn;
  repeat.required = code.required = !loggingIn;
  byId("codeField").querySelector("span").textContent =
    mode === "reset" ? "Rücksetzcode" : "Einladungscode";
  byId("passwordLabel").textContent = loggingIn ? "Passwort" : "Neues Passwort";
  password.autocomplete = loggingIn ? "current-password" : "new-password";
  code.value = token;
  for (const button of buttons) button.hidden = button.dataset.mode === mode;
}
for (const button of buttons)
  button.onclick = () => select(button.dataset.mode);
const query = new URLSearchParams(location.hash.slice(1) || location.search);
const initial = query.has("invite")
  ? "invite"
  : query.has("reset")
    ? "reset"
    : "login";
select(initial, query.get(initial) || "");
if (initial !== "login") history.replaceState(null, "", "/");
form.onsubmit = async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  statusLine.textContent = "";
  const token = code.value.trim();
  if (mode !== "login") {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      statusLine.textContent = "Bitte gib den vollständigen Code ein.";
      return;
    }
    if (password.value !== repeat.value) {
      statusLine.textContent = "Die Passwörter stimmen nicht überein.";
      return;
    }
    if (Array.from(password.value.normalize("NFC")).length < 15) {
      statusLine.textContent = "Bitte wähle mindestens 15 Zeichen.";
      return;
    }
  }
  const route = mode === "login" ? "login" : mode + "s/" + token + "/accept";
  const data =
    mode === "login"
      ? { loginName: login.value.trim(), password: password.value }
      : mode === "invite"
        ? { loginName: login.value.trim(), password: password.value }
        : { newPassword: password.value };
  for (const button of [submit, ...buttons]) button.disabled = true;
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
      if (mode === "reset") {
        select("login");
        statusLine.textContent =
          "Passwort geändert. Du kannst dich jetzt anmelden.";
        return;
      }
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw Error("unexpected_response");
      location.replace(location.href);
      return;
    }
    if (response.status === 400 && mode === "invite") {
      const { error } = await response.json();
      statusLine.textContent =
        error?.code === "login_name_unavailable"
          ? "Der Name ist schon vergeben. Wähle einen anderen Namen. Dein Code bleibt gültig."
          : error?.code === "login_name_invalid"
            ? "Bitte prüfe deinen Spielernamen."
            : "Bitte prüfe die Passwortregeln.";
      return;
    }
    statusLine.textContent =
      response.status === 429
        ? "Zu viele Versuche. Bitte warte kurz."
        : response.status === 401
          ? "Anmeldename oder Passwort stimmt nicht."
          : response.status === 404
            ? mode === "invite"
              ? "Diese Einladung ist ungültig, gesperrt oder bereits verwendet."
              : "Dieser Rücksetzcode ist ungültig, abgelaufen oder bereits verwendet."
            : response.status === 400
              ? "Bitte prüfe deine Eingaben und die Passwortregeln."
              : "Der Zugang ist gerade nicht verfügbar.";
  } catch {
    statusLine.textContent =
      "Verbindung fehlgeschlagen. Bitte versuche es erneut.";
  } finally {
    for (const button of [submit, ...buttons]) button.disabled = false;
  }
};
