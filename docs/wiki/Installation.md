# Installation and hosting

**Just want to play?** Open [netgrid-game.de](https://netgrid-game.de/) in your browser and [register](FAQ-and-troubleshooting.md#how-do-i-join-the-public-beta). No installation or invitation code is needed. You can go straight to [your first game](Your-first-game.md) when a player slot is available.

Install NETGRID if you want to play offline, host friends on your home network or run your own server. Only the host needs to install it.

## One Windows PC

Download the Windows installer from [GitHub Releases](https://github.com/LevelX2/NETGRID/releases) for a Windows 11 x64 PC. Choose local access to play on that machine. The package includes the runtime and the built-in playing bots. Start NETGRID from the launcher and open the game in your browser.

This is the simplest setup for playing against the computer. You can try both sides without running an internet server.

## A home network

Use the same Windows installer and enable LAN access on the host. Start NETGRID and share the host’s LAN address with players on that network. Keep the host running throughout the game. Other players can use their own browsers without installing NETGRID.

If a second device cannot connect, check that it is on the same private network and that the host is running in LAN mode. An address beginning with `localhost` points each player back to their own device.

## A private web server

Choose the Linux server package if your group plays from different locations. Share the server’s HTTPS address with your players. You can [open registration or require invitations](Server-administration.md#choose-who-can-register). As the host, you also manage backups and updates.

For a new server, the [Debian package](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/linux-release-output.md#debian-paket-für-eine-neuinstallation) provides guided setup on supported Debian and Ubuntu hosts. The operator supplies a domain, nginx and a valid TLS certificate. Existing manual deployments keep their own setup and [update procedure](Server-administration.md#choose-the-update-procedure). The package does not take over a manual installation.

Accounts, saved decks and match history belong to the installation that created them. Signing in to a different server does not transfer them. Personal image packs stay in the browser and must be imported separately for each site.

## Downloads and setup references

Use the [release notes](https://github.com/LevelX2/NETGRID/releases) for the available packages and requirements of a particular release. The detailed operator guides are in German.

- [Windows setup](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/windows-release-output.md#geführtes-setup) and [launcher updates](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/windows-updates.md)
- [Linux deployment and updates](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/linux-release-output.md) and [account administration](https://github.com/LevelX2/NETGRID/blob/main/docs/runbooks/account-alpha-operations.md)
- [Run from source](https://github.com/LevelX2/NETGRID/blob/main/README.md#local-start) for development

[Your first game](Your-first-game.md) · [Server administration](Server-administration.md) · [Contents](Home.md)
