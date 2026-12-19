import { readFileSync } from "node:fs";
import { createTransport } from "nodemailer";
import { isInvitationAddress, type InvitationEmail } from "@netgrid/shared";
import type { DeploymentConfig } from "./internet-hardening";

const copy = {
  de: {
    subject: "Deine Einladung zu NETGRID",
    title: "Willkommen bei NETGRID",
    intro: "Du bist zum Spielen auf dem NETGRID-Server eingeladen.",
    choose: "Wähle deinen Spielernamen und lege ein Passwort fest.",
    named: "Lege ein Passwort für dein vorbereitetes Spielerkonto fest.",
    button: "Konto aktivieren",
    code: "Alternativ kannst du diesen Einladungscode eingeben",
    once: "Link und Code gelten für dieselbe Einladung. Sie kann nur einmal eingelöst werden. Bitte gib sie nicht weiter.",
    until: "Gültig bis",
  },
  en: {
    subject: "Your NETGRID invitation",
    title: "Welcome to NETGRID",
    intro: "You’re invited to play on the NETGRID server.",
    choose: "Choose your player name and set a password.",
    named: "Set a password for the player account created for you.",
    button: "Activate account",
    code: "Alternatively, enter this invitation code",
    once: "The link and code belong to the same invitation. It can only be used once. Please keep it private.",
    until: "Valid until",
  },
  fr: {
    subject: "Votre invitation à NETGRID",
    title: "Bienvenue sur NETGRID",
    intro: "Vous êtes invité à jouer sur le serveur NETGRID.",
    choose: "Choisissez votre nom de joueur et définissez un mot de passe.",
    named: "Définissez un mot de passe pour le compte créé pour vous.",
    button: "Activer mon compte",
    code: "Vous pouvez aussi saisir ce code d’invitation",
    once: "Le lien et le code correspondent à la même invitation, utilisable une seule fois. Ne les partagez pas.",
    until: "Valable jusqu’au",
  },
};

export function isMailRequest(body: unknown): body is InvitationEmail {
  if (!body || typeof body !== "object") return false;
  const data = body as Partial<InvitationEmail>;
  return (
    isInvitationAddress(data.email) &&
    typeof data.inviteToken === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(data.inviteToken) &&
    (data.locale === "de" || data.locale === "en" || data.locale === "fr")
  );
}

type AccountMessage = { email: string } & (
  | { kind: "verify" | "recover" | "bind"; token: string }
  | { kind: "changed" }
);
export type AccountMailer = (message: AccountMessage) => Promise<void>;

function accountMessage(message: AccountMessage, origin: string) {
  switch (message.kind) {
    case "verify":
      return {
        subject: "NETGRID · E-Mail-Adresse bestätigen",
        text:
          "Bestätige deine E-Mail-Adresse, indem du über diesen Link deinen Spielernamen und dein Passwort festlegst. Der Link gilt einmalig für 30 Minuten.\n\n" +
          origin +
          "/account-access#verify=" +
          message.token +
          "\n\nWenn du dich nicht registrieren möchtest, ignoriere diese Nachricht.",
      };
    case "bind":
      return {
        subject: "NETGRID · Bestätigungscode",
        text:
          "Gib diesen Code im Bereich Sicherheit deines Spielerkontos ein. Er gilt für 15 Minuten.\n\n" +
          message.token +
          "\n\nGib den Code nicht weiter. Falls du ihn nicht angefordert hast, ignoriere diese Nachricht.",
      };
    case "recover":
      return {
        subject: "NETGRID · Passwort zurücksetzen",
        text:
          "Mit diesem einmaligen Link kannst du innerhalb einer Stunde ein neues Passwort festlegen.\n\n" +
          origin +
          "/account-access#recover=" +
          message.token +
          "\n\nFalls du das nicht angefordert hast, ignoriere diese Nachricht. Dein Passwort bleibt unverändert.",
      };
    case "changed":
      return {
        subject: "NETGRID · Passwort geändert",
        text: "Dein NETGRID-Passwort wurde geändert. Alle bisherigen Sitzungen wurden beendet. Falls du das nicht selbst warst, setze dein Passwort sofort zurück und informiere die Serververwaltung.",
      };
  }
}

export type AccountMailConfig = {
  mode: "optional" | "required";
  send: AccountMailer;
};
export function configuredAccountMailer(
  profile: DeploymentConfig["profile"],
  mailer: AccountMailer | undefined,
  mode = process.env.NETGRID_ACCOUNT_EMAIL,
): AccountMailConfig | undefined {
  if (mode === undefined || mode === "off") return undefined;
  if (
    (mode !== "required" && mode !== "optional") ||
    profile !== "private_internet" ||
    !mailer
  )
    throw Error("invalid_account_email_config");
  return { mode, send: mailer };
}

type MailInput = InvitationEmail & { expiresAt: string | null };
export type InvitationMailer = (message: MailInput) => Promise<void>;

