# Kartenbildpakete veröffentlichen und unabhängig prüfen

Lokale Vorbereitung und synthetische Abrufprüfung sind getrennt von
Kontoänderungen, Upload und Veröffentlichung. Jede externe Änderung
erfordert die ausdrückliche Freigabe für ihren Umfang. Dieser Ablauf
erteilt keine Freigabe. Die [Auslieferung](card-asset-delivery.md)
bindet einen geprüften Stand an eine Softwareversion.

## Veröffentlichter Bestand

### Picasso Runde 11 · v13 vom 01.01.2027

[Spielbilder v13](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v13)
und [Produktionsbilder v13](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v13)
ersetzen 30 Illustrationen und 90 Kartendrucke in DE, EN und FR. Fünf
lokalisierte Titel wurden angepasst. Alle übrigen Bindungen bleiben
unverändert. Die Indizes enthalten 2.930 Spielbilder und 979
Produktionsquellen. Alle 25 früheren Archive bleiben eingebunden.

| Datei | Byte | SHA-256 |
| --- | ---: | --- |
| `assets-game-v13.index.json` | 2.407.736 | `55ba908eeb358319117f32727924c6b19efafd434fddc7c6c940e0176a61d12f` |
| `assets-game-v13-part-0001.zip` | 52.814.210 | `7ae78002087f49e3b57e2aec8f52984c39742d2725e2a6d0a75a5f60900dd90e` |
| `assets-production-v13.index.json` | 1.115.059 | `ca2713cee2755d7f04906054687a2c6b0c166d7698a17aa239ad787f21d67714` |
| `assets-production-v13-part-0001.zip` | 88.158.384 | `3dca1592c5913eb3d4dd329ebadf25a9fc69af58c31a5f7e9c65665be0b4691a` |

Die Bildbasis ist `96ea421ff93db21d30c06b6d7cc65293bf04d302`.
Der freigegebene Plan hat SHA-256 `ef65160dbe4856d51454f1e7210da46a5e59514529cbd771a4e838c6a12d0c06`.
GitHub veröffentlichte die unveränderlichen Releases 506535554 um
14:07:24 UTC und 506536278 um 14:08:46 UTC. Beide Tags zeigen auf
`5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. Alle vier serverseitigen
Prüfsummen und beide GitHub-Attestierungen stimmen mit dem Plan überein.
Der inkrementelle Bezug übertrug 144.495.389 Byte einschließlich der
beiden Indizes. Die sechs Dateien der privaten Sicherung wurden lokal
im OneDrive-Ordner geprüft. Eine Bestätigung des Cloud-Uploads liegt
nicht vor. Eine vollständige Rücksicherung oder ein vollständiger Erstbezug
fand in dieser Runde nicht statt.

### Picasso Runde 10 · v12 vom 01.01.2027

[Spielbilder v12](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v12)
und [Produktionsbilder v12](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v12)
ersetzen 30 Illustrationen und 90 Kartendrucke in DE, EN und FR. Alle übrigen
Bindungen einschließlich der Textkorrekturen für Pavit Bharat und MW-R22
bleiben unverändert. Die Indizes enthalten 2.930 Spielbilder und 979
Produktionsquellen und verweisen weiterhin auf alle 23 früheren Archive.

| Datei | Byte | SHA-256 |
| --- | ---: | --- |
| `assets-game-v12.index.json` | 2.400.515 | `eac5d1439ed52f20ead44e1f445ec875372ae0f9c814f483c989323a761adc16` |
| `assets-game-v12-part-0001.zip` | 50.841.726 | `c403d214195a9291380ac7a151cc67e02e20e526761b22658ba25b0d2a3fd94e` |
| `assets-production-v12.index.json` | 1.112.350 | `447e740c9373f90588b7eb6829bb6b2b41a35e47384426465f9f0e251826cf9a` |
| `assets-production-v12-part-0001.zip` | 83.807.477 | `b3169ea5d5229fe5e9d35867d4d106e24adef373f287ff0192445acaa977a10c` |

Die Bildbasis ist `66f172e02c0adfc5e73b96540ff15948b1868416`.
Der freigegebene Plan hat SHA-256 `6595c4fbfd54c614d28d01dc8012157d4cd75a93b5570cb50bce21a7aaba9ffd`.
GitHub veröffentlichte die unveränderlichen Releases 506375356 um
10:52:43 UTC und 506375955 um 10:52:50 UTC. Beide Tags zeigen auf
`5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. Alle vier serverseitigen
Prüfsummen und beide GitHub-Attestierungen stimmen mit dem Plan überein.
Der inkrementelle Bezug prüfte beide Bestände und übertrug 138.162.068 Byte
einschließlich der beiden Indizes. Die private Sicherung ist synchronisiert.
Eine vollständige Rücksicherung
oder ein vollständiger Erstbezug fand in dieser Runde nicht statt.

### MW-R22: deutscher Selbsttrash-Preis vom 30.12.2026

[Spielbildkorrektur MW-R22](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-better-tests-f42-20261230) setzt ausschließlich die freigegebene deutsche Kostenformulierung von „Du warst nie hier“ mit genau einem Selbsttrash-Symbol. Die übrigen 2.929 Spielbildbindungen aus v11, alle elf bisherigen Spielarchive und Produktionsstand v10 bleiben erhalten.

| Datei | Byte | SHA-256 |
| --- | ---: | --- |
| assets-game-better-tests-f42-20261230.index.json | 2.393.316 | 957355ac6dff995a94f01b8a4270bbdc39ee063f2d24696915e8c754639de6d3 |
| assets-game-better-tests-f42-20261230-part-0001.zip | 513.574 | fb9dcd81d72d91a1bdba6734fe59ac660a8b5a3b54bbc6c8a9b689893b4800c0 |

Bildbasis ist ffd5bdc0dd8803643cf6d734e76cc9556dec8e32. Release 504301231 wurde am 2026-12-30T17:42:32Z unveränderlich am Asset-Commit 5f71e274a58f2b06aa16bd21da0c0001bfad4ff1 veröffentlicht. Beide serverseitigen Digests und die GitHub-Attestierung stimmen mit den lokalen Dateien überein. Das neue Bild ist bytegleich zur bereits unter Firefox und offline geprüften Korrektur: SHA-256 126142abb442a1daf15cbf30a67e343345ea25022948646f00eeaeb49338eec5, 513.324 Byte, 756 × 1056 Pixel.

Der Plan hat SHA-256 `8e346099ba32d4a103808d8744438dce26e9956e558d5cdc1ebb6e743c4930cb`. Die inkrementelle Sicherung wurde bestätigt. Eine neue vollständige Rücksicherungs- oder Frischabrufprobe fand nicht statt.

### Spielbilder v11 vom 30.12.2026

[Spielbilder v11](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v11) aktualisieren ausschließlich Pavit Bharat in DE, EN und FR. Alle drei Texte berücksichtigen den Run auf ein ungeschütztes Fort. Die übrigen 2.927 Zuordnungen, die zehn bisherigen Spielarchive und der Produktionsstand v10 bleiben erhalten.

| Datei                           |      Byte | SHA-256                                                            |
| ------------------------------- | --------: | ------------------------------------------------------------------ |
| `assets-game-v11.index.json`    | 2.392.862 | `d23a720b8681619dc431e4699cf51b28db40d682dd54417599330c2887545d9f` |
| `assets-game-v11-part-0001.zip` | 1.565.824 | `a30e0beefc21f9f6ffb644fbfd3eaadad444d3495e4593935cdd99f0e786767b` |

