[English](README.md) | [Deutsch](README.de.md) | [Français](README.fr.md)

# NETGRID

**[Jouer en ligne](https://netgrid-game.de/) · V1.0 Bêta publique** · [Téléchargements Windows et Linux](https://github.com/LevelX2/NETGRID/releases) · [Guide de jeu en anglais](https://github.com/LevelX2/NETGRID/wiki)

La Corp vient d’avancer une carte face cachée. Une seule glace protège le fort. Un agenda à voler ou un piège ? Il ne vous reste qu’une action.

Retrouvez le jeu de cartes classique **Netrunner** dans votre navigateur. Incarnez le Runner ou la Corp face à un ami ou à l’IA intégrée. NETGRID applique les règles et vous indique les actions possibles à chaque étape.

**Envie d’essayer la bêta ?** Cliquez sur **S’inscrire** et choisissez un nom d’utilisateur, un nom affiché et un mot de passe. Aucune installation ni aucun code d’invitation ne sont nécessaires. La connexion est automatique. Vous pourrez ensuite confirmer une adresse e-mail dans **Sécurité** pour réinitialiser vous-même votre mot de passe.

Vous pouvez vous inscrire même si toutes les places sont prises. La salle d’attente indique votre position sur la liste. Dès qu’une place vous est proposée, cliquez sur **Accepter la place** avant la fin du compte à rebours.

![Au tour 12, le Runner utilise Ver contre Mur renforcé lors d’un piratage de R&D. L’aperçu de la carte et le journal de partie figurent à droite.](docs/screenshots/fr-runner.jpg)

## Votre première partie

1. Choisissez **Humain contre IA** et incarnez le **Runner**. La Corp commence. Observez les forts qu’elle protège avec des glaces.
2. Sélectionnez le **Set original** et le format **Unlimited**, puis gardez les decks proposés.
3. Repérez un fort sans défense. Si vous réussissez un piratage du QG, vous pourrez voir une carte prise au hasard dans la main de la Corp. En R&D, vous découvrirez la première carte de son deck.

Dans une partie standard, le premier camp à atteindre sept points d’agenda gagne. À la partie suivante, changez de camp et essayez d’attirer le Runner dans un piège.

[Suivre un piratage pas à pas](https://github.com/LevelX2/NETGRID/wiki/Your-first-game) · [Observer deux IA ou revoir une partie](https://github.com/LevelX2/NETGRID/wiki/AI-and-replays)

![Préparation d’une partie contre l’IA avec le choix du camp, les six ensembles de cartes et un deck par camp](docs/screenshots/fr-setup.jpg)

## Jouer en solo ou entre amis

- **Inviter un ami.** Choisissez **Humain contre humain**, créez une partie et utilisez **Copier le lien** pour le partager. Dans une série, vous pouvez changer de camp après chaque partie.
- **Jouer hors ligne sous Windows 11 x64.** Téléchargez le programme d’installation depuis [GitHub Releases](https://github.com/LevelX2/NETGRID/releases). Jouez contre l’IA sur votre PC ou activez l’accès au réseau local pour que vos amis puissent vous rejoindre depuis leur navigateur.
- **Héberger votre propre serveur.** Suivez le [guide d’installation du serveur](https://github.com/LevelX2/NETGRID/wiki/Installation) pour Debian ou Ubuntu. Vous pouvez [gérer les accès](https://github.com/LevelX2/NETGRID/wiki/Server-administration) et ouvrir les inscriptions ou les réserver aux personnes invitées.

Chaque installation conserve ses propres comptes, decks et historiques de parties. Les formats de sauvegarde et de replay peuvent évoluer pendant la bêta.

## Cartes et decks

Découvrez **976 cartes réparties en six ensembles**. Commencez par le Set original, ajoutez Proteus et Classic ou essayez Fenêtre de maintenance, Chrysalid Matrix et Repeat Intrusion Patterns. Copiez un deck standard, remplacez quelques cartes et testez votre idée face à l’IA.

Sur téléphone, tablette ou ordinateur, vous pouvez jouer ou suivre une partie en direct. Choisissez le français, l’anglais ou l’allemand séparément pour l’interface et les cartes. Vous pouvez utiliser les illustrations de NETGRID ou [vos propres cartes numérisées](https://github.com/LevelX2/NETGRID/wiki/Personal-card-images).

[Explorer les ensembles et les formats](https://github.com/LevelX2/NETGRID/wiki/Card-sets-and-formats) · [Créer un deck](https://github.com/LevelX2/NETGRID/wiki/Deck-building)

<details>
<summary>Voir le plateau de la Corp, une partie entre deux IA, le catalogue et l’éditeur de decks</summary>

![La Corp au tour 9 avec quatre serveurs protégés par des glaces, quatre cartes en main et un aperçu de Maçons de données](docs/screenshots/fr-corp.jpg)

![Partie entre deux IA en pause avec cinq serveurs, la plateforme du Runner et un aperçu du brise-glace Boule de neige](docs/screenshots/fr-ai.jpg)

![Le catalogue présente Champion de l’arène, ses trois routines, sa force et son coût de rez](docs/screenshots/fr-cards.jpg)

![Les 52 cartes de Bastion d’ivoire réparties en dix piles, avec la vérification des formats en haut et la bibliothèque de cartes à droite](docs/screenshots/fr-decks.jpg)

</details>

## Comment s’est passée votre partie ?

Si l’icône en forme d’insecte apparaît dans la barre du haut, cliquez sur **Signaler un bug ou donner un avis**. Indiquez ce qui s’est passé et ce que vous attendiez, ou proposez une idée. Après confirmation, votre message sera **publié sur GitHub**. Évitez toute information personnelle.

[Questions fréquentes et dépannage](https://github.com/LevelX2/NETGRID/wiki/FAQ-and-troubleshooting)

<details>
<summary>Pour les développeurs · Technologies et démarrage à partir des sources</summary>

## Technologies

NETGRID utilise TypeScript, React, Next.js, Node.js et SQLite. Consultez la [présentation technique](https://github.com/LevelX2/NETGRID/wiki/Technical-overview) et la [documentation de l’architecture](docs/architecture/README.md).

## Démarrage local

Une fois Node.js 24, Corepack et PowerShell installés, exécutez ces commandes à la racine du dépôt.

~~~powershell
corepack pnpm install
powershell -ExecutionPolicy Bypass -File .\scripts\start-netgrid.ps1
~~~

[Maintenance](docs/runbooks/maintenance-control-plane.md) · [Gestion des comptes](docs/runbooks/account-alpha-operations.md) · [Inscription à la bêta et places de jeu](docs/runbooks/closed-beta-player-access.md#konten-plätze-und-partien)

</details>

## Licence et mentions légales

Le code source de NETGRID est disponible sous [licence MIT](LICENSE).

NETGRID est un projet privé non officiel. Les noms et textes de cartes, noms de jeux, illustrations, logos et marques associées restent la propriété de leurs ayants droit respectifs. Ce dépôt ne distribue aucune illustration officielle de carte.
