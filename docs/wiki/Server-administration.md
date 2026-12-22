# Server administration

## Choose who can register

On an internet server, open **Administration → Server controls**. Direct registration is off by default. Choose how new players can create accounts, then click **Save settings**.

| Who can register? | Allow registration | Allow registration without an invitation |
| --- | --- | --- |
| Anyone with the server address | On | On |
| Only players with an invitation | On | Off |
| No new players | Off | Off |

If email verification is mandatory, players still need an invitation. For direct registration, keep email verification optional or disabled and make sure request limits are active. Check the sign-in page in a signed-out browser window. Players should see **Register** and be able to choose a username, display name and password.

With optional email verification, players can add an address under **Security** for password recovery. Closing registration leaves existing accounts and password recovery available.

### Limit simultaneous players

Use **Player seats** to set how many people can play at once. When the server is full, new players can still register if registration is open. They [wait for a slot](FAQ-and-troubleshooting.md#what-if-the-beta-server-is-full) before playing. **Allow player admission** and **Allow new matches** control entry and game starts separately.

## Invite players

In **Administration**, open **Invite a player** and choose **Create invitation**. Share the link or code privately with one person. They choose their sign-in name, display name and password. A successful registration uses up that invitation. Web servers with email configured can also send invitations by email.

To play with someone who already has an account, create a **Human vs human** game and send its private match link. This takes the other player to your lobby. Each new player on an invitation-only server needs their own account invitation first.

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