Die Bildbasis ist `3563b8bc3d8983895eb6fd320b126d6a11530ba3`. GitHub veröffentlichte Release 504143511 am 2026-12-30T15:42:17Z mit unveränderlichem Tag am Asset-Commit `5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. Die GitHub-Attestierung und beide Prüfsummen stimmen. Paketbau und Plan mit dem v10-Index allein ergaben dieselben Dateien wie mit allen Vorgängerarchiven.

Der Plan hat SHA-256 `4c331adfb5a46d08f51b1e0b80c537a10043da0a7639c2187f9326f2fefc5fbb`. Die Rücksicherung aller 2.930 Spielbilder und der Abgleich der beiden Entwurfsdateien mit allen elf Archiven waren erfolgreich.

### Zehnte Auswahl vom 30.12.2026

[Spielbilder v10](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v10) und [Produktionsbilder v10](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v10) ersetzen 30 Illustrationen und die zugehörigen 90 Kartenansichten in DE, EN und FR. Beim französischen Neusatz ändern sich teilweise Schriftbild und Umbruch. Alle Texte und Spielwerte bleiben gleich. Die 19 Archive aus v1 bis v9 werden weiterhin benötigt.

| Datei                                 |       Byte | SHA-256                                                            |
| ------------------------------------- | ---------: | ------------------------------------------------------------------ |
| `assets-game-v10.index.json`          |  2.392.341 | `ba1a7343a78f546182179fab1b4d8a1b009fec7157882fc8e7cf3b004c4fd940` |
| `assets-game-v10-part-0001.zip`       | 52.730.392 | `5fdcc0f09f4c3b186f1edaa884e6d554cc7c3eabda857f30b141b18fd8d30a19` |
| `assets-production-v10.index.json`    |  1.109.820 | `84eeb12c7dcf3e407c864245fe4cd4af00c2061f15c288f0b94e2b61869b520a` |
| `assets-production-v10-part-0001.zip` | 87.135.338 | `9ecd6136a59624d9dbf2736bc65021c1778735da712eb0a16563bfddbdad7e0b` |

Die Bildbasis ist `f3f836d7111208f5d74c846cba8d9a0f30eba3a3`. Der Plan hat SHA-256 `c97228319c737f75ef89f937ed9ad8005059db28ba43c0c8348848b6812572d2`. Beide unveränderlichen Tags zeigen auf den Asset-Commit `5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. GitHub veröffentlichte die Releases 504037803 am 2026-12-30T14:22:40Z und 504039241 am 2026-12-30T14:22:47Z. Der Rückdownload der vier Entwurfsdateien, die Prüfung aller 21 Archive und beide GitHub-Attestierungen waren erfolgreich.

Der anonyme Erstbezug übertrug 1.946.851.049 Byte für das Spiel und 3.317.894.550 Byte für die Produktion. Die Offline-Prüfung bestätigte 2.930 Spielbilder und 979 Produktionsquellen. Die Aktualisierung aus v9 übertrug einschließlich beider Indizes 143.367.891 Byte, der erneute Bezug 0 Byte.

Die Rücksicherung aus dem synchronisierten Bestand in leere Speicher war erfolgreich. Ein erneuter Cloud-Download wurde nicht erzwungen.

### Neunte Auswahl vom 30.12.2026

[Spielbilder v9](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v9) und [Produktionsbilder v9](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v9) ersetzen 30 Illustrationen und 90 Kartenansichten in DE, EN und FR. Bei Nuri Fenn lautet der deutsche Untertyp jetzt „Kontakt“ statt „Connection“. Im Französischen ändern sich teilweise Schriftbild und Umbruch. Regeltexte und Spielwerte bleiben gleich. MW-C69 und MW-C72 verwenden jetzt eigene Originale. Die 17 Archive aus v1 bis v8 werden weiterhin benötigt.

| Datei                                |       Byte | SHA-256                                                            |
| ------------------------------------ | ---------: | ------------------------------------------------------------------ |
| `assets-game-v9.index.json`          |  2.385.119 | `42627b2429af9b128f204bf361e489b09ecef8658bf1907c4383be5aa816b5c4` |
| `assets-game-v9-part-0001.zip`       | 53.316.610 | `59e2abac4e129884a8f02f4a58686051da3b1856d73cdb6917ea45613ded0090` |
| `assets-production-v9.index.json`    |  1.107.201 | `9d603682f60857bd8b5f6387b82ae8b2642640dcd8c276f5b3e704b8b2bc25b5` |
| `assets-production-v9-part-0001.zip` | 89.842.877 | `5bd0a350cf056228e43bf6c40dd6d22a274a050786854c0c9df0d274275f7bdb` |

Die Bildbasis ist `cfef7ca540c7c709907efa2b502b88ef80dd0098`. Der Plan hat SHA-256 `6af21ff9d95b25c2e60438ec453d638cdc80f94102d8cb62654a25efb39aec40`. Beide unveränderlichen Tags zeigen auf den Asset-Commit `5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. GitHub veröffentlichte die Releases 503626423 am 2026-12-30T08:25:17Z und 503627555 am 2026-12-30T08:25:23Z. Der Rückdownload der vier Entwurfsdateien, die Prüfung aller 19 Archive und beide GitHub-Attestierungen waren erfolgreich.

Der anonyme Erstbezug übertrug 1.894.113.435 Byte für das Spiel und 3.230.756.593 Byte für die Produktion. Die Offline-Prüfung bestätigte 2.930 Spielbilder und 979 Produktionsquellen mit jeweils ebenso vielen unterschiedlichen Hashes. Die Aktualisierung aus v8 übertrug einschließlich beider Indizes 146.651.807 Byte, der erneute Bezug 0 Byte.

Die Rücksicherung aus dem synchronisierten Bestand in leere Speicher war erfolgreich. Ein erneuter Cloud-Download wurde nicht erzwungen.

### Achte Auswahl vom 29.12.2026

[Spielbilder v8](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v8) und [Produktionsbilder v8](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v8) ersetzen 20 Illustrationen und die zugehörigen 60 Kartenansichten in DE, EN und FR. Beim französischen Neusatz ändern sich teilweise Schriftbild und Umbruch. Alle Texte und Spielwerte bleiben gleich. Die 15 Archive aus v1 bis v7 werden weiterhin benötigt.

| Datei                                |       Byte | SHA-256                                                            |
| ------------------------------------ | ---------: | ------------------------------------------------------------------ |
| `assets-game-v8.index.json`          |  2.377.990 | `d35e8cd47e31f6fa4e056ead2543fc3643d4d9ca0edb0abc140485efaf94fabf` |
| `assets-game-v8-part-0001.zip`       | 33.147.840 | `a364ff2a69de90bbd3707ee94330d7c29eab4fcea05646121291d71f166b5855` |
| `assets-production-v8.index.json`    |  1.109.829 | `e87587140b6134ee210bd560ab8010c5dcda511778bc22c26bb36b2ece78c1b5` |
| `assets-production-v8-part-0001.zip` | 54.481.562 | `0a6fa59b71d7e31409f2e863cf9abf6a88eda9ae0a6632847a953be8d7178b39` |

Die Bildbasis ist `2c77806f943e9480f562f0c62419803115560415`. Der Plan hat SHA-256 `cb57ef7d025cbb30e8f7946d5ce47ada6016b225b65b8b15f3016c5c19011212`. Beide unveränderlichen Tags zeigen auf den Asset-Commit `5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. GitHub veröffentlichte die Releases 502663997 am 2026-12-29T16:19:50Z und 502665003 am 2026-12-29T16:19:59Z. Der Rückdownload der vier Entwurfsdateien, die Prüfung aller 17 Archive und beide GitHub-Attestierungen waren erfolgreich.

Der anonyme Erstbezug übertrug 1.840.789.696 Byte für das Spiel und 3.140.916.344 Byte für die Produktion. Die Offline-Prüfung bestätigte 2.930 Spielbilder und 983 Produktionsquellen. Die Aktualisierung aus v7 übertrug einschließlich beider Indizes 91.117.221 Byte, der erneute Bezug 0 Byte.

Die Rücksicherung aus dem synchronisierten Bestand in leere Speicher war erfolgreich. Ein erneuter Cloud-Download wurde nicht erzwungen.

### Siebte Auswahl vom 29.12.2026

[Spielbilder v7](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v7) und [Produktionsbilder v7](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v7) enthalten 20 neue Illustrationen und 60 neue Kartenansichten in DE, EN und FR. Acht Karten tragen neue Stimmungstexte in allen drei Sprachen. Die 13 Archive aus v1 bis v6 werden weiterhin benötigt.

| Datei                                |       Byte | SHA-256                                                            |
| ------------------------------------ | ---------: | ------------------------------------------------------------------ |
| `assets-game-v7.index.json`          |  2.373.141 | `bdb70797e552fae17bed4de0e7258c007017763f7e7fdbe031c67b3037adcb74` |
| `assets-game-v7-part-0001.zip`       | 32.220.786 | `010fb12e190dba58886f6c98a2452fbd0bdcd80b53b60b0fd53d621e8037b167` |
| `assets-production-v7.index.json`    |  1.107.993 | `21536d622411d81f242cce507dbe43683c67c2809eea3c9f286ffb663872fad2` |
| `assets-production-v7-part-0001.zip` | 53.658.311 | `6bd6fc02fddf27267e46ee4929be9fa7b073bf8cf3acbdceb3a81ca391596ecf` |

