# Server administration

## Choose who can register

On an internet server, open **Administration → Server controls**. Direct registration is off by default. Choose how new players can create accounts, then click **Save settings**.

| Who can register? | Allow registration | Allow registration without an invitation |
| --- | --- | --- |
| Anyone with the server address | On | On |
| Only players with an invitation | On | Off |
| No new players | Off | Off |

Direct registration needs active request limits. Check the sign-in page in a signed-out browser window. Players should see **Register**.

Closing registration leaves existing accounts and password recovery available.

### Require an email address

Turn off **Allow registration without an email address** to make a verified address mandatory. **Register** then asks for the address only. Players choose their username, display name and password through the link they receive, which stays valid for 30 minutes. Each address works for one account and lets the player reset a forgotten password. This makes bulk registrations harder but does not rule them out.

The switch needs [email delivery](#set-up-email-delivery). While it is on, players can still add an address later under **Security**.

### Publish a legal notice and privacy policy

Anyone who runs a public server may have to name themselves and explain which data the server stores. Enter the texts in **Server controls** under **Legal notice and privacy**. They appear on the sign-in page, in the waiting room and in the options. The privacy policy has separate fields for German, English and French. Players see their own language, or another available one. Without a text there is no link. Start a line with `## ` for a heading.

The repository has [templates in all three languages](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/datenschutz-vorlage.md). Adapt them to your server and local law. They are not legal advice.

### Set up email delivery

On Debian or Ubuntu, `sudo netgrid setup` asks for a mail server, port, sender address and, if needed, a username and password. Leave the first question blank to run without email. Administrators then reset forgotten passwords. The settings are stored in `/etc/netgrid-server/mail.env`. To add them later, stop `netgrid-package-server.service` and run the setup again. After editing the file, restart that service.

For a manual Linux deployment, set these variables for the game server and restart it.

| Variable | Value |
| --- | --- |
| `NETGRID_SMTP_HOST`, `NETGRID_SMTP_PORT` | Your mail server. Port 465 uses TLS directly. Other ports require STARTTLS, except on the server itself (`127.0.0.1`). |
| `NETGRID_SMTP_FROM` | Your own sender address, for example `play@example.org` |
| `NETGRID_SMTP_BOUNCE` | Optional address for delivery failures |
| `NETGRID_SMTP_USER`, `NETGRID_SMTP_PASSWORD` | Sign-in for the mail server, if it requires one |
| `NETGRID_ACCOUNT_EMAIL` | `optional` lets you decide in **Server controls**. `required` always demands an address. `off` limits email to invitations. |

The sender’s domain should permit your mail server through SPF or DKIM. Otherwise messages are likely to end up in spam.

### Limit simultaneous players

Use **Player seats** to set how many people can play at once. When the server is full, new players can still register if registration is open. They [wait for a slot](FAQ-and-troubleshooting.md#what-if-the-beta-server-is-full) before playing. **Allow player admission** and **Allow new matches** control entry and game starts separately.

<a id="limit-ai-games"></a>

### Limit computer games

In **Server controls**, turn off **Allow Computer vs Computer** if you want to keep computer opponents available for human players without running simulations. Games already in progress can finish.

**Simultaneous computer matches** sets a shared limit for **Human vs Computer** and **Computer vs Computer**. Leave it blank for no limit or enter **0** to block new starts. This limit still lets players reconnect and finish a series they have already started. Games between two people do not count towards it.

### Set interruption and storage limits

Open **Match interruptions** in the administration area. Enter technical timeouts in seconds and the retention period for deliberately saved games in whole days. Changes apply to new deadlines. Existing saves keep their promised return date.

By default, disconnected games disappear from the public list after 30 seconds. A two-player game normally allows 48 hours to reconnect. Against the computer, the default is five minutes during setup and 24 hours after the first regular action. An agreed pause defaults to 100 days.

Player slots govern access to the server. Save slots govern how many games an account can keep. Constructed and Sealed share five save slots per account by default, including at most one saved solo game. In a two-player game, each account uses one slot. If either account is full and the game has no reservation, a disconnect leaves only a short window to reconnect or free a slot. The default is five minutes.

See [returning to a game](FAQ-and-troubleshooting.md#what-should-i-do-after-a-disconnect) and the [technical guide in German](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/live-match/spielerverwaltung.md).

## Invite players

In **Administration**, open **Invite a player** and choose **Create invitation**. Share the link or code privately with one person. They choose their sign-in name, display name and password. A successful registration uses up that invitation. Web servers with email configured can also send invitations by email.

To play with someone who already has an account, [create a private lobby](Your-first-game.md#invite-a-friend) and share its link. Each new player on an invitation-only server needs their own account invitation first.

## Choose the update procedure

| Installation | How to update |
| --- | --- |
| Windows PC or LAN host | Use the launcher on the host. It checks GitHub Releases after startup and offers stable releases by default. Players using a browser on the LAN have nothing to install. |
| Manual Linux deployment with the update service | The operator stages a checked release on the host. The administrator can then schedule it under **Administration → Server update**. |
| Debian or Ubuntu installed from a `.deb` | Use the package manager during planned downtime. This installation has its own services and does not use the manual deployment’s scheduler. |

## Schedule a staged Linux release

1. Check **Installed** and **Staged**. If the page says **No new version staged**, the operator must first prepare a release on the server.
2. Choose a lead time or **Date and time (local)**. Select **Check and schedule**. Confirm that the expected time appears after the checks finish.
3. Players see a countdown. You can reschedule or cancel before the change starts. Give players enough notice to finish important turns.
4. During the switch the service pauses play, backs up the data and checks saved games. Wait for the result. If the update is blocked, review the affected games and let them finish before retrying. Explicitly cancelling a flagged game ends it without a winner.
5. After the server is ready, check sign-in and confirm that active games resume. If the service reports a failed update or requests a manual check, consult the operator log before trying again.

Release selection and automatic downloads from the administration screen are on the [roadmap](Roadmap.md#choose-a-release-and-schedule-the-update).

## Update a Debian package installation

Back up the data, finish ongoing games and stop both NETGRID package services. The package rejects an upgrade while those services are running. After the package change, run `sudo netgrid setup` to check the configuration and restart. Verify the HTTPS sign-in page and a game connection.

## Backups and recovery

Keep a separate backup of the installation and its databases. A player-data export covers only part of the server. Test a restore on an isolated installation before relying on it. Personal image packs live in each player’s browser, so players should retain their own pack files.

Detailed operator instructions in German cover [Windows updates](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/windows-updates.md), [scheduled Linux updates](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/linux-release-output.md#geplante-updates-mit-laufenden-partien), [Debian package changes](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/linux-release-output.md#daten-und-paketwechsel) and [backup and recovery](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/account-alpha-operations.md#backup-und-wiederherstellung).

[Installation and hosting](Installation.md) · [Troubleshooting](FAQ-and-troubleshooting.md) · [Contents](Home.md)
