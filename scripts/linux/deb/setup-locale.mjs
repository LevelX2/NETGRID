const locales = ["de", "en", "fr"];

export function terminalLocale(env) {
  // POSIX precedence; LANGUAGE can select the preferred message language
  // only when the effective locale is not C/POSIX.
  const effective = env.LC_ALL || env.LC_MESSAGES || env.LANG || "";
  const normalize = (value) => value.toLowerCase().split(/[-_.@]/, 1)[0];
  if (["c", "posix"].includes(normalize(effective))) return "de";
  const candidates = [...(env.LANGUAGE || "").split(":"), effective];
  return candidates.map(normalize).find((key) => locales.includes(key)) ?? "de";
}

export function chooseLocale(answer, fallback) {
  const value = answer.trim().toLowerCase();
  if (!value) return fallback;
  if (locales.includes(value)) return value;
  return /^[123]$/.test(value) ? locales[Number(value) - 1] : undefined;
}

export const setupMessages = {
  systemd: [
    "systemd ist nicht erreichbar. Es wurden keine Dienste gestartet.",
    "systemd is unavailable. No services were started.",
    "systemd est inaccessible. Aucun service n’a été démarré.",
  ],
  dns: [
    "Bitte einen DNS-Namen wie spiel.example.org oder seine HTTPS-Adresse ohne Port und Pfad angeben.",
    "Enter a DNS name such as game.example.org or its HTTPS address without a port or path.",
    "Saisissez un nom DNS comme jeu.example.org ou son adresse HTTPS, sans port ni chemin.",
  ],
  port: [
    "Bitte einen Port von 1024 bis 65535 angeben.",
    "Enter a port between 1024 and 65535.",
    "Saisissez un port compris entre 1024 et 65535.",
  ],
  distinctPorts: [
    "Web und Spielserver brauchen verschiedene Ports.",
    "The web client and game server need different ports.",
    "Le client web et le serveur de jeu doivent utiliser des ports distincts.",
  ],
  salt: [
    "Der gespeicherte Token-Salt ist ungültig. Er wird nicht automatisch ersetzt.",
    "The stored token salt is invalid. It will not be replaced automatically.",
    "Le sel des jetons enregistré est invalide. Il ne sera pas remplacé automatiquement.",
  ],
  loginRule: [
    "Anmeldename: 3 bis 32 Buchstaben, Ziffern, Punkte, Unterstriche oder Bindestriche.",
    "Username: 3 to 32 letters, digits, periods, underscores or hyphens.",
    "Nom d’utilisateur : 3 à 32 lettres, chiffres, points, tirets bas ou traits d’union.",
  ],
  displayRule: [
    "Der Anzeigename muss mit einem Buchstaben beginnen und 2 bis 12 Buchstaben oder Ziffern enthalten.",
    "Use 2 to 12 letters or digits for the display name, starting with a letter.",
    "Le nom affiché doit commencer par une lettre et contenir de 2 à 12 lettres ou chiffres.",
  ],
  passwordMatch: [
    "Beide Eingaben müssen übereinstimmen und das Passwort muss 15 bis 256 Zeichen haben.",
    "Both entries must match and the password must contain 15 to 256 characters.",
    "Les deux saisies doivent correspondre et le mot de passe doit contenir de 15 à 256 caractères.",
  ],
  passwordName: [
    "Das Passwort darf nicht dem Anmeldenamen entsprechen oder NETGRID enthalten.",
    "The password must not match the username or contain NETGRID.",
    "Le mot de passe ne doit pas correspondre au nom d’utilisateur ni contenir NETGRID.",
  ],
  certPath: [
    "Ungültiger lokaler Zertifikatspfad.",
    "Invalid local certificate path.",
    "Chemin local du certificat invalide.",
  ],
  privateFile: [
    "Datei {1} muss eine root-eigene private Datei sein.",
    "File {1} must be a private file owned by root.",
    "Le fichier {1} doit être privé et appartenir à root.",
  ],
  privateDir: [
    "Verzeichnis {1} hat unerwarteten Eigentümer oder Schreibrechte.",
    "Directory {1} has unexpected ownership or write permissions.",
    "Le répertoire {1} a un propriétaire ou des droits d’écriture inattendus.",
  ],
  preserveFile: [
    "Vorhandene Datei {1} bleibt unverändert.",
    "Existing file {1} was left unchanged.",
    "Le fichier existant {1} reste inchangé.",
  ],
  unitChanging: [
    "Die NETGRID-Dienste wechseln gerade ihren Zustand. Danach erneut starten.",
    "The NETGRID services are changing state. Try again when they have finished.",
    "Les services NETGRID changent d’état. Réessayez ensuite.",
  ],
  shortPassword: [
    "Das Passwort ist zu kurz.",
    "The password is too short.",
    "Le mot de passe est trop court.",
  ],
  longPassword: [
    "Das Passwort ist zu lang.",
    "The password is too long.",
    "Le mot de passe est trop long.",
  ],
  blockedPassword: [
    "Das Passwort steht auf der Sperrliste. Bitte ein anderes wählen.",
    "That password is blocked. Choose a different one.",
    "Ce mot de passe est interdit. Choisissez-en un autre.",
  ],
  existingAccounts: [
    "Es gibt bereits Konten. Kein Passwort wurde überschrieben.",
    "Accounts already exist. No password was overwritten.",
    "Des comptes existent déjà. Aucun mot de passe n’a été remplacé.",
  ],
  accountTool: [
    "NETGRID-Kontenwerkzeug kann nicht gestartet werden.",
    "The NETGRID account tool could not start.",
    "Impossible de démarrer l’outil de gestion des comptes NETGRID.",
  ],
  accountError: [
    "Kontenbestand konnte nicht sicher geprüft oder eingerichtet werden. Daten bleiben erhalten; keine weiteren Konten anlegen.",
    "Accounts could not be checked or set up safely. Data is preserved; do not create more accounts.",
    "Impossible de vérifier ou de configurer les comptes en toute sécurité. Les données sont conservées ; ne créez pas d’autres comptes.",
  ],
  transitionCheck: [
    "Ein Paketwechsel ist noch nicht abgeschlossen. Zuerst dpkg --configure -a prüfen.",
    "A package operation is still pending. Check dpkg --configure -a first.",
    "Une opération sur le paquet est encore en cours. Vérifiez d’abord dpkg --configure -a.",
  ],
  unreadyUnit: [
    "Ein Dienst läuft ohne gültige Einrichtung. Erst geordnet stoppen.",
    "A service is running without a valid setup. Stop it cleanly first.",
    "Un service tourne sans configuration valide. Arrêtez-le proprement d’abord.",
  ],
  occupiedPort: [
    "Loopback-Port {1} ist belegt. NETGRID wurde nicht gestartet.",
    "Loopback port {1} is already in use. NETGRID was not started.",
    "Le port de bouclage {1} est déjà utilisé. NETGRID n’a pas démarré.",
  ],
  nginxRead: [
    "Vorhandene nginx-Konfiguration ist nicht prüfbar. Bitte zuerst sudo nginx -t ausführen.",
    "Cannot check the existing nginx configuration. Run sudo nginx -t first.",
    "Impossible de vérifier la configuration nginx existante. Exécutez d’abord sudo nginx -t.",
  ],
  nginxDomain: [
    "Die Domain ist bereits in nginx eingerichtet. Die fremde Konfiguration bleibt unverändert.",
    "This domain is already configured in nginx. The existing configuration was left unchanged.",
    "Ce domaine est déjà configuré dans nginx. La configuration existante reste inchangée.",
  ],
  nginxVirtualHost: [
    "Vorhandener NETGRID-Virtualhost weicht ab und bleibt unverändert.",
    "The existing NETGRID virtual host does not match and was left unchanged.",
    "L’hôte virtuel NETGRID existant diffère et reste inchangé.",
  ],
  bootstrapLive: [
    "Zur Ersteinrichtung dürfen keine Dienste auf die Kontendatenbank zugreifen.",
    "Services must not access the accounts database during initial setup.",
    "Aucun service ne doit accéder à la base des comptes pendant la première configuration.",
  ],
  bootstrapUnusable: [
    "Administrator-Konto hat noch keinen benutzbaren Passwortzugang.",
    "The administrator account does not yet have a usable password.",
    "Le compte administrateur n’a pas encore de mot de passe utilisable.",
  ],
  nginxInvalid: [
    "Neue nginx-Datei ist nicht gültig. Bestehende nginx-Konfiguration bleibt aktiv.",
    "The new nginx file is invalid. The existing nginx configuration remains active.",
    "Le nouveau fichier nginx est invalide. La configuration nginx existante reste active.",
  ],
  nginxMissingInclude: [
    "nginx bindet /etc/nginx/conf.d/*.conf nicht ein. Bestehende nginx-Konfiguration nicht geändert.",
    "nginx does not include /etc/nginx/conf.d/*.conf. Existing nginx configuration was not changed.",
    "nginx n’inclut pas /etc/nginx/conf.d/*.conf. La configuration nginx existante n’a pas été modifiée.",
  ],
  unitStart: [
    "Dienst {1} konnte nicht starten. journalctl -u {1} prüfen.",
    "Service {1} could not start. Check journalctl -u {1}.",
    "Le service {1} n’a pas démarré. Vérifiez journalctl -u {1}.",
  ],
  serverCheck: [
    "Spielserver auf 127.0.0.1:{1} hat den erwarteten Build nicht bestätigt. journalctl -u {2} prüfen.",
    "The game server at 127.0.0.1:{1} did not confirm the expected build. Check journalctl -u {2}.",
    "Le serveur de jeu sur 127.0.0.1:{1} n’a pas confirmé le build attendu. Vérifiez journalctl -u {2}.",
  ],
  webCheck: [
    "Webclient auf 127.0.0.1:{1} hat Adresse und Build nicht bestätigt. journalctl -u {2} prüfen.",
    "The web client at 127.0.0.1:{1} did not confirm the address and build. Check journalctl -u {2}.",
    "Le client web sur 127.0.0.1:{1} n’a pas confirmé l’adresse et le build. Vérifiez journalctl -u {2}.",
  ],
  nginxStart: [
    "nginx muss vor der Einrichtung laufen. sudo systemctl start nginx prüfen.",
    "nginx must be running before setup. Check sudo systemctl start nginx.",
    "nginx doit être démarré avant la configuration. Vérifiez sudo systemctl start nginx.",
  ],
  nginxInactive: [
    "nginx läuft nicht.",
    "nginx is not running.",
    "nginx n’est pas démarré.",
  ],
  nginxReload: [
    "nginx konnte die neue Konfiguration nicht laden.",
    "nginx could not load the new configuration.",
    "nginx n’a pas pu charger la nouvelle configuration.",
  ],
  tlsCheck: [
    "Lokale HTTPS-Anmeldung nicht bestätigt. Domain, Zertifikatskette und den nginx-Virtualhost prüfen.",
    "Local HTTPS sign-in was not confirmed. Check the domain, certificate chain and nginx virtual host.",
    "La connexion HTTPS locale n’a pas été confirmée. Vérifiez le domaine, la chaîne de certificats et l’hôte virtuel nginx.",
  ],
  enable: [
    "NETGRID läuft, konnte aber nicht für den Systemstart eingerichtet werden.",
    "NETGRID is running but could not be enabled at system startup.",
    "NETGRID tourne, mais son lancement au démarrage du système n’a pas pu être activé.",
  ],
  rollback: [
    "NETGRID-Dienste konnten nicht zurückgesetzt werden.",
    "The NETGRID services could not be rolled back.",
    "Impossible de rétablir l’état précédent des services NETGRID.",
  ],
  rollbackUnits: [
    "Eigene gestartete Paketdienste mit systemctl status prüfen und erforderlichenfalls stoppen.",
    "Check the services started by this package with systemctl status and stop them if necessary.",
    "Vérifiez les services démarrés par ce paquet avec systemctl status et arrêtez-les si nécessaire.",
  ],
  rollbackNginx: [
    "nginx-Rücknahme noch ausstehend.",
    "nginx rollback is still pending.",
    "Le rétablissement de la configuration nginx est toujours en attente.",
  ],
  rollbackReload: [
    "nginx konnte nach Rücknahme des NETGRID-Virtualhosts nicht neu laden. nginx -t und systemctl reload nginx prüfen.",
    "nginx could not reload after removing the NETGRID virtual host. Check nginx -t and systemctl reload nginx.",
    "nginx n’a pas pu se recharger après le retrait de l’hôte virtuel NETGRID. Vérifiez nginx -t et systemctl reload nginx.",
  ],
  terminal: [
    "sudo netgrid setup benötigt ein interaktives Terminal.",
    "sudo netgrid setup requires an interactive terminal.",
    "sudo netgrid setup nécessite un terminal interactif.",
  ],
  gameAssetsUnavailable: [
    "Die freigegebene Kartenbildauswahl konnte nicht geprüft oder vorbereitet werden. Keine Einrichtung gestartet. Prüfe Verbindung, Speicher und Paketstand.",
    "The approved card image selection could not be verified or prepared. Setup was not started. Check connectivity, storage and package identity.",
    "La sélection d’images de cartes approuvée n’a pas pu être vérifiée ou préparée. Configuration non démarrée. Vérifiez la connexion, l’espace disque et la version du paquet.",
  ],
  incompleteInstall: [
    "Installation nicht vollständig. sudo dpkg --configure -a prüfen.",
    "Installation is incomplete. Check sudo dpkg --configure -a.",
    "L’installation est incomplète. Vérifiez sudo dpkg --configure -a.",
  ],
  transition: [
    "Ein Paketwechsel ist noch nicht abgeschlossen.",
    "A package operation is still pending.",
    "Une opération sur le paquet n’est pas terminée.",
  ],
  missingServiceUser: [
    "NETGRID-Dienstkonto fehlt.",
    "The NETGRID service account is missing.",
    "Le compte de service NETGRID est absent.",
  ],
  serviceUser: [
    "Ungültiges NETGRID-Dienstkonto.",
    "Invalid NETGRID service account.",
    "Compte de service NETGRID invalide.",
  ],
  cancel: [
    "Einrichtung abgebrochen. Konten und gespeicherte Einstellungen bleiben erhalten.",
    "Setup cancelled. Accounts and saved settings are unchanged.",
    "Configuration annulée. Les comptes et les réglages enregistrés restent inchangés.",
  ],
  sttyRead: [
    "Terminalmodus nicht lesbar.",
    "Could not read the terminal mode.",
    "Impossible de lire le mode du terminal.",
  ],
  sttyHide: [
    "Passwort kann nicht verdeckt gelesen werden.",
    "Cannot read the password with terminal echo disabled.",
    "Impossible de lire le mot de passe sans affichage.",
  ],
  sttyRestore: [
    "Terminal-Echo wieder mit stty sane aktivieren.",
    "Restore terminal echo with stty sane.",
    "Rétablissez l’écho du terminal avec stty sane.",
  ],
  badSettings: [
    "Die gespeicherte Konfiguration ist unvollständig. Der Token-Salt wird nicht ersetzt.",
    "Stored settings are incomplete. The token salt will not be replaced.",
    "La configuration enregistrée est incomplète. Le sel des jetons ne sera pas remplacé.",
  ],
  askDomain: [
    "Domain oder HTTPS-Adresse: ",
    "Domain or HTTPS address: ",
    "Domaine ou adresse HTTPS : ",
  ],
  askWeb: [
    "Web-Port auf 127.0.0.1 [19124]: ",
    "Web port on 127.0.0.1 [19124]: ",
    "Port web sur 127.0.0.1 [19124] : ",
  ],
  askServer: [
    "Spielserver-Port auf 127.0.0.1 [19125]: ",
    "Game server port on 127.0.0.1 [19125]: ",
    "Port du serveur de jeu sur 127.0.0.1 [19125] : ",
  ],
  askMailHost: [
    "Mailserver (SMTP) für Bestätigungen und Passwort-Rücksetzung, leer = ohne E-Mail: ",
    "Mail server (SMTP) for confirmations and password resets, blank = no email: ",
    "Serveur de messagerie (SMTP) pour les confirmations et les mots de passe oubliés, vide = sans e-mail : ",
  ],
  askMailPort: ["SMTP-Port [587]: ", "SMTP port [587]: ", "Port SMTP [587] : "],
  askMailFrom: [
    "Absenderadresse: ",
    "Sender address: ",
    "Adresse de l’expéditeur : ",
  ],
  askMailLogin: [
    "SMTP-Benutzername, leer = ohne Anmeldung: ",
    "SMTP username, blank = no authentication: ",
    "Nom d’utilisateur SMTP, vide = sans authentification : ",
  ],
  askMailPassword: [
    "SMTP-Passwort: ",
    "SMTP password: ",
    "Mot de passe SMTP : ",
  ],
  mailHost: [
    "Bitte einen Mailserver wie mail.example.org ohne Port angeben.",
    "Enter a mail server such as mail.example.org without a port.",
    "Saisissez un serveur de messagerie comme mail.example.org, sans port.",
  ],
  mailPort: [
    "Bitte einen SMTP-Port von 1 bis 65535 angeben.",
    "Enter an SMTP port between 1 and 65535.",
    "Saisissez un port SMTP compris entre 1 et 65535.",
  ],
  mailAddress: [
    "Bitte eine einzelne gültige Absenderadresse angeben.",
    "Enter a single valid sender address.",
    "Saisissez une seule adresse d’expéditeur valide.",
  ],
  mailLogin: [
    "SMTP-Benutzername und Passwort nur gemeinsam und ohne Steuerzeichen angeben.",
    "Enter the SMTP username and password together and without control characters.",
    "Saisissez ensemble le nom d’utilisateur et le mot de passe SMTP, sans caractères de contrôle.",
  ],
  mailOn: [
    "E-Mail-Versand ist eingerichtet. Einstellungen: {1}. Nach Änderungen sudo systemctl restart {2} ausführen.",
    "Email delivery is set up. Settings: {1}. After changes, run sudo systemctl restart {2}.",
    "L’envoi d’e-mails est configuré. Réglages : {1}. Après une modification, exécutez sudo systemctl restart {2}.",
  ],
  mailOff: [
    "E-Mail-Versand ist nicht eingerichtet: Konten laufen ohne E-Mail, Passwörter setzt die Administration zurück. Zum Nachholen {2} stoppen und sudo netgrid setup erneut aufrufen.",
    "Email delivery is not set up: accounts work without email and administrators reset passwords. To add it later, stop {2} and run sudo netgrid setup again.",
    "L’envoi d’e-mails n’est pas configuré : les comptes fonctionnent sans e-mail et l’administration réinitialise les mots de passe. Pour l’ajouter, arrêtez {2} et relancez sudo netgrid setup.",
  ],
  certMissing: [
    "Gültiges Zertifikat samt Schlüssel für {1} fehlt unter {2}. DNS A/AAAA auf diesen Server zeigen lassen, TCP 80/443 freigeben, nginx mit auth_request und das Zertifikat bereitstellen. Danach erneut sudo netgrid setup.",
    "A valid certificate and key for {1} are missing under {2}. Point DNS A/AAAA records to this server, allow TCP 80/443, and provide nginx with auth_request and the certificate. Run sudo netgrid setup again.",
    "Il manque un certificat valide et sa clé pour {1} dans {2}. Pointez les enregistrements DNS A/AAAA vers ce serveur, ouvrez TCP 80/443 et préparez nginx avec auth_request et le certificat. Relancez sudo netgrid setup.",
  ],
  emptyAccounts: [
    "Die bereits eingerichtete Kontendatenbank ist leer oder fehlt. Datensicherung prüfen; keine automatische Neuerstellung.",
    "The configured accounts database is empty or missing. Check the backup; it will not be recreated automatically.",
    "La base des comptes configurée est vide ou absente. Vérifiez la sauvegarde ; la base ne sera pas recréée automatiquement.",
  ],
  missingSalt: [
    "Vorhandene Datenbank ohne gespeicherten Salt. Bestehende Installation zuerst sichern und zuordnen.",
    "An existing database has no stored salt. Back up the existing installation and identify its settings first.",
    "Une base existe sans sel enregistré. Sauvegardez d’abord l’installation existante et identifiez sa configuration.",
  ],
  askAdmin: [
    "Administrator-Anmeldename: ",
    "Administrator username: ",
    "Nom d’utilisateur administrateur : ",
  ],
  askDisplay: ["Anzeigename: ", "Display name: ", "Nom affiché : "],
  askPassword: ["Passwort: ", "Password: ", "Mot de passe : "],
  askRepeat: [
    "Passwort wiederholen: ",
    "Repeat password: ",
    "Répéter le mot de passe : ",
  ],
  unknownAccounts: [
    "Vorhandener Kontenbestand ohne eindeutig zugehörige Einrichtung oder ohne aktives Passwort-Admin-Konto. Keine Änderungen vorgenommen.",
    "Existing accounts have no matching setup or no active password-enabled administrator. No changes were made.",
    "Les comptes existants ne sont pas associés à une configuration reconnue ou aucun administrateur actif n’a de mot de passe. Aucune modification n’a été effectuée.",
  ],
  success: [
    "Anmelden unter {1}/\nWartung: Profil → Administration → Backend öffnen.\nPrüfe die öffentliche Adresse zusätzlich von außerhalb des Servers. DNS und Firewall werden vom Paket nicht verändert.",
    "Sign in at {1}/\nMaintenance: Profile → Administration → Open backend.\nAlso check the public address from outside the server. The package does not change DNS or the firewall.",
    "Connectez-vous sur {1}/\nMaintenance : Profil → Administration → Ouvrir la console.\nVérifiez aussi l’adresse publique depuis l’extérieur du serveur. Le paquet ne modifie ni le DNS ni le pare-feu.",
  ],
  failed: [
    "Einrichtung nicht abgeschlossen. Konfiguration und Konten bleiben erhalten. Verzeichnisrechte und Paketstatus prüfen, danach sudo netgrid setup erneut aufrufen.",
    "Setup is incomplete. Settings and accounts are preserved. Check directory permissions and package status, then run sudo netgrid setup again.",
    "La configuration n’est pas terminée. Les réglages et les comptes sont conservés. Vérifiez les droits des répertoires et l’état du paquet, puis relancez sudo netgrid setup.",
  ],
  language: [
    "Sprache / Language / Langue: 1 Deutsch · 2 English · 3 Français [{1}]: ",
    "Sprache / Language / Langue: 1 Deutsch · 2 English · 3 Français [{1}]: ",
    "Sprache / Language / Langue: 1 Deutsch · 2 English · 3 Français [{1}]: ",
  ],
  languageError: [
    "Bitte 1, 2 oder 3 wählen.",
    "Choose 1, 2 or 3.",
    "Choisissez 1, 2 ou 3.",
  ],
};

export function setupText(locale, key, ...values) {
  return setupMessages[key][locales.indexOf(locale)].replace(
    /\{([1-9][0-9]*)\}/g,
    (_, position) => String(values[Number(position) - 1]),
  );
}

export async function askSetupLocale(ask, fallback, notify) {
  for (;;) {
    const chosen = chooseLocale(
      await ask(setupText(fallback, "language", fallback)),
      fallback,
    );
    if (chosen) return chosen;
    notify(setupText(fallback, "languageError"));
  }
}