Die Bildbasis ist `ba7ce59f83dfaa36e46d0319ce0066731a70c85f`. Der Plan hat SHA-256 `3b683c3fb83b74d626543d2e3c8c1fb02dd6546f12ca42c0c6f2e76b64de4a85`. Beide unveränderlichen Tags zeigen auf den Asset-Commit `5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. GitHub veröffentlichte die Releases 502344620 am 2026-12-29T12:20:24Z und 502345411 am 2026-12-29T12:20:31Z. Der Rückdownload der vier Entwurfsdateien, die Prüfung aller 15 Archive und beide GitHub-Attestierungen waren erfolgreich.

Der anonyme Erstbezug übertrug 1.807.637.007 Byte für das Spiel und 3.086.432.946 Byte für die Produktion. Die Offline-Prüfung bestätigte 2.930 Spielbilder und 983 Produktionsquellen. Die Aktualisierung aus v6 übertrug einschließlich beider Indizes 89.360.231 Byte, der erneute Bezug 0 Byte.

Die Rücksicherung aus dem synchronisierten Bestand in leere Speicher war erfolgreich. Ein erneuter Cloud-Download wurde nicht erzwungen.

### Sechste Auswahl vom 28.12.2026

[Spielbilder v6](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v6) und [Produktionsbilder v6](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v6) enthalten 20 neue Illustrationen und 60 neue Kartenansichten in DE, EN und FR. 14 Karten tragen neue Stimmungstexte in allen drei Sprachen. Die elf Archive aus v1 bis v5 werden weiterhin benötigt.

| Datei                                |       Byte | SHA-256                                                            |
| ------------------------------------ | ---------: | ------------------------------------------------------------------ |
| `assets-game-v6.index.json`          |  2.368.292 | `700160a19e62fb46c68d847301540001db82ed887f6495b93c7b3cb5faf6fe1d` |
| `assets-game-v6-part-0001.zip`       | 31.857.748 | `65c99de9eb778d78284699233d87ad0d442a1c57c614a91ebc49046fafc52bb6` |
| `assets-production-v6.index.json`    |  1.106.155 | `b23cc68beae433525d50ab665afe2a2c119358be990103697cb627ef5c4d27e3` |
| `assets-production-v6-part-0001.zip` | 53.014.875 | `133ad8805c4d1048dc029a51e9f1e1171ef755ae7f02389f99add7a0b16d62b0` |

Der Bildstand ist `0315b5b23be2a79819389ae220a10cc519c3c713`. Der Plan hat SHA-256 `0cac13410e96ff8cc757d48065aa8d4ea2f3be147df62152284aff6282786bd7`. Beide unveränderlichen Tags zeigen auf den Asset-Commit `5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. GitHub veröffentlichte die Releases 501334804 am 2026-12-28T19:04:10Z und 501335480 am 2026-12-28T19:04:18Z. Der Rückdownload der vier Entwurfsdateien, die Prüfung aller 13 Archive und beide GitHub-Attestierungen waren erfolgreich.

Die anonyme Erstinstallation übertrug 1.775.411.372 Byte für das Spiel und 3.032.772.797 Byte für die Produktion. Die anschließende Offline-Prüfung bestätigte 2.930 Spielbilder und 983 Produktionsquellen. Die Aktualisierung aus v5 übertrug einschließlich beider Indizes 88.347.070 Byte, der erneute Bezug 0 Byte.

Die Rücksicherung aus dem synchronisierten Bestand in leere Speicher war erfolgreich. Ein erneuter Cloud-Download wurde nicht erzwungen.

### Fünfte Auswahl vom 27.12.2026

[Spielbilder v5](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v5) und [Produktionsbilder v5](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v5) ersetzen 20 Illustrationen und 60 Spielbilder in DE, EN und FR. 14 Karten enthalten neue Stimmungstexte in allen drei Sprachen. Beide Bestände benötigen zusätzlich die neun unveränderten Archive aus v1 bis v4.

| Datei                                |       Byte | SHA-256                                                            |
| ------------------------------------ | ---------: | ------------------------------------------------------------------ |
| `assets-game-v5.index.json`          |  2.363.443 | `cf795a3ebb08abf75e3c263907b0568571fcf531ae7c52eb388b2efc51a2f784` |
| `assets-game-v5-part-0001.zip`       | 31.224.302 | `7c3c36c29acca269913f0f6b49b0bfc8cd5fbe1d9242946a1fc69a6d3652f3a7` |
| `assets-production-v5.index.json`    |  1.104.334 | `5dbab198450b8f3aaf6d85b3b964ee61323ac1f4a0fcbeb1d4eb7c242d8ad4d8` |
| `assets-production-v5-part-0001.zip` | 56.023.783 | `b7943a13614dd61c76a3767355298e5bae352013b0e676aac15a1caa01d9ea4d` |

Der Bildstand ist `e2eddbcdca0a72e2b98c97f8fdce0ce7d0be5ef0`. Der Plan hat SHA-256 `dfcd8ef92748df79ffa69b1ee77c703bb0a640f8065068ee5a925acb127919df`. Beide unveränderlichen Tags zeigen auf den Asset-Commit `5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. GitHub veröffentlichte die Releases 499975553 am 2026-12-27T20:31:07Z und 499975845 am 2026-12-27T20:31:11Z. Der Rückdownload aller vier Entwurfsdateien, die Prüfung der elf Archive und beide GitHub-Attestierungen waren erfolgreich.

Die anonyme Erstinstallation übertrug 1.743.548.775 Byte für das Spiel und 2.979.756.101 Byte für die Produktion. Die Offline-Prüfung bestätigte 2.930 Spielbilder und 983 Produktionsquellen. Die Aktualisierung aus v4 benötigte einschließlich beider Indizes 90.715.862 Byte. Beim erneuten Bezug wurden 0 Byte übertragen.

Die Rücksicherung aus dem synchronisierten Bestand in leere Speicher war erfolgreich. Ein erneuter Cloud-Download wurde nicht erzwungen.

### Vierte Auswahl vom 27.12.2026

[Spielbilder v4](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v4) und [Produktionsbilder v4](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v4) ersetzen 22 Illustrationen und die zugehörigen 66 Ansichten in DE, EN und FR. Elf Karten enthalten neue Stimmungstexte. Die beiden ZIPs ergänzen die sieben weiterhin benötigten Archive der Versionen v1 bis v3.

| Datei                                |       Byte | SHA-256                                                            |
| ------------------------------------ | ---------: | ------------------------------------------------------------------ |
| `assets-game-v4.index.json`          |  2.358.594 | `b36ef529c17c3e9a308ea050f67ab23001387c5a8614238d5c4335566ac655e6` |
| `assets-game-v4-part-0001.zip`       | 36.772.198 | `af724fc691fcb9163be7e56895bec64309a042d018f140f939d3cdb08de58e88` |
| `assets-production-v4.index.json`    |  1.102.516 | `9232013c547939df6fc85807971f2e1f5b51c3e0d1deb893e15ebc7f9a5f6fe9` |
| `assets-production-v4-part-0001.zip` | 64.600.321 | `128278a24ae8db8e3cc27939cdce97ab24641ca3d73d929aa3a2f6a012836816` |

Der NETGRID-Bildstand ist `49d82a580a5999050b2d717666049e61681293db`. Der Plan hat SHA-256 `c6878fa89a6ccf5530f7ff504c456902c96d89be13c56fa3448080b57ae6feea`. Beide unveränderlichen Tags zeigen auf den Asset-Commit `5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. GitHub veröffentlichte die Releases 499909089 am 2026-12-27T19:13:35Z und 499909617 am 2026-12-27T19:13:39Z. Der Rückdownload beider Entwürfe einschließlich der Prüfung aller neun Archive und beide Release-Attestierungen waren erfolgreich.

Die anonyme Erstinstallation übertrug 1.712.319.624 Byte für das Spiel und 2.923.730.500 Byte für die Produktion. ZIP-Abgleich, Rekonstruktion und Offline-Prüfung bestätigten 2.930 Spielbilder und 983 Produktionsquellen. Die Aktualisierung aus v3 benötigte einschließlich beider Indizes 104.833.629 Byte. Beim erneuten Bezug wurden 0 Byte übertragen.

Die Rücksicherung aus dem synchronisierten Bestand in leere Speicher war erfolgreich. Ein erneuter Cloud-Download wurde nicht erzwungen.

### Dritte Auswahl vom 27.12.2026

[Spielbilder v3](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v3) und [Produktionsbilder v3](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v3) ersetzen gegenüber v2 genau 20 freigegebene Illustrationen und deren 60 Ansichten in DE, EN und FR. Die fünf ZIPs aus v1 und v2 bleiben erforderlich. Die beiden neuen ZIPs enthalten nur diese 80 geänderten Dateien.

