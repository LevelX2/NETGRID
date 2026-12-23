# Personal card images

Prefer the artwork on the cards you own? You can play with your own scans of the original printings. NETGRID includes its own illustrations. Only import images you have permission to use.

## Prepare a pack

The browser accepts one complete **IMG07** pack per supported set. You can use packs for the Original Set, Proteus, Classic and Chrysalid Matrix. Other sets keep their NETGRID illustrations.

If you already have a prepared pack, keep the folder or ZIP file as a private backup. A folder of loose scans needs to be packaged first. The [local preparation guide in German](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/card-images/personal-card-image-import.md#paket-vorbereiten) explains how to map the files to card printings and build the pack.

## Import and check the result

1. Open NETGRID at the address where you play. Sign in if you use an account.
2. Go to **Options → Cards → Image packs in this browser**.
3. Select **Choose ZIP** or **Choose folder**. The pack must contain `netgrid-card-image-pack.json`, `mapping.csv` and the `images/` folder at its top level.
4. Check the set and card count, select **Import** and wait for **Pack saved**. Keep the page open during the import.
5. Set **Preferred image source** to **Personal imports and originals**. Open a familiar card from that set in the catalogue to check the result.

![Options on the Cards tab with Personal imports and originals selected and the Choose ZIP and Choose folder buttons visible](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-image-packs.jpg)

To switch back, choose **NETGRID** as the preferred source. You can leave the pack installed. An imported scan keeps its printed language even when you change the interface or card language. The game still uses the same rules.

## Where the images stay

The browser stores the images for this site, browser profile and account or guest. Other players see their own artwork. If you switch from your home network to a private server, import the pack again at the new address.

Keep the pack even if the browser grants persistent storage. Clearing site data can remove imported images. When replacing a pack, the browser checks the new one before replacing the old one.

[Image troubleshooting](FAQ-and-troubleshooting.md#where-did-my-scans-go) · [Contents](Home.md)