function render(
  { inviteToken, locale, expiresAt }: MailInput,
  origin: string,
  chooseName: boolean,
) {
  const t = copy[locale];
  const link =
    origin +
    (chooseName ? "/#invite=" : "/?invite=") +
    encodeURIComponent(inviteToken);
  const instruction = chooseName ? t.choose : t.named;
  const expiry = expiresAt
    ? t.until +
      " " +
      new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      }).format(new Date(expiresAt)) +
      " UTC"
    : "";
  const text = [
    t.title,
    t.intro + " " + instruction,
    t.button + "\n" + link,
    t.code + "\n" + inviteToken,
    expiry,
    t.once,
  ]
    .filter(Boolean)
    .join("\n\n");
  const html = `<!doctype html><html lang="${locale}"><body style="margin:0;background:#09121c;font:16px/1.55 Arial,sans-serif;color:#e5eff7">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#152332;border:1px solid #304658;border-top:4px solid #52dfcc;border-radius:12px">
  <tr><td style="padding:28px 24px;color:#e5eff7">
  <div style="background:#09121c;background-image:linear-gradient(115deg,#09121c,#143549);border-radius:8px;padding:18px;text-align:center">
  <img src="cid:netgrid-wordmark" alt="NETGRID" width="224" style="width:100%;max-width:224px;height:auto;font:bold 20px Arial;letter-spacing:5px;color:#55e2d3">
  </div>
  <h1 style="font-size:25px;line-height:1.2;color:#ffffff">${t.title}</h1>
  <p>${t.intro} ${instruction}</p>
  <p style="margin:28px 0"><a href="${link}" style="display:inline-block;background:#52dfcc;color:#081522;text-decoration:none;padding:13px 22px;border-radius:7px;font-weight:bold">${t.button}</a></p>
  <p style="font-size:14px">${t.code}</p>
  <div style="padding:12px;background:#0b1521;color:#c5faf5;font:15px monospace;word-break:break-all">${inviteToken}</div>
  ${expiry ? `<p>${expiry}</p>` : ""}
  <p style="color:#b4c6d6;font-size:13px;margin:20px 0 0">${t.once}</p>
  </td></tr></table></td></tr></table></body></html>`;
  return { subject: t.subject, html, text };
}

export function configuredInvitationMailer(
  config: DeploymentConfig,
  env: NodeJS.ProcessEnv = process.env,
): ((message: MailInput | AccountMessage) => Promise<void>) | undefined {
  const {
    NETGRID_SMTP_HOST: host,
    NETGRID_SMTP_PORT: rawPort,
    NETGRID_SMTP_FROM: from,
    NETGRID_SMTP_BOUNCE: bounce,
    NETGRID_SMTP_USER: user,
    NETGRID_SMTP_PASSWORD: pass,
  } = env;
  if (
    [host, rawPort, from, bounce, user, pass].every(
      (value) => value === undefined,
    )
  )
    return undefined;
  const port = Number(rawPort);
  const url = new URL(config.webBaseUrl);
  if (
    !host ||
    !/^[a-z0-9.:-]+$/i.test(host) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !isInvitationAddress(from) ||
    (bounce !== undefined && !isInvitationAddress(bounce)) ||
    ((user !== undefined || pass !== undefined) && (!user || !pass)) ||
    !["http:", "https:"].includes(url.protocol) ||
    url.origin !== config.webBaseUrl ||
    (config.profile === "private_internet" && url.protocol !== "https:")
  )
    throw new Error("invalid_invitation_mail_config");
  const local = host === "127.0.0.1" || host === "::1";
  // Source modules run in apps/server/src. Both release bundles live at the app root.
  const root = new URL(
    import.meta.url.endsWith(".ts") ? "../../../" : "./",
    import.meta.url,
  );
  const wordmark = readFileSync(
    new URL("apps/web/public/brand/netgrid-wordmark-cyber-v1.png", root),
  );
  const transport = createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: !local && port !== 465,
    ignoreTLS: local && port !== 465,
    ...(user && pass ? { auth: { user, pass } } : {}),
    connectionTimeout: 7000,
    greetingTimeout: 7000,
    socketTimeout: 15000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return async (message) => {
    const info = await transport.sendMail({
      from: { name: "NETGRID", address: from },
      to: { name: "", address: message.email },
      envelope: { from: bounce ?? from, to: [message.email] },
      attachments:
        "kind" in message
          ? []
          : [
              {
                cid: "netgrid-wordmark",
                filename: "NETGRID.png",
                content: wordmark,
                contentType: "image/png",
                contentDisposition: "inline",
              },
            ],
      ...("kind" in message
        ? accountMessage(message, url.origin)
        : render(message, url.origin, config.profile === "private_internet")),
    });
    if (info.accepted.length !== 1 || info.rejected.length)
      throw Error("invitation_mail_unconfirmed");
  };
}