| Datei                                |       Byte | SHA-256                                                            |
| ------------------------------------ | ---------: | ------------------------------------------------------------------ |
| `assets-game-v3.index.json`          |  2.353.289 | `d3fe405b3a2c566cdb91c7d7b98032d6e6c631007b3fb9a1fa90f02fb21598c4` |
| `assets-game-v3-part-0001.zip`       | 35.994.318 | `dcef6babe49c05f8ec38df7f15abb6ec8a4e8ef3cb707781e86c3324a96201e4` |
| `assets-production-v3.index.json`    |  1.100.630 | `da5e1cb25301faeb141d33d889728176ed051e8ff6f3f81723db94d9e6085099` |
| `assets-production-v3-part-0001.zip` | 61.445.651 | `c36883d1533bdc49ab7d37c1945d6cf4b5c0d6dca1d882860c16b730fc709a1d` |

Bildbasis in NETGRID ist `2c4b4275d4d409820b693e439a151d35e7a96336`. Der Plan hat SHA-256 `2d9ad321e214a646bf57f8a07d453bfe99a203d1161a593c122e33acfe7f49e0`. Beide unveränderlichen Tags zeigen auf den Asset-Commit `5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. GitHub veröffentlichte die Releases 499779614 und 499780057 am 2026-12-27T16:53:24Z bzw. 2026-12-27T16:53:28Z. Beide Entwürfe wurden vor der Veröffentlichung zurückgeladen und einschließlich der älteren Archive geprüft. Beide Release-Attestierungen sind bestätigt.

Die anonyme Erstinstallation ohne vorhandene Bilddateien lud 1.675.542.121 Byte für das Spiel und 2.859.128.293 Byte für die Produktion. Die ZIP-Prüfung, die Rekonstruktion und die Offline-Prüfung bestätigten 2.930 Spielbilder und 983 Produktionsquellen. Die Aktualisierung aus v2 übertrug einschließlich beider Indizes 100.893.888 Byte. Der erneute Bezug übertrug 0 Byte.

Die Rücksicherung aus dem synchronisierten Bestand in leere Speicher war erfolgreich. Ein erneuter Cloud-Download wurde nicht erzwungen.

### Zweite Auswahl vom 27.12.2026

[Spielbilder v2](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v2)
und [Produktionsbilder v2](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v2)
ersetzen 20 Illustrationen und die zugehörigen 60 Kartenansichten in
DE, EN und FR. Alle übrigen Bindungen stimmen mit v1 überein. Eine
Neuinstallation bezieht die drei bisherigen Archive weiterhin über
ihre festen v1-Tags. Jeder v2-Tag liefert einen Index und ein neues Archiv.

| Datei                                |       Byte | SHA-256                                                            |
| ------------------------------------ | ---------: | ------------------------------------------------------------------ |
| `assets-game-v2.index.json`          |  2.348.440 | `23bf5487b795753e08991a4ce4c0ccf6cf726884d3bf90b3feb3e35d5cb47a98` |
| `assets-game-v2-part-0001.zip`       | 37.930.070 | `1d58c5c6426f6489013c0a87dce6bd6e2aef94979d2a7505cfb2c27f85134bb6` |
| `assets-production-v2.index.json`    |  1.098.780 | `e5525ebc9fe27179d6e9c1700e7a9659e35ebf7125137d486d48068eed51746c` |
| `assets-production-v2-part-0001.zip` | 65.916.698 | `dd6d91e769a88ba519562958a43d843ac4f06062c2a6a50bb40b95f522d411e0` |

Beide unveränderlichen Tags zeigen auf den Asset-Commit
`5f71e274a58f2b06aa16bd21da0c0001bfad4ff1`. Die NETGRID-Bildbasis ist
`ce00bf019ba604c498b794e5a288a78eaf6f0ade`. Der lokale Plan hat SHA-256
`35a8ae3ac568c0b819efa28c9877e4183048912cd19c6ba80714a2a3afd28100`.
GitHub veröffentlichte die Releases 499605309 und 499605651 um
13:54:34 und 13:54:38 UTC. Beide Attestierungen sind bestätigt.
Vor der Veröffentlichung wurden die vier Dateien aus den Entwürfen
zurückgeladen und mit den v1-Archiven vollständig geprüft.

Der anonyme Abruf im frischen Text-Checkout ohne verwaltete Kartenbilder
lieferte 1.639.542.954 Byte für das Spiel und 2.797.680.792 Byte für die
Produktion. ZIP-Prüfung, Rekonstruktion und Offline-Prüfung bestätigten
2.930 und 983 Bindungen mit jeweils ebenso vielen Inhaltshashes.
Die Aktualisierung von v1 übertrug einschließlich der Indizes nur
107.293.988 Byte. Beim erneuten Bezug waren es 0 Byte.

Die unabhängige Rücksicherung nach erneutem Download stellte aus fünf
Archiven 2.930 Spielbilder und 983 Produktionsquellen wieder her.
Die Offline-Prüfung und der Abgleich der 20 neuen Motive und
60 Sprachfassungen mit dem Freigabenachweis waren erfolgreich.

### Erstveröffentlichung vom 25.12.2026

Die folgende Referenz gilt für die Erstveröffentlichung vom 25.12.2026
in [LevelX2/NETGRID-Assets](https://github.com/LevelX2/NETGRID-Assets).

| Bestand           | Festes Release                                                                                      | Bindungen | Assets | Vollständiger Download |
| ----------------- | --------------------------------------------------------------------------------------------------- | --------: | -----: | ---------------------: |
| Spielbilder       | [assets-game-v1](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-game-v1)             |     2.930 |      2 |     1.601.608.035 Byte |
| Produktionsbilder | [assets-production-v1](https://github.com/LevelX2/NETGRID-Assets/releases/tag/assets-production-v1) |       983 |      3 |     2.731.762.246 Byte |

Die unveränderlichen Releases wurden am 25.12.2026 um 11:36:14 beziehungsweise
11:36:20 UTC veröffentlicht. Beide Tags sind an den Asset-Repository-Commit
`029b0d659011528339fc4c0d2cf35c6bd3405a0e` gebunden. Die Bildbasis in beiden
Indizes ist der NETGRID-Commit `9e36c702f846df0cdb8b4364aad30bc89360915c`.
Die drei ZIP-Dateien wurden unverändert weiterverwendet. Es entstand kein
neues Bildarchiv. Vor dem Publish wurden alle fünf Assets aus den Drafts
vollständig zurückgeladen, gehasht und mit dem gemeinsamen ZIP-Prüfer geprüft.
Beide Release-Attestierungen sind mit `gh release verify` bestätigt.

Die unabhängig bestätigten öffentlichen Indexbindungen sind verbindlich.

| Index                             |  Bytezahl | SHA-256                                                            |
| --------------------------------- | --------: | ------------------------------------------------------------------ |
| `assets-game-v1.index.json`       | 2.343.591 | `928eeef4fc28e1bd7655dc5a504ae8954425b0cad51af8e5f6e62af428ce30e9` |
| `assets-production-v1.index.json` | 1.096.932 | `8aa28581ca80902d9b2e2e658578acb469852d0f2a04ed1d9021e287820be8c0` |

Der freigegebene Veröffentlichungsplan hat SHA-256
`8194ab24ae17d43b5344271e52ed4da3d8476d037447597ba2c3cfa1d3bdfcc4`.
Beide Indizes und der lokale Plan wurden gesichert. Der Plan bleibt
ein lokaler Freigabenachweis.

Der anschließende echte anonyme Abruf ist für beide Bestände bestanden.
Der Text-Checkout enthielt null materialisierte Git-Bilddateien. Downloads,
Speicher und Verbraucherauswahlen wurden getrennt und neu angelegt. Der
Node-Client verwendete keine GitHub-Anmeldung, Betreiber-Tokens oder Browsercookies.
Er lud insgesamt 4.333.370.281 Byte aus den öffentlichen festen Releases,
rekonstruierte 2.930 Spiel- und 983 Produktionsbindungen und bestätigte beide
Bestände anschließend offline. Die Spielprobe erforderte keinen
Produktionsbezug.

Dieser Nachweis betrifft die Erstveröffentlichung. Für spätere Deltas sind
vorhandene unveränderliche Archivquellen weiterzuverwenden und nur neue
Inhalte zu übertragen. Die Auslieferungsanbindung und der inkrementelle
Veröffentlichungsweg gehören zum folgenden Regelbetrieb. Die Befehle mit
den bereits belegten v1-Tags unten dokumentieren den ersten Lauf und dürfen
keine vorhandenen Veröffentlichungen ersetzen.

## 1. Veröffentlichungsplan und private Sicherung

Am exakt abgenommenen Software-/Datenstand die vorhandenen Draft-Indizes und
Originalarchive aus dem [Paketbau](card-asset-packages.md) sowie dem
[Produktionsbestand](card-asset-sync-local.md) einschließlich lokaler
Vorgängerbindungen prüfen. Die bereits bestätigten Quell-SHA-256-Werte
verwenden, nicht aus einem unbekannten Index selbst einen neuen Vertrauensanker
machen. Private Originale und Sicherungsnachweis verbleiben ausschließlich
bei Codex. Keine Scans, IMG07, Maintenance-Importe, Datenbanken, Kontodaten oder
Schlüssel in Auswahlliste oder Veröffentlichung.

Für einen rein lokalen Plan bleibt `assets:prepare-publication` ohne
OneDrive-Zugriff verfügbar. Für die Veröffentlichung den folgenden
kombinierten Ablauf nach Freigabe der privaten Sicherung verwenden.
Die Beispielwerte des ersten Stands durch die geprüfte Basis und neue
freie Tags ersetzen. Bei nur einem geänderten Bestand nur dessen
Index-, SHA- und Tag-Argumente übergeben. Weder der lokale Plan noch die
Sicherung führen GitHub-Schreibzugriffe aus.

```powershell
$Repo = 'LevelX2/NETGRID-Assets'
$Basis = '9e36c702f846df0cdb8b4364aad30bc89360915c' # Nur wenn genau dieser Stand noch freigegeben ist
$GameTag = 'assets-game-v1'
$ProductionTag = 'assets-production-v1'
# Vorher bestätigte Pfade und Hashes, nicht aus unkontrollierten Dateien ableiten:
# $GameDraft, $GameDraftSha, $ProductionDraft, $ProductionDraftSha
$PlanDir = Join-Path (Get-Location) 'output/publication-v1'
$Backup = $null
$Result = corepack pnpm --silent assets:stage-publication --root (Get-Location).Path --basis $Basis --game-index $GameDraft --game-index-sha256 $GameDraftSha --game-tag $GameTag --production-index $ProductionDraft --production-index-sha256 $ProductionDraftSha --production-tag $ProductionTag --out $PlanDir
if ($LASTEXITCODE -ne 0) { throw 'Plan oder private Sicherung fehlgeschlagen' }
$Backup = $Result | ConvertFrom-Json -ErrorAction Stop
$PlanFile = Join-Path $PlanDir 'publication-plan.json'
$Plan = Get-Content -Raw $PlanFile | ConvertFrom-Json
$PlanSha = (Get-FileHash -LiteralPath $PlanFile -Algorithm SHA256).Hash.ToLowerInvariant()
if ($Backup.planSha256 -cne $PlanSha) { throw 'Falscher Sicherungsnachweis' }
$Backup | Select-Object report, planSha256, manifestSha256, copiedFiles, copiedBytes, backupSize, results
```

Der lokale Plan (`status: local-only`) bindet je Bestand den neuen festen
Tag, alten Draft-Index, Bezugskandidaten, dessen gemessenen Hash und Bytezahl,
aktuelle Bindungen, Assetanzahl einschließlich Index, Downloadgröße sowie
die vollständige Archivliste und ursprüngliche Archivtags. Die beiden
Bezugskandidaten heißen `<Tag>.index.json` und haben den Status
`release-candidate`. Sie sind **noch keine** veröffentlichten Quellen.
Alle ZIP-Bytes bleiben unverändert. `assets` benennt je geplantem ZIP dessen
`sourceArchiveName`, neuen Namen, SHA-256, Bytezahl und enthaltene Hashes.
Umbenennung und neuer Softwarestand allein erzeugen kein neues ZIP. Alte
gebundene Inhalts-Hashes können in den wiederverwendeten Archiveinträgen
verbleiben; nur aktuelle Bindungen werden rekonstruiert. Der Plan benennt
diese zusätzlichen historischen Hashes und ausgelassene, nicht mehr
benötigte Gesamtarchive. Historische Inhalte in verbleibenden unveränderten
ZIPs müssen ebenfalls ausdrücklich für die konkrete Liste freigegeben sein.
Ein vollständig nicht mehr benötigtes Archiv wird nicht veröffentlicht.

Für die geplante erste Veröffentlichung sind am 25.12.2026 lokal
2.930 Spielbindungen, 983 Produktionsbindungen und drei wiederverwendbare
ZIPs dokumentiert: 1.599.264.444 Byte Spiel, 2.147.385.605 und 583.279.709 Byte
Produktion. Die tatsächliche neue Liste mit **beiden** Index-SHA/-Bytezahlen
muss Codex auf dem angeforderten aktuellen Stand erzeugen und prüfen.
[GitHub dokumentiert](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases#storage-and-bandwidth-quotas)
je Release maximal 1.000 Assets und jede Datei strikt kleiner als 2 GiB;
der Index zählt ebenfalls.

### Inkrementelle Paketsicherung

Die Sicherung benötigt Windows 11, PowerShell 7 und den angemeldeten
persönlichen OneDrive-Client. Der registrierte persönliche Ordner,
`OneDriveConsumer` und die Zuordnung zum aktuellen Windows-Benutzer müssen
übereinstimmen. Für eine gesondert beauftragte Wiederherstellungsprobe
muss lokal Platz für die Archive, die entpackten Inhalte und beide
Ansichten vorhanden sein.

Vor dem Kopieren prüfen `assets:stage-publication` und `assets:backup`,
ob der gesamte Ordner `NETGRID/Sicherungen/Bildbestand` nach der Sicherung
höchstens **100 GB (100.000.000.000 Byte)** umfasst. Es zählen die
logischen Dateigrößen aller Unterordner einschließlich älterer Sicherungen
und die zusätzlich benötigten Dateien einschließlich Plan, Indizes und
Sicherungsliste. Ein vorhandenes Archiv zählt einmal, auch wenn mehrere
Pläne darauf verweisen. Separate Dateikopien zählen jeweils mit ihrer Größe.
Die Prüfung liest für die Größenberechnung nur Dateimetadaten. Eine
Kontingentabfrage bei OneDrive entfällt.

Der lokale Nachweis enthält unter `backupSize` den bisherigen Umfang
(`existingBytes`), den Zuwachs (`requiredBytes`), die Summe (`totalBytes`)
und die Grenze (`limitBytes`). Bei Überschreitung oder unlesbarem Bestand
bricht der Lauf vor dem Kopieren ab. Eine reine Wiederherstellungsprobe
mit `--verify-only` bleibt möglich und liefert `backupSize: null`.
Für die Veröffentlichung genügt der geprüfte lokale Sicherungsstand
im persönlichen OneDrive-Ordner. OneDrive übernimmt den Upload selbstständig.
Bei einem Abbruch nach Behebung der Ursache denselben Plan wieder aufnehmen.

Unter `NETGRID/Sicherungen/Bildbestand` liegt je Plan ein eigener Ordner
`paket-<Plan-SHA-256>` mit Plan, Indizes und `sicherungsumfang.json`.
Die Liste bindet logische Namen an relative Speicherorte (`stored` ab
Bildbestand), Größen und SHA-256. Neue ZIPs liegen einmal unter
`archives/<SHA-256>.zip`. Bytegleiche ZIPs in den datierten Spiel- und
Produktionssicherungen bleiben an ihrem bisherigen Ort. Auch diese Ordner
aufbewahren. Ein neuer Paketstand kann ältere Archive benötigen.

Bei einer typischen Picasso-Runde mit beiden Beständen entstehen sechs
neue Sicherungsdateien. Ein ZIP enthält die neuen Spielbilder in DE, EN
und FR, das zweite die neuen Produktionsoriginale. Jeder Bestand hat
einen eigenen vollständigen Index. GitHub erhält diese vier Dateien.
Freigabeplan und Sicherungsliste bleiben privat. Die Zahl der ZIPs hängt
von den geänderten Beständen und der Aufteilung großer Archive ab. Die
Zuordnung eines Pakets je Set gilt für den
[persönlichen Browserimport](../architecture/card-images/personal-card-image-import.md).
Beim Melden der Größe den Zuwachs dieser Runde getrennt vom Gesamtumfang
des Sicherungsordners ausweisen.

Der reguläre Lauf prüft die lokalen Quellen und kopiert nur fehlende Dateien.
Er gleicht Plan, Indizes, zugehörige neue Archive und Sicherungsliste am
Ziel mit den erwarteten Größen und SHA-256-Werten ab. Er wartet nicht
auf die Synchronisierung. Ältere Archive bleiben an Ort und
Stelle. Der Lauf prüft deren Pfad und Größe und liest keine alten Bildbytes.
Bei historischen Speicherorten hilft die frühere Sicherungsliste.

Der lokale Nachweis unter `output/asset-backup/` nennt Plan- und Listenhash,
Tags, Indexhashes, Bindungszahlen und Zeitpunkt. `copiedBytes` zählt neu
abgelegte Dateien einschließlich der Liste. `restoredFrom` bleibt im
Normalbetrieb leer. `locallyVerifiedFiles` zählt die am Ziel inhaltlich
geprüften Dateien einschließlich der Liste. `synchronizedFiles` bleibt im
Normalbetrieb `null`. Der Upload kann noch ausstehen oder fehlschlagen.
Keinen abgeschlossenen Cloud-Upload aus der lokalen Prüfung ableiten.

Nur bei ausdrücklich gewünschter Wiederherstellungsprobe prüft
`assets:backup --verify-only` die vollständige Sicherung im leeren Speicher.
Nur dieser Sonderlauf prüft den Synchronisierungsstatus der Dateien
vor und nach der Rücksicherung.
Für einen [erzwungenen Cloudbezug](netgrid-asset-migration.md#externe-bildsicherung)
bleibt die ausdrückliche Freigabe der Änderung des Cachezustands nötig.

Bei Fehlern keine Veröffentlichung. Vorhandene Dateien bleiben erhalten.
Nach behobener Ursache den bestehenden Plan mit seinem separat bestätigten
Hash erneut sichern. Bei einem Konflikt keine Datei überschreiben. Für
eine reine Wiederholungsprüfung genügen der passende Textstand und die
beiden gesicherten Hashes. Beide Beispiele sind Alternativen.

```powershell
# Wiederaufnahme nach abgebrochenem Sicherungslauf
$Backup = $null
$Result = corepack pnpm --silent assets:backup --plan $PlanFile --plan-sha256 $PlanSha --game-dir (Split-Path $GameDraft) --production-dir (Split-Path $ProductionDraft)
if ($LASTEXITCODE -ne 0) { throw 'Sicherung fehlgeschlagen' }
$Backup = $Result | ConvertFrom-Json -ErrorAction Stop
```

```powershell
# Neue Prüfung aus der Sicherung, ohne Schreibzugriff auf OneDrive
$Backup = $null
$Result = corepack pnpm --silent assets:backup --verify-only --plan-sha256 $PlanSha --manifest-sha256 $ManifestSha
if ($LASTEXITCODE -ne 0) { throw 'Wiederherstellung fehlgeschlagen' }
$Backup = $Result | ConvertFrom-Json -ErrorAction Stop
```

Für die oben dokumentierte v2-Sicherung zusätzlich
`--folder 2026-12-27_ce00bf019b` verwenden. Der Nachweis eines früheren
Laufs ersetzt bei einer Wiederaufnahme die erneute Prüfung nicht.

## 2. Konto- und Dateifreigaben vor jeder externen Änderung

1. Eigentümer `LevelX2`, Repositoryname `NETGRID-Assets` und Sichtbarkeit
   **public** ausdrücklich bestätigen. Ein früher beobachtetes 404 belegt
   weder eindeutig fehlendes Repository noch fehlende Rechte.
2. Bestehendes Repository zuerst lesend prüfen. Nur falls die bestätigte
   Anlage wirklich erforderlich und freigegeben ist, leeres öffentliches
   Asset-Repository mit minimalem README initialisieren; niemals NETGRID
   oder private Daten spiegeln. Betreiber benötigt die entsprechenden
   Organisations-/Anlagerechte.
3. Unveränderliche Releases einschalten **vor** erster Veröffentlichung.
   Admin-Schreibrecht für die Einstellung und Admin-Leserecht für die
   Rückprüfung; Release-Erstellung/Asset-Upload/Veröffentlichung benötigen
   Schreibrecht auf das Zielrepository (fine-grained REST Contents write).
   Keine Zugangsdaten in Befehlen, Dateien oder Nachweisen. Die aktive
   Betreiberanmeldung verwendet Codex ausschließlich in dieser Kontophase.
4. Eine separate Freigabe bindet die Veröffentlichung konkret an
   Plan-SHA, Repository, beide Tags, Index-SHA/-Größe, Asset-Namen,
   -Größen und -Hashes sowie ausgeschlossene Daten. Fehlt Freigabe oder
   privater Sicherungsnachweis: anhalten.

**Nur zur späteren freigegebenen Ausführung**, nicht Teil eines lokalen Tests:

```powershell
gh api "repos/$Repo" --jq '{full_name,private,visibility,default_branch,permissions}'
# Ausschließlich bei bestätigter Neuanlage, wenn nötig:
# gh repo create $Repo --public --add-readme
# Anschließend erneut die obige Repository-Metadatenabfrage ausführen.
# Nur nach freigegebener Einstellungsänderung:
gh api --method PUT "repos/$Repo/immutable-releases" -H 'X-GitHub-Api-Version: 2026-03-10'
if ($LASTEXITCODE -ne 0) { throw 'Immutability nicht aktiviert' }
gh api "repos/$Repo/immutable-releases" -H 'X-GitHub-Api-Version: 2026-03-10'
# Muss HTTP 200 und enabled:true ergeben; 404 ist kein gültiger Nachweis.
```

Alternativ im Repository unter Settings, Releases, Enable release immutability
aktivieren und die Einstellung erneut prüfen. Maßgebliche originale Dokumentation:
[Preventing changes to your releases](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/establish-provenance-and-integrity/prevent-release-changes),
[REST repository endpoints](https://docs.github.com/en/rest/repos/repos) und
[Immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases).
Die Unveränderlichkeit fixiert die veröffentlichten Assets und ihren Tag,
nicht etwa die Release-Beschreibung. Ein öffentliches Release ist keine
private Sicherung.

## 3. Je Bestand eigenen Draft anlegen und vollständig nachprüfen

Der Ablauf gilt nacheinander separat für `game` und `production`. Beispiel
PowerShell (Dateipfade sind ausdrücklich lokale, bereits bestätigte Quellen).
Den tatsächlichen HEAD des Asset-Repositorys über dessen bestätigten
Default-Branch lesend bestimmen. Nicht den NETGRID-Basiscommit als Tagziel in
einem anderen Repository verwenden. Die NETGRID-Basis steht im Index.

```powershell
function Assert-NetgridAssetBackup {
  if (!$Backup -or $Backup.planSha256 -cne (Get-FileHash -LiteralPath $PlanFile -Algorithm SHA256 -ErrorAction Stop).Hash.ToLowerInvariant() -or
      $Backup.basisCommit -cne $Basis -or $Backup.manifestSha256 -cnotmatch '^[a-f0-9]{64}$' -or
      $Backup.locallyVerifiedFiles -lt 3 -or
      $Release.releaseTag -cne $Tag -or
      @($Backup.results | Where-Object { $_.tag -ceq $Tag -and $_.kind -ceq $Release.kind -and $_.indexSha256 -ceq $Release.index.sha256 }).Count -ne 1) {
    throw 'Keine geprüfte private Sicherung für diesen Stand'
  }
}
$RepoInfo = gh api "repos/$Repo" | ConvertFrom-Json
if ($RepoInfo.full_name -ne $Repo -or $RepoInfo.private -or $RepoInfo.visibility -ne 'public') { throw 'Repository nicht bestätigt' }
$AssetHead = gh api "repos/$Repo/commits/$($RepoInfo.default_branch)" --jq '.sha'
if ($LASTEXITCODE -ne 0 -or $AssetHead -notmatch '^[a-f0-9]{40}$') { throw 'Tagziel nicht bestätigt' }

