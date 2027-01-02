"use strict";
const messages = {
  stable: ["Stabil", "Stable", "Stable"],
  beta: ["Beta", "Beta", "Bêta"],
  development: [
    "Entwicklungsstand",
    "Development build",
    "Version de développement",
  ],
  pageTitle: [
    "NETGRID · Anmeldung",
    "NETGRID · Sign in",
    "NETGRID · Connexion",
  ],
  server: [
    "Kartenspiel im Browser",
    "Card game in your browser",
    "Jeu de cartes en ligne",
  ],
  language: [
    "Sprache der Oberfläche",
    "Interface language",
    "Langue de l’interface",
  ],
  nav: ["Kontozugang", "Account access", "Accès au compte"],
  playGuide: [
    "So spielst du Netrunner (Englisch)",
    "How to play Netrunner",
    "Comment jouer à Netrunner (en anglais)",
  ],
  playGuideTarget: [
    "BoardGameGeek (öffnet in einem neuen Tab)",
    "BoardGameGeek (opens in a new tab)",
    "BoardGameGeek (s’ouvre dans un nouvel onglet)",
  ],
  whatsNew: ["Was ist neu?", "What’s new?", "Quoi de neuf ?"],
  updatesTarget: [
    "GitHub-Wiki (öffnet in einem neuen Tab)",
    "GitHub Wiki (opens in a new tab)",
    "Wiki GitHub (s’ouvre dans un nouvel onglet)",
  ],
  project: [
    "NETGRID-Projekt auf GitHub",
    "NETGRID project on GitHub",
    "Projet NETGRID sur GitHub",
  ],
  noScript: [
    "Aktiviere JavaScript, um dich anzumelden.",
    "Enable JavaScript to sign in.",
    "Activez JavaScript pour vous connecter.",
  ],
  login: ["Anmelden", "Sign in", "Se connecter"],
  register: ["Registrieren", "Register", "S’inscrire"],
  recoveryHint: [
    "Unter „Sicherheit“ kannst du später eine E-Mail-Adresse bestätigen, um dein Passwort selbst zurückzusetzen.",
    "You can verify an email address later under Security to reset your own password.",
    "Vous pourrez confirmer une adresse e-mail dans Sécurité pour réinitialiser votre mot de passe.",
  ],
  closed: [
    "Die Registrierung ist derzeit geschlossen.",
    "Registration is currently closed.",
    "Les inscriptions sont actuellement fermées.",
  ],
  nameTaken: [
    "Dieser Anmeldename ist schon vergeben.",
    "That username is taken.",
    "Ce nom d’utilisateur est déjà pris.",
  ],
  displayTaken: [
    "Dieser Anzeigename ist schon vergeben.",
    "That display name is taken.",
    "Ce nom affiché est déjà pris.",
  ],
  invite: ["Einladung einlösen", "Accept invitation", "Accepter l’invitation"],
  verify: [
    "E-Mail-Adresse bestätigen",
    "Verify email address",
    "Vérifier l’adresse e-mail",
  ],
  activate: [
    "Spielerkonto anlegen",
    "Create player account",
    "Créer un compte joueur",
  ],
  forgot: ["Passwort vergessen?", "Forgot password?", "Mot de passe oublié ?"],
  reset: [
    "Passwort zurücksetzen",
    "Reset password",
    "Réinitialiser le mot de passe",
  ],
  recover: [
    "Neues Passwort festlegen",
    "Set a new password",
    "Choisir un nouveau mot de passe",
  ],
  back: ["Zur Anmeldung", "Back to sign-in", "Revenir à la connexion"],
  registerEmail: [
    "Doch mit E-Mail registrieren",
    "Register with email instead",
    "S’inscrire avec une adresse e-mail",
  ],
  enterReset: [
    "Rücksetzcode eingeben",
    "Enter reset code",
    "Saisir le code de réinitialisation",
  ],
  loginName: ["Anmeldename", "Username", "Nom d’utilisateur"],
  chooseName: [
    "Anmeldename wählen",
    "Choose a username",
    "Choisir un nom d’utilisateur",
  ],
  nameHint: [
    "Verwende für die Anmeldung 3 bis 32 Buchstaben, Ziffern, Punkte, Bindestriche oder Unterstriche.",
    "Use 3 to 32 letters, digits, periods, hyphens or underscores.",
    "Utilisez de 3 à 32 lettres, chiffres, points, traits d’union ou tirets bas.",
  ],
  displayName: ["Anzeigename", "Display name", "Nom affiché"],
  displayHint: [
    "Andere Spieler sehen diesen Namen. Wähle 2 bis 12 Buchstaben oder Ziffern und beginne mit einem Buchstaben.",
    "Other players see this name. Use 2 to 12 letters or digits, starting with a letter.",
    "Les autres joueurs verront ce nom. Utilisez 2 à 12 lettres ou chiffres en commençant par une lettre.",
  ],
  inviteCode: ["Einladungscode", "Invitation code", "Code d’invitation"],
  verifyCode: ["Bestätigungscode", "Verification code", "Code de vérification"],
  resetCode: ["Rücksetzcode", "Reset code", "Code de réinitialisation"],
  email: ["E-Mail-Adresse", "Email address", "Adresse e-mail"],
  optionalEmail: [
    "E-Mail-Adresse (optional)",
    "Email address (optional)",
    "Adresse e-mail (facultative)",
  ],
  optionalHint: [
    "Mit bestätigter Adresse kannst du dein Passwort selbst zurücksetzen. Lässt du das Feld leer, hilft dir bei einem vergessenen Passwort die Administration. Du kannst die Adresse später unter Sicherheit ergänzen.",
    "With a verified address, you can reset your own password. If you leave this blank, ask an administrator for help if you forget it. You can add your address later under Security.",
    "Une adresse vérifiée vous permet de réinitialiser votre mot de passe. Sans adresse, demandez de l’aide à l’administration en cas d’oubli. Vous pourrez l’ajouter plus tard dans la rubrique Sécurité.",
  ],
  verifyHint: [
    "Über den Link in der E-Mail wählst du Anmeldenamen, Anzeigenamen und Passwort. Deine Einladung bleibt bis dahin gültig.",
    "Use the link in the email to choose your username, display name and password. Your invitation stays valid until then.",
    "Le lien dans l’e-mail vous permet de choisir votre nom d’utilisateur, votre nom affiché et votre mot de passe. L’invitation reste valable jusque-là.",
  ],
  signupHint: [
    "Wir schicken dir einen Link, über den du Anmeldenamen, Anzeigenamen und Passwort festlegst. Mit dieser Adresse kannst du später dein Passwort zurücksetzen.",
    "We will send you a link to choose your username, display name and password. You can use this address to reset your password later.",
    "Vous recevrez un lien pour choisir votre nom d’utilisateur, votre nom affiché et votre mot de passe. Cette adresse vous permettra aussi de réinitialiser votre mot de passe.",
  ],
  forgotHint: [
    "Gib die bestätigte E-Mail-Adresse deines Spielerkontos ein.",
    "Enter the verified email address of your player account.",
    "Saisissez l’adresse e-mail vérifiée de votre compte joueur.",
  ],
  password: ["Passwort", "Password", "Mot de passe"],
  newPassword: ["Neues Passwort", "New password", "Nouveau mot de passe"],
  repeat: [
    "Passwort wiederholen",
    "Repeat password",
    "Répéter le mot de passe",
  ],
  passwordHint: [
    "Mindestens 15 Zeichen. Verwende ein eigenes Passwort ohne das Wort NETGRID.",
    "Use a unique password with at least 15 characters and without the word NETGRID.",
    "Choisissez un mot de passe unique d’au moins 15 caractères, sans le mot NETGRID.",
  ],
  acceptTerms: [
    "Mit dem Anlegen des Kontos akzeptierst du die",
    "By creating your account, you accept the",
    "En créant votre compte, vous acceptez les",
  ],
  activateAccount: [
    "Konto aktivieren",
    "Activate account",
    "Activer le compte",
  ],
  send: ["Link senden", "Send link", "Envoyer le lien"],
  sendVerification: [
    "Bestätigungslink senden",
    "Send verification link",
    "Envoyer le lien de vérification",
  ],
  skipEmail: [
    "Ohne E-Mail weiter",
    "Continue without email",
    "Continuer sans adresse e-mail",
  ],
  resend: ["Link erneut senden", "Send link again", "Renvoyer le lien"],
  policyError: [
    "Kontozugang konnte nicht geladen werden. Öffne den Link erneut oder lade die Seite neu.",
    "Account access could not load. Reopen the link or reload the page.",
    "Impossible de charger l’accès au compte. Rouvrez le lien ou actualisez la page.",
  ],
  incompleteCode: [
    "Bitte gib den vollständigen Code ein.",
    "Enter the complete code.",
    "Saisissez le code complet.",
  ],
  mismatch: [
    "Die Passwörter stimmen nicht überein.",
    "The passwords do not match.",
    "Les mots de passe ne correspondent pas.",
  ],
  shortPassword: [
    "Bitte wähle mindestens 15 Zeichen.",
    "Choose at least 15 characters.",
    "Choisissez au moins 15 caractères.",
  ],
  missingDisplay: [
    "Bitte gib einen Anzeigenamen ein.",
    "Enter a display name.",
    "Saisissez un nom affiché.",
  ],
  verifySent: [
    "Für eine freie Adresse erhältst du einen Link, der 30 Minuten gilt.",
    "If the address is available, you will receive a link valid for 30 minutes.",
    "Si l’adresse est disponible, vous recevrez un lien valable 30 minutes.",
  ],
  recoverySent: [
    "Wenn die Adresse bestätigt ist, erhältst du einen Link, der eine Stunde gilt.",
    "If the address is verified, you will receive a link valid for one hour.",
    "Si l’adresse est vérifiée, vous recevrez un lien valable une heure.",
  ],
  checkSpam: [
    "Prüfe auch den Spamordner. Du kannst nach einer Minute erneut anfordern.",
    "Check your spam folder too. You can request another link after one minute.",
    "Vérifiez aussi les courriers indésirables. Vous pouvez redemander un lien au bout d’une minute.",
  ],
  passwordChanged: [
    "Passwort geändert. Du kannst dich jetzt anmelden.",
    "Password changed. You can now sign in.",
    "Mot de passe modifié. Vous pouvez maintenant vous connecter.",
  ],
  taken: [
    "Der Name ist schon vergeben. Wähle einen anderen Namen. Dein Code bleibt gültig.",
    "That username is taken. Choose another one. Your code remains valid.",
    "Ce nom d’utilisateur est déjà pris. Choisissez-en un autre. Votre code reste valable.",
  ],
  invalidLogin: [
    "Bitte prüfe deinen Anmeldenamen.",
    "Check your username.",
    "Vérifiez votre nom d’utilisateur.",
  ],
  invalidDisplay: [
    "Bitte prüfe deinen Anzeigenamen.",
    "Check your display name.",
    "Vérifiez votre nom affiché.",
  ],
  passwordRules: [
    "Bitte prüfe die Passwortregeln.",
    "Check the password requirements.",
    "Vérifiez les règles du mot de passe.",
  ],
  rateLimit: [
    "Zu viele Versuche. Bitte warte kurz.",
    "Too many attempts. Please wait a moment.",
    "Trop de tentatives. Patientez un instant.",
  ],
  wrongCredentials: [
    "Anmeldename oder Passwort stimmt nicht.",
    "Incorrect username or password.",
    "Nom d’utilisateur ou mot de passe incorrect.",
  ],
  invalidLink: [
    "Dieser Link oder Code ist ungültig, abgelaufen oder bereits verwendet. Fordere bei Bedarf einen neuen Link an.",
    "This link or code is invalid, expired or already used. Request a new link if needed.",
    "Ce lien ou ce code est invalide, a expiré ou a déjà été utilisé. Demandez un nouveau lien si nécessaire.",
  ],
  badInput: [
    "Bitte prüfe deine Eingaben.",
    "Check the information you entered.",
    "Vérifiez les informations saisies.",
  ],
  unavailable: [
    "Der Zugang ist gerade nicht verfügbar.",
    "Account access is currently unavailable.",
    "L’accès au compte est indisponible pour le moment.",
  ],
  connectionError: [
    "Verbindung fehlgeschlagen. Bitte versuche es erneut.",
    "Connection failed. Please try again.",
    "Échec de la connexion. Réessayez.",
  ],
  required: [
    "Bitte fülle dieses Feld aus.",
    "Fill in this field.",
    "Remplissez ce champ.",
  ],
  invalidEmail: [
    "Bitte gib eine gültige E-Mail-Adresse ein.",
    "Enter a valid email address.",
    "Saisissez une adresse e-mail valide.",
  ],
  // Same texts as "About" in apps/web/messages, compared by the browser test.
  aboutLink: ["Über NETGRID", "About NETGRID", "À propos de NETGRID"],
  aboutImprint: ["Impressum", "Legal notice", "Mentions légales"],
  aboutPrivacy: ["Datenschutz", "Privacy", "Confidentialité"],
  aboutTerms: [
    "Nutzungsbedingungen",
    "Terms of use",
    "Conditions d’utilisation",
  ],
  aboutClose: ["Schließen", "Close", "Fermer"],
  aboutIntro: [
    "NETGRID ist ein inoffizielles, nicht kommerzielles Fanprojekt.",
    "NETGRID is an unofficial, non-commercial fan project.",
    "NETGRID est un projet de fans non officiel et non commercial.",
  ],
  aboutBasis: [
    "Es basiert auf Netrunner von Richard Garfield, 1996 bei Wizards of the Coast erschienen und in der Welt von Cyberpunk 2020 (R. Talsorian Games) angesiedelt.",
    "It is based on Netrunner by Richard Garfield, published by Wizards of the Coast in 1996 and set in the world of Cyberpunk 2020 (R. Talsorian Games).",
    "Il est basé sur Netrunner de Richard Garfield, publié en 1996 par Wizards of the Coast et situé dans l’univers de Cyberpunk 2020 (R. Talsorian Games).",
  ],
  aboutRights: [
    "Es besteht keine Verbindung zu diesen Unternehmen. Namen, Marken und Kartentexte gehören den jeweiligen Rechteinhabern.",
    "It is not affiliated with these companies. Names, trademarks and card texts belong to their respective owners.",
    "Il n’est pas affilié à ces entreprises. Les noms, les marques et les textes des cartes appartiennent à leurs propriétaires respectifs.",
  ],
  aboutSets: ["Kartensets", "Card sets", "Extensions de cartes"],
  aboutSetOriginal: [
    "Originalset, Proteus und Classic: Wizards of the Coast",
    "Original Set, Proteus and Classic: Wizards of the Coast",
    "Set original, Proteus et Classic : Wizards of the Coast",
  ],
  aboutSetSilent: [
    "Zwei Zusatzkarten in Classic: aus „Silent Impact“, veröffentlicht von NROHub",
    "Two additional cards in Classic: from “Silent Impact”, published by NROHub",
    "Deux cartes supplémentaires dans Classic : issues de « Silent Impact », publié par NROHub",
  ],
  aboutSetChrysalid: [
    "Chrysalid Matrix: Skipper Pickle, 1998–2003",
    "Chrysalid Matrix: Skipper Pickle, 1998–2003",
    "Chrysalid Matrix : Skipper Pickle, 1998–2003",
  ],
  aboutSetPatterns: [
    "Repeat Intrusion Patterns: R. G. Flack, 1999",
    "Repeat Intrusion Patterns: R. G. Flack, 1999",
    "Repeat Intrusion Patterns : R. G. Flack, 1999",
  ],
  aboutSetMaintenance: [
    "Maintenance Window: LevelX2, eigens für NETGRID entworfen",
    "Maintenance Window: LevelX2, designed for NETGRID",
    "Maintenance Window : LevelX2, conçu pour NETGRID",
  ],
  aboutProject: ["Projekt", "Project", "Projet"],
  aboutInitiator: [
    "Initiiert von LevelX2 und mit KI-Werkzeugen entwickelt.",
    "Initiated by LevelX2 and developed with AI tools.",
    "Lancé par LevelX2 et développé avec des outils d’IA.",
  ],
  aboutSource: [
    "Quellcode auf GitHub",
    "Source code on GitHub",
    "Code source sur GitHub",
  ],
};
const byId = (id) => document.getElementById(id);
const motifs = document.querySelectorAll('meta[name="netgrid-login-image"]');
function pickLoginMotif() {
  if (!motifs.length) throw Error("netgrid_login_motifs_missing");
  // Only accept complete, equally sized ranges of the 32-bit draw.
  const range = Math.floor(2 ** 32 / motifs.length);
  const draw = new Uint32Array(1);
  let index;
  do {
    index = Math.floor(crypto.getRandomValues(draw)[0] / range);
  } while (index >= motifs.length);
  return motifs[index].content;
}

const world = new Image();
world.fetchPriority = "high";
world.src = pickLoginMotif();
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
const buttons = document.querySelectorAll("nav button");
const validToken = /^[A-Za-z0-9_-]{43}$/;
let mode;
let emailMode;
let selfRegistrationOpen = false;
let serverVersion;
let releaseChannel;
const language = byId("language");
const languages = byId("languages");
const languageOptions = [...languages.querySelectorAll("button")];
const accessLocales = ["de", "en", "fr"];
let locale = "de";
let statusKeys = [];
let submitOverride;
const invalidFields = new Set();
const info = byId("info");
const infoBody = byId("infoBody");
const infoButtons = document.querySelectorAll("[data-info]");
const infoTitles = {
  about: "aboutLink",
  imprint: "aboutImprint",
  privacy: "aboutPrivacy",
  terms: "aboutTerms",
};
let legalPages = {};
let infoPage;
// The operator's plain text: a line starting with ## is a heading, blank lines
// separate paragraphs.
function legalText(text) {
  return text
    .split(/^(## .*)$|\n{2,}/m)
    .filter((part) => part?.trim())
    .map((part) => {
      const heading = part.startsWith("## ");
      const element = document.createElement(heading ? "h3" : "p");
      element.textContent = heading ? part.slice(3) : part.trim();
      return element;
    });
}
// The text in the chosen language, else in one that exists.
function legalPage(page) {
  if (page === "imprint") return { text: legalPages.imprint };
  const pages = {
    en: legalPages[page + "En"],
    de: legalPages[page + "De"],
    fr: legalPages[page + "Fr"],
  };
  const lang = [locale, "en", "de", "fr"].find((key) => pages[key]);
  return { lang, text: pages[lang] };
}
function renderInfo() {
  if (!infoPage) return;
  const about = infoPage === "about";
  byId("aboutText").hidden = !about;
  infoBody.hidden = about;
  const { lang, text } = about ? { text: "" } : legalPage(infoPage);
  if (lang) infoBody.lang = lang;
  else infoBody.removeAttribute("lang");
  infoBody.replaceChildren(...legalText(text));
  byId("infoTitle").textContent = t(infoTitles[infoPage]);
}
for (const button of infoButtons)
  button.onclick = () => {
    infoPage = button.dataset.info;
    renderInfo();
    info.showModal();
    info.scrollTop = 0;
  };
byId("infoClose").onclick = () => info.close();
info.addEventListener("click", (event) => {
  if (event.target === info) info.close();
});
const t = (key) => messages[key][accessLocales.indexOf(locale)];
function renderStatus() {
  statusLine.textContent = statusKeys.map(t).join(" ");
  for (const field of invalidFields) translateValidation(field);
}
function setStatus(...keys) {
  statusKeys = keys;
  renderStatus();
}
function renderLabels() {
  document.documentElement.lang = locale;
  if (serverVersion) {
    const { productVersion, buildNumber } = serverVersion;
    byId("version").textContent =
      "V" + productVersion + (buildNumber ? " · Build " + buildNumber : "");
    byId("channel").textContent = releaseChannel ? t(releaseChannel) : "";
  }
  const selected = languageOptions.find((option) => option.lang === locale);
  const name = selected.textContent.trim();
  language.replaceChildren(selected.querySelector("svg").cloneNode(true), name);
  language.setAttribute("aria-label", `${t("language")} – ${name}`);
  languages.setAttribute("aria-label", t("language"));
  for (const option of languageOptions)
    option.setAttribute("aria-checked", String(option === selected));
  document.querySelector("nav").setAttribute("aria-label", t("nav"));
  for (const element of document.querySelectorAll("[data-text]"))
    element.textContent = t(element.dataset.text);
  const optional = mode === "verify" && emailMode === "optional";
  const signup =
    mode === "invite" || mode === "activate" || mode === "register";
  const request = mode === "forgot" || mode === "verify" || mode === "signup";
  byId("title").textContent = t(
    optional ? "invite" : mode === "signup" ? "register" : mode || "login",
  );
  submit.textContent = t(
    submitOverride ??
      (optional
        ? email.value.trim()
          ? "sendVerification"
          : "skipEmail"
        : signup && mode !== "register"
          ? "activateAccount"
          : request
            ? "send"
            : mode || "login"),
  );
  byId("loginLabel").textContent = t(signup ? "chooseName" : "loginName");
  byId("emailLabel").textContent = t(optional ? "optionalEmail" : "email");
  byId("emailHint").textContent = t(
    optional
      ? "optionalHint"
      : mode === "verify"
        ? "verifyHint"
        : mode === "signup"
          ? "signupHint"
          : "forgotHint",
  );
  byId("codeField").querySelector("span").textContent = t(
    mode === "reset" || mode === "recover"
      ? "resetCode"
      : mode === "activate"
        ? "verifyCode"
        : "inviteCode",
  );
  byId("passwordLabel").textContent = t(
    mode && mode !== "login" ? "newPassword" : "password",
  );
  renderStatus();
  renderInfo();
}
const storedLocale = document.cookie.match(
  /(?:^|;\s*)netgrid\.locale=(de|en|fr)(?:;|$)/,
)?.[1];
locale =
  storedLocale ??
  navigator.languages
    .map((value) => value.toLowerCase().split("-")[0])
    .find((value) => accessLocales.includes(value)) ??
  "de";
function saveLocale() {
  document.cookie = `netgrid.locale=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}
if (!storedLocale) saveLocale();
const languageChoice = language.parentElement;
languageChoice.hidden = false;
function showLanguages(open) {
  languages.hidden = !open;
  language.setAttribute("aria-expanded", String(open));
  if (open) languages.querySelector('[aria-checked="true"]').focus();
}
language.addEventListener("click", () => showLanguages(languages.hidden));
for (const option of languageOptions) {
  option.addEventListener("click", () => {
    locale = option.lang;
    saveLocale();
    renderLabels();
    showLanguages(false);
    language.focus();
  });
}
languageChoice.addEventListener("focusout", (event) => {
  if (!languageChoice.contains(event.relatedTarget)) showLanguages(false);
});
languageChoice.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !languages.hidden) {
    event.preventDefault();
    showLanguages(false);
    language.focus();
    return;
  }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  if (languages.hidden) return showLanguages(true);
  const current = languageOptions.indexOf(document.activeElement);
  const count = languageOptions.length;
  const offset = event.key === "ArrowDown" ? 1 : -1;
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? count - 1
        : (current + offset + count) % count;
  languageOptions[next].focus();
});
function translateValidation(field) {
  field.setCustomValidity("");
  if (field.validity.valid) return;
  field.setCustomValidity(
    t(
      field.validity.valueMissing
        ? "required"
        : field.validity.typeMismatch
          ? "invalidEmail"
          : "badInput",
    ),
  );
}
for (const field of form.querySelectorAll("input")) {
  field.addEventListener("invalid", () => {
    invalidFields.add(field);
    translateValidation(field);
  });
  field.addEventListener("input", () => {
    field.setCustomValidity("");
    invalidFields.delete(field);
  });
}
email.addEventListener("input", () => {
  if (mode === "verify" && emailMode === "optional") {
    submitOverride = undefined;
    setStatus();
    renderLabels();
  }
});
renderLabels();
function select(next, token = "", skipEmail = false) {
  const enabled = emailMode === "required" || emailMode === "optional";
  mode =
    enabled && next === "invite" && !skipEmail
      ? "verify"
      : emailMode === "required" && next === "register"
        ? "signup"
        : next;
  const optional = mode === "verify" && emailMode === "optional";
  form.reset();
  for (const field of form.querySelectorAll("input"))
    field.setCustomValidity("");
  invalidFields.clear();
  submitOverride = undefined;
  displayEdited = false;
  setStatus();
  const loggingIn = mode === "login";
  const request = mode === "verify" || mode === "forgot" || mode === "signup";
  const signup =
    mode === "invite" || mode === "activate" || mode === "register";
  const needsCode = !["forgot", "register", "signup", "login"].includes(mode);
  byId("recoveryHint").hidden = mode !== "register" || emailMode !== "optional";
  byId("loginField").hidden = login.disabled = !loggingIn && !signup;
  byId("nameHint").hidden = !signup;
  byId("displayField").hidden = displayName.disabled = !signup;
  byId("emailField").hidden = email.disabled = !request;
  email.required = !optional;
  byId("emailHint").hidden = !request;
  code.disabled = !needsCode;
  byId("codeField").hidden = !needsCode || validToken.test(token);
  byId("passwordField").hidden = password.disabled = request;
  byId("repeatField").hidden = repeat.disabled = loggingIn || request;
  byId("hint").hidden = loggingIn || request;
  // Wherever an account is created, its terms are named next to the button.
  byId("acceptTerms").hidden = !signup || !legalPage("terms").text;
  repeat.required = !repeat.disabled;
  code.required = needsCode;
  password.autocomplete = loggingIn ? "current-password" : "new-password";
  code.value = token;
  renderLabels();
  for (const button of buttons) {
    const target = button.dataset.mode;
    button.hidden =
      target === mode ||
      (target === "register" && (!selfRegistrationOpen || !loggingIn)) ||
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
  selfRegistrationOpen = false;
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
    const policy = await response.json();
    serverVersion = policy.serverVersion;
    releaseChannel = policy.releaseChannel;
    emailMode = policy.accountEmailMode;
    if (!["off", "optional", "required"].includes(emailMode))
      throw Error("invalid_email_mode");
    if ((key === "verify" || key === "recover") && emailMode === "off")
      throw Error("email_unavailable");
    selfRegistrationOpen = policy.selfRegistrationOpen === true;
    legalPages = policy.legalPages ?? {};
    for (const button of infoButtons)
      if (button.dataset.info !== "about")
        button.hidden = !legalPage(button.dataset.info).text;
    select(
      key === "verify" ? "activate" : key || "login",
      key ? query.get(key) : "",
    );
    busy(false);
  } catch {
    select("login");
    setStatus("policyError");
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
  setStatus();
  const token = code.value.trim();
  if (!code.disabled && !validToken.test(token)) {
    setStatus("incompleteCode");
    return;
  }
  if (mode === "verify" && emailMode === "optional" && !email.value.trim()) {
    select("invite", token, true);
    login.focus();
    return;
  }
  if (!repeat.disabled) {
    if (password.value !== repeat.value) {
      setStatus("mismatch");
      return;
    }
    if (Array.from(password.value.normalize("NFC")).length < 15) {
      setStatus("shortPassword");
      return;
    }
  }
  if (!displayName.disabled && !displayName.value.trim()) {
    setStatus("missingDisplay");
    return;
  }
  const credentials = {
    ...(!displayName.disabled ? { displayName: displayName.value.trim() } : {}),
    loginName: login.value.trim(),
    password: password.value,
  };
  const [route, data] = {
    login: ["login", credentials],
    register: ["register", credentials],
    invite: ["invites/" + token + "/accept", credentials],
    reset: ["resets/" + token + "/accept", { newPassword: password.value }],
    verify: ["email/verify", { token, email: email.value.trim() }],
    signup: ["email/verify", { email: email.value.trim() }],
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
      if (mode === "verify" || mode === "signup" || mode === "forgot") {
        setStatus(
          mode === "forgot" ? "recoverySent" : "verifySent",
          "checkSpam",
        );
        submitOverride = "resend";
        renderLabels();
        return;
      }
      if (mode === "reset" || mode === "recover") {
        select("login");
        setStatus("passwordChanged");
        return;
      }
      location.replace("/");
      return;
    }
    if (
      response.status === 409 &&
      ["register", "signup", "activate"].includes(mode)
    ) {
      const { error } = await response.json();
      setStatus(
        error?.code === "beta_registration_closed" ? "closed" : "unavailable",
      );
      return;
    }
    if (response.status === 400 && !displayName.disabled) {
      const { error } = await response.json();
      if (error?.code === "display_name_unavailable") {
        setStatus("displayTaken");
        return;
      }
      setStatus(
        error?.code === "login_name_unavailable"
          ? mode === "register"
            ? "nameTaken"
            : "taken"
          : error?.code === "login_name_invalid"
            ? "invalidLogin"
            : error?.code === "display_name_invalid"
              ? "invalidDisplay"
              : "passwordRules",
      );
      return;
    }
    setStatus(
      response.status === 429
        ? "rateLimit"
        : response.status === 401
          ? "wrongCredentials"
          : response.status === 404
            ? "invalidLink"
            : response.status === 400
              ? "badInput"
              : "unavailable",
    );
  } catch {
    setStatus("connectionError");
  } finally {
    busy(false);
  }
};