# Für jeden Bestand einmal; kein automatischer Wechsel zu einem anderen Tag:
$Release = $Plan.releases | Where-Object kind -eq 'game'
$Tag = $Release.releaseTag
# Produktionsrunde: Where-Object kind -eq 'production'; eigenen Quellordner wählen.
# $DraftArchiveDir = bestätigtes Verzeichnis des jeweiligen alten Draft-Index
# $UploadDir ist ein neues, leeres lokales Verzeichnis
New-Item -ItemType Directory $UploadDir -ErrorAction Stop | Out-Null
if (@(Get-ChildItem -Force $UploadDir).Count -ne 0) { throw 'Verzeichnis nicht leer' }
function Assert-Asset($File, $Entry) {
  $Actual = Get-Item -LiteralPath $File -ErrorAction Stop
  if ($Actual.Length -ne $Entry.byteSize -or $Actual.Length -ge 2147483648) { throw "Größe falsch: $($Entry.name)" }
  if ((Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant() -ne $Entry.sha256) { throw "SHA falsch: $($Entry.name)" }
}

# Binärbytes unverändert in separatem Verzeichnis mit neu gebundenem Namen:
foreach ($Entry in $Release.assets) {
  $Original = Join-Path $DraftArchiveDir $Entry.sourceArchiveName
  Assert-Asset $Original $Entry
  $File = Join-Path $UploadDir $Entry.name
  Copy-Item -LiteralPath $Original -Destination $File -ErrorAction Stop
  Assert-Asset $File $Entry
}
$IndexFile = Join-Path $PlanDir $Release.index.name
Assert-Asset $IndexFile $Release.index
Copy-Item -LiteralPath $IndexFile -Destination (Join-Path $UploadDir $Release.index.name) -ErrorAction Stop
$Entries = @($Release.index) + @($Release.assets)
if ($Entries.Count -gt 1000) { throw 'Zu viele Release-Assets' }

# Zunächst lesend: bei bestätigtem Repo und Schreibrecht darf der Tag
# noch nicht existieren. Entwürfe zusätzlich über die authentifizierte
# Release-Liste prüfen, die Tag-Abfrage erfasst veröffentlichte Releases.
gh api --include "repos/$Repo/git/ref/tags/$Tag"
$ReleasePages = gh api --paginate --slurp "repos/$Repo/releases?per_page=100" | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Release-Liste nicht bestätigt' }
$ExistingReleases = @($ReleasePages | ForEach-Object { $_ })
if (@($ExistingReleases | Where-Object tag_name -ceq $Tag).Count -ne 0) { throw 'Release oder Draft existiert bereits' }
# Erst nach bestätigter Abwesenheit und der Freigabe einen neuen Draft anlegen:
Assert-NetgridAssetBackup
$Draft = gh api --method POST "repos/$Repo/releases" -f "tag_name=$Tag" -f "target_commitish=$AssetHead" -F draft=true -f "name=$Tag" -f "body=Geprüfte NETGRID-Kartenbilder, Basis $Basis" -f make_latest=false | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Draft nicht bestätigt' }
$ReleaseId = $Draft.id
if (-not $ReleaseId -or -not $Draft.draft -or $Draft.tag_name -cne $Tag) { throw 'Draft-ID nicht bestätigt' }
foreach ($Entry in $Entries) {
  $File = Join-Path $UploadDir $Entry.name
  Assert-Asset $File $Entry
  gh release upload $Tag $File --repo $Repo
  if ($LASTEXITCODE -ne 0) { throw 'Upload fehlgeschlagen; Draft unveröffentlicht lassen' }
}
```

Kein `--clobber`, keine automatische Wiederholung mit überschriebenen
Assets. Bei Fehler Draft unveröffentlicht lassen, tatsächliche Asset-Liste
neu lesen und entscheiden. Die vorbereitete Upload-Liste ist exakt; kein
pauschales Hochladen eines Ordners oder privater Sicherungsnachweise.

Die zurückgegebene Release-ID für alle Entwurfsprüfungen festhalten.
`GET /releases/tags/<Tag>` liefert veröffentlichte Releases und kann für
einen vorhandenen Draft 404 liefern. Eine solche Antwort ist keine Aussage
über verlorene Uploads. Einen eigenen bestehenden Draft ausschließlich nach
eindeutiger Zuordnung über die authentifizierte Release-Liste, seine ID,
Tag, Zielcommit und die vollständige Asset-Liste fortsetzen. Bereits
vorhandene Uploads beibehalten. Vor der Veröffentlichung den Entwurf,
das Tagziel, die vollständige Dateiliste, Status, Bytezahlen und die von
GitHub gemeldeten SHA-256-Werte mit dem lokalen Plan abgleichen.

```powershell
$Meta = gh api "repos/$Repo/releases/$ReleaseId" | ConvertFrom-Json
if ($Meta.tag_name -ne $Tag -or -not $Meta.draft -or $Meta.target_commitish -ne $AssetHead) { throw 'Falscher Draft oder Tagziel' }
$Remote = @()
for ($Page = 1; $Page -le 11; $Page++) {
  $Raw = gh api "repos/$Repo/releases/$($Meta.id)/assets?per_page=100&page=$Page"
  if ($LASTEXITCODE -ne 0) { throw 'Asset-Liste nicht vollständig lesbar' }
  $Part = @($Raw | ConvertFrom-Json)
  $Remote += $Part
  if ($Part.Count -lt 100) { break }
}
$Names = @($Remote | ForEach-Object name)
$ExpectedNames = @($Entries | ForEach-Object name)
if ($Names.Count -ne $Entries.Count -or @($Names | Sort-Object -CaseSensitive -Unique).Count -ne $Names.Count -or
    @($Remote.id | Sort-Object -Unique).Count -ne $Remote.Count -or
    @(Compare-Object -CaseSensitive $Names $ExpectedNames).Count -ne 0) { throw 'Falsche Asset-Liste' }
foreach ($Entry in $Entries) {
  $Asset = $Remote | Where-Object name -ceq $Entry.name
  if ($Asset.state -ne 'uploaded' -or $Asset.size -ne $Entry.byteSize) { throw "Asset-Metadaten falsch: $($Entry.name)" }
  if ($Asset.digest -cne ('sha256:' + $Entry.sha256)) { throw "Server-Digest falsch: $($Entry.name)" }
}
```

Bei einer Folgepublikation gehören ausschließlich neuer Index und
`assets` in den aktuellen Entwurf. Die früheren `reusedArchiveSources`
stammen aus dem fest gebundenen Vorgängerindex. Das Kopieren der alten ZIPs,
der Rückdownload und eine erneute Vollprüfung entfallen.
Immutability und Freigabe für genau diese Liste vor Veröffentlichung bestätigen.

```powershell
Assert-NetgridAssetBackup
gh release edit $Tag --repo $Repo --draft=false --latest=false
if ($LASTEXITCODE -ne 0) { throw 'Veröffentlichung nicht bestätigt' }
gh release view $Tag --repo $Repo --json tagName,isDraft,isImmutable,targetCommitish,publishedAt,assets
gh api "repos/$Repo/git/ref/tags/$Tag" --jq '{ref,object}'
gh release verify $Tag --repo $Repo
```

Erwartet: richtiger Tag und Tagobjekt am bestätigten Commit (bei annotiertem
Tag dessen Zielcommit zusätzlich prüfen), `isDraft:false`,
`isImmutable:true`, Veröffentlichungszeit sowie unveränderte vollständige
Asset-Liste. Die GitHub-Attestierung mit den lokal geprüften Hashes vergleichen. Bei Abweichung keine
vorhandene Veröffentlichung verändern, löschen, wiederverwenden oder
einen Ersatz-Tag automatisch erzeugen.

Referenzen: [gh release create](https://cli.github.com/manual/gh_release_create),
[upload](https://cli.github.com/manual/gh_release_upload),
[download](https://cli.github.com/manual/gh_release_download),
[edit](https://cli.github.com/manual/gh_release_edit),
[verify](https://cli.github.com/manual/gh_release_verify),
[REST releases](https://docs.github.com/en/rest/releases/releases) und
[REST release assets](https://docs.github.com/en/rest/releases/assets).

## 4. Unabhängiger anonymer Abruf nach Veröffentlichung

**Nur auf ausdrücklichen Auftrag.** Im normalen Ablauf nach erfolgreicher
Veröffentlichung die neue Auswahl binden und den [Abschluss](#abschluss-einer-bildrunde) dokumentieren.
Der folgende vollständige Download dient einer separaten Erstinstallationsprobe.

Erst nach erfolgreicher freigegebener Live-Veröffentlichung. Auf einem
isolierten Rechner bzw. in einem eigenen frischen Text-Checkout des
freigegebenen NETGRID-Basisstands mit den autoritativen Textmanifesten,
aber **ohne materialisierte Git-Kartenbilder, private Pfade, Betreiberkonto
oder bestehende Asset-Auswahl**. Nur gezielt den entsprechenden
Quellcode/Textbestand bereitstellen; nicht das ganze Bildrepository
kopieren. Die Pakete/Node-Abhängigkeiten werden wie üblich lokal
bereitgestellt. Ein frisches äußeres Prüfverzeichnis auf einem
Dateisystem mit ausreichendem Platz für Downloads, gemeinsamen Store
und vollständige Verbraucherdateien verwenden. Die Produktionsliste
muss für Spielbilder nicht vorhanden sein.

Der neue Prüf-CLI bezieht ausschließlich den angegebenen festen
`LevelX2/NETGRID-Assets`-Tag über anonyme HTTPS-GETs. Keine gh-Anmeldung,
Authorization-/Cookie-Header oder alternative Repository-URL; kein
`latest`. Er prüft öffentliche Repo-Metadaten, veröffentlichten
unveränderlichen Release, festen Tag-Ref und die vollständige paginierte
Liste der Release-Assets. Der unabhängig bestätigte Index-SHA und die
Bytezahl sind explizite Argumente. Der CLI misst Inhalt und Länge jeder
tatsächlich übertragenen Datei; ein Server-Digest dient allenfalls der
zusätzlichen Gegenkontrolle. Er prüft sämtliche ZIPs und ihre vollständige
gebundene Inhaltsliste, anschließend rekonstruierte Bilder, Formate
(einschließlich verlustfreier VP8L-Kodierung der Spielbilder),
Größen und SHA mit den bestehenden gemeinsamen Prüfern. Es gibt keinen
Git-Fallback und keine Aktivierung einer Workspace-Konfiguration.

```powershell
# In der bestätigten frischen Text-Arbeitskopie:
$TextRoot = (Get-Location).Path
# $ProbeRoot = neu angelegtes Prüfverzeichnis außerhalb sämtlicher Worktrees
# $GameRelease und $ProductionRelease aus dem zuvor separat erhaltenen,
# bestätigten lokalen Plan, nicht aus der GitHub-Antwort.
$GameRelease = $Plan.releases | Where-Object kind -eq 'game'
$GameStore = Join-Path $ProbeRoot 'game-store'
$GameTarget = Join-Path $ProbeRoot 'game-selection'
$GameDownloads = Join-Path $ProbeRoot 'game-downloads'
node scripts/fetch-card-assets.mjs --root $TextRoot --kind game --basis $Basis --tag $GameRelease.releaseTag --index-sha256 $GameRelease.index.sha256 --index-bytes $GameRelease.index.byteSize --download-dir $GameDownloads --store $GameStore --target $GameTarget
if ($LASTEXITCODE -ne 0) { throw 'Anonymer Spielbezug nicht nachgewiesen' }

# Produktion nur ausdrücklich und getrennt:
$ProductionRelease = $Plan.releases | Where-Object kind -eq 'production'
$ProductionStore = Join-Path $ProbeRoot 'production-store'
$ProductionTarget = Join-Path $ProbeRoot 'production-selection'
$ProductionDownloads = Join-Path $ProbeRoot 'production-downloads'
node scripts/fetch-card-assets.mjs --root $TextRoot --kind production --basis $Basis --tag $ProductionRelease.releaseTag --index-sha256 $ProductionRelease.index.sha256 --index-bytes $ProductionRelease.index.byteSize --download-dir $ProductionDownloads --store $ProductionStore --target $ProductionTarget
if ($LASTEXITCODE -ne 0) { throw 'Anonymer Produktionsbezug nicht nachgewiesen' }
```

`--download-dir` muss neu sein und außerhalb von Quellbaum, Store und
Verbraucherziel liegen; sein Elternverzeichnis existiert bereits. Der
CLI lädt die vollständige feste Release-Liste in eigene temporäre
Daten, auch wenn der Store zuvor bereits Hashes enthält. Abbruch,
fehlende oder zusätzliche Teile, falsche Größen/SHA, umgeleitete Pfade
und verweigerter anonymer Zugriff sind Fehler. Bei normalem Fehler werden
nur eigene unvollständige Downloads entfernt; vorhandene gültige
Auswahlen bleiben unverändert. Ein harter Prozessabbruch kann ein eigenes
nicht publiziertes Temp-Verzeichnis hinterlassen. Es wird nicht automatisch
als gültig angesehen. Ein neuer Versuch benötigt ein frisches
Downloadziel; keine vorhandenen Inhalte werden überschrieben. Nach
Erfolg bleiben die vollständigen geprüften Downloads, Store und
indexgebundene Auswahl getrennt verfügbar.

## 5. Vollständige Offline-Prüfung und Abnahme

Netzverbindung für die Nachprüfung nicht erforderlich. In einer neuen
PowerShell die oben dokumentierte Funktion `Assert-Asset` erneut definieren.
Den zuvor bestätigten
Index-Hash behalten; heruntergeladenen Index nicht zum neuen
Vertrauensanker erklären. Bestehende ZIP-Prüfung für alle erhaltenen Dateien,
danach Offline-Gate mit `assets:verify` für die tatsächlichen Store-/Auswahlbytes:

```powershell
$GameIndex = Join-Path $GameDownloads $GameRelease.index.name
Assert-Asset $GameIndex $GameRelease.index
node --input-type=module -e "import {readFileSync} from 'node:fs'; import path from 'node:path'; import {verifyPackageIndex} from './scripts/package-card-assets.mjs';const file=process.argv[1];const r=verifyPackageIndex(JSON.parse(readFileSync(file,'utf8')),path.dirname(file));console.log(JSON.stringify({kind:r.kind,bindings:r.bindings.length,hashes:Object.keys(r.sources).length}))" $GameIndex
if ($LASTEXITCODE -ne 0) { throw 'Spiel-ZIP-Abgleich fehlgeschlagen' }
corepack pnpm assets:verify --kind game --root $TextRoot --basis $Basis --index $GameIndex --index-sha256 $GameRelease.index.sha256 --store $GameStore --target $GameTarget

# Nur wenn Produktionsbezug beauftragt und erfolgreich war:
$ProductionIndex = Join-Path $ProductionDownloads $ProductionRelease.index.name
Assert-Asset $ProductionIndex $ProductionRelease.index
node --input-type=module -e "import {readFileSync} from 'node:fs'; import path from 'node:path'; import {verifyPackageIndex} from './scripts/package-card-assets.mjs';const file=process.argv[1];const r=verifyPackageIndex(JSON.parse(readFileSync(file,'utf8')),path.dirname(file));console.log(JSON.stringify({kind:r.kind,bindings:r.bindings.length,hashes:Object.keys(r.sources).length}))" $ProductionIndex
if ($LASTEXITCODE -ne 0) { throw 'Produktions-ZIP-Abgleich fehlgeschlagen' }
corepack pnpm assets:verify --kind production --root $TextRoot --basis $Basis --index $ProductionIndex --index-sha256 $ProductionRelease.index.sha256 --store $ProductionStore --target $ProductionTarget
```

### Abschluss einer Bildrunde

Je Bestand Plan- und Index-SHA, Bytezahlen, feste Tags und Tagziel,
GitHub-Release samt Unveränderlichkeit und Attestierung, Dateiliste und
lokal geprüfte private Sicherung dokumentieren. Eine optionale Vollprüfung
nur vermerken, wenn sie tatsächlich stattgefunden hat.

Vor der Bereinigung die öffentlichen Release- und Indexdaten sowie das
Prüfergebnis oben beim jeweiligen Paketstand festhalten. Die SHA-256-Werte
von Plan und Sicherungsliste, abweichende Ordnernamen und Einzelbelege
für die Wiederherstellung [privat dokumentieren](../decisions/documentation-structure.md#private-dokumentation)
und getrennt vom Sicherungsziel aufbewahren. `assets:backup --verify-only`
liest den Plan und die Liste aus der Sicherung. Es benötigt keine alten Prüfprotokolle.

Den Stand in [Picasso](../architecture/card-images/projekt-picasso.md#was-nach-einer-runde-bleibt)
aktualisieren und die [Checkliste für die Bereinigung](../architecture/card-images/projekt-picasso.md#nach-jeder-runde-aufräumen)
durchgehen. Die lokalen JSON-Berichte in die Prüfung einbeziehen.
Bei offenen Fehlern die für Diagnose
und Wiederaufnahme benötigten Dateien behalten. Die Sicherung selbst,
benötigte Archive und verwendete Paketstände bleiben erhalten.

## Synthetische Prüfung (ohne Live-Veröffentlichung)

```powershell
corepack pnpm test:asset-publication
```

Begrenzte echte Test-PNG/WebP-Dateien, echte ZIP-/SHA-/Bindungs- und
Synchronisierungsprüfer, ausschließlich simulierte HTTP-Antworten. Die
separaten Tests zur Veröffentlichungsvorbereitung bleiben zusätzlich
maßgeblich. Eine grüne Simulation ist kein Nachweis eines realen Releases,
eines realen GitHub-Abrufs oder der lokalen echten 3.913 Bildbindungen.
