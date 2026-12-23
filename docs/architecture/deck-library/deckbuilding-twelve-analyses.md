# Zwölf Deckanalysen: Zweck, Engpass, Gegenprobe

Basis `d825dbc6e1e888e3162a9d901cc6430244a5fb78`, Katalog 1.0.0, Guide 2.0.0 und [Zweckklassifikation](deck-purpose-classification.md). Erprobt wird die Methode, nicht die Spielstärke der Liste: **6 Korp, 6 Runner**, fünf belegte Hauptklassen in der Stichprobe und alle drei bevorzugten Formate, historische Originalvarianten, eigene Listen und Modellcup. Die Auswahl ist absichtlich nicht repräsentativ. Nach N1 gibt es keine belegte Einsteiger-Hauptklasse im Katalog; Stealth Interface Starter ist ein offener Kandidat. Kein Runner-Fundeck in der Stichprobe. Toughest-Walls 1/15 ist als offener Zweck mit Fundekandidatur aufgenommen. Die ursprüngliche Zwölferauswahl bleibt vergleichbar.

Die gemeinsamen Formatprüfungen bestätigen für alle zwölf die bevorzugte Formatbindung bei Revision `classic-2026-12-06`. „Gültig“ bedeutet nicht, dass die KI einen Plan zuverlässig spielt. Die Typanteile beziehen sich stets auf die tatsächliche Kartenanzahl **ohne Identität**, nicht pauschal auf 45. Rollen haben denselben Nenner, dürfen sich aber überschneiden; eine ICE-Kopie ist nicht gleichzeitig vor HQ und F&E installiert. Die angegebenen Wahrscheinlichkeiten gelten für zufällige Ziehung aus der unveränderten Liste ohne Zurücklegen, Suche, Mulligan, Extrazug oder Spielkosten. Die 5/10/15 Karten sind gezogene Karten, keine Zugzahlen. Einzelkartenwerte stammen aus der Werkzeugausgabe; Regelbedeutung und zusätzliche Bedingungen stammen aus aktuellen CardSpecs und Guides. Ein Rollenwert ist ein Kandidatenhinweis, keine Zusage, dass eine Aktion in der konkreten Spielsituation legal, finanzierbar oder zweckmäßig ist.

## Korp

### 1 · TRQ 10 – ASD / Corp War – Jens Kreutzer

**Turnierdeck, begründeter Vorschlag ·** `standard_corp_trq10_a3_1`, 1.0.0, Revised Constructed gültig (Unlimited auch gültig, 1/15 ungültig).

- **Verteilung:** 45 Karten: 8 Agenden (17,8 %, 18 Punkte), 15 ICE (33,3 %), 22 Operationen (48,9 %). 7/45 direkte frühe Stoppkandidaten (3 Filter, 4 Data Wall; mindestens einer unter den ersten fünf: 58,92 %), 5/45 Nachschub Annual Reviews; 10 Accounts Receivable und 5 Corporate War sind Wirtschaftskandidaten, aber beide mit Voraussetzungen bzw. Vorfinanzierung.
- **Plan / Engpass:** 3 Artificial Security Directors ergeben nur 53,88 % Fundchance bis Karte zehn, 5 Corporate War 73,43 %. Erst ASD hinter Schutz werten; danach War mit passendem Rabatt und genügend verbleibendem Geld (12 Credits für den Bonus), sonst fünf Systematic Layoffs oder reguläre Entwicklung. [TRQ10, Kreutzer](https://arasaka.de/content/articles/trq/trq10/article3.html) erklärt genau den Trade-off geringer Agendadichte gegen späten ASD. Der Guide bestätigt R&D-Druck, ICE-Abbau und den verspäteten ASD als Schwächen.
- **Messung / Gegenprobe:** Das Katalogdeck ist in [Referenzfeld 01](deck-lab.md#referenzfeld-01) mit Version 1.0.0 gebunden; auf Build 12363, Normal-KI gegen Normal-KI, dokumentiert der [Pausenbericht](deck-performance.md#spielpausen-im-labor-untersuchen) 7 von 60 gültigen Partien mit mindestens acht eigenen Zügen ohne gemessenen Fortschritt, zwei davon Siege. Das belegt weder aktuelle Konkurrenzfähigkeit noch eine allgemeine Ursache. Später denselben Seed mit früh/spät auftretendem ASD und demselben Gegner prüfen: bezahlbares Scoringfenster, verbleibende Geldreserve, tatsächlich erzielter War-Bonus und Ausweichwertung erfassen; KI-Entscheidung separat vom legalen Angebot.

### 2 · Auftragstakt

**Turnierdeck, direkt belegt ·** `standard_corp_modellcup_auftragstakt`, 1.0.0, Unlimited gültig (Revised ebenfalls gültig, 1/15 ungültig).

- **Verteilung:** 45 Karten: 12 Agenden (26,7 %, 18 Punkte), 16 ICE (35,6 %), 8 Operationen (17,8 %), 4 Nodes (8,9 %), 5 Upgrades (11,1 %). 8/45 frühe Geldkarten Security Pays, 64,32 % Treffer in fünf; nur 4/45 direkte frühe Stoppkandidaten The Tollkeeper (38,66 %), weitere 12 bedingte Kandidaten (5 Mule, 4 Sheet Pile, 3 Barn Owl).
- **Plan / Engpass:** 5/45 Wertungsunterstützer Line Nine (Rez 3) sind in zehn Karten mit 73,43 % mindestens einmal vorhanden; 6 The Next Big Contract erhöhen kleine Agenda-Verfügbarkeit. Laut Guide erst günstige Zentralverteidigung finanzieren, dann eine 3/1-Agenda mit bereits aktiver Line Nine innerhalb eines Zugs werten (bei erster normaler Entwicklung Zusatzmarker gegen einen Credit je aktiver Kopie); normale Wertung bleibt auch ohne Upgrade möglich. Die relativ hohe Agendadichte und eine mögliche vorzeitige zerstörte Line Nine sind die eigentlichen Gegenrisiken, nicht bloß die nominell hohe ICE-Zahl.
- **Messung / Gegenprobe:** [README, Modellcup](README.md#übernommene-modellcup-decks) belegt 20/30 Siege gegen genau drei feste Gegnerlisten für die unverändert übernommene Quellfassung 2.0.0-locked; genaue Steuerung und Build sind im gebundenen Abschnitt offen. Nicht auf alle Gegner oder menschliche Partien übertragen. Kontrolliert die verzögerte Wertung mit und ohne eine finanzierte Line Nine vergleichen und parallel prüfen, ob gehaltene Rez-Credits eine Central-Multiaccess-Linie verhindern; keine direkte Schätzung aus 20/30 auf heutige Gegner.

### 3 · Ivory Bastion

**Allrounddeck, begründeter Vorschlag; Alternative Einsteigerdeck ·** `standard_corp_ivory_bastion`, 1.1.0, Unlimited gültig (1/15 ebenfalls gültig, Revised ungültig).

- **Verteilung:** 52 Karten: 7 Agenden (13,5 %, 22 Punkte), 18 ICE (34,6 %), 10 Operationen (19,2 %), 10 Nodes (19,2 %), 7 Upgrades (13,5 %). 13/52 Wirtschaftskandidaten u. a. 3 Accounts Receivable, 3 Efficiency Experts, 2 BBS Whispering Campaign; nur 3/52 frühe unmittelbare Wirtschaft (26,63 % in fünf), 6/52 direkte Stoppkandidaten (2 Data Wall, 2 Data Wall 2.0, 2 Wall of Static; 47,26 % in fünf).
- **Plan / Engpass:** Guide empfiehlt mit taxierenden Walls und Data Masons ein dauerhaftes Wertungsfort, Priority Requisition mit zwei Kopien bietet 35,07 % Fundchance bis Karte zehn. Verteilte Wirtschaft ermöglicht verschiedene Zeitpläne; gegen einen ausgebauten Wallbreaker sind Zentralabdeckung und sofortige Liquidität wichtiger als weitere teure Fortschichten. Benannte 1/15-Validität bei 52 Karten ist kein Anspruch auf Revised-Zulässigkeit (Tycho Extension). Die nur hier vertretenen Cortical Scanner (1), Endless Corridor (2) und Investment Firm (2) sollten bei späterem Umbau auf sinnvolle tatsächliche Einsatzmöglichkeiten geprüft werden.
- **Messung / Gegenprobe:** Kein exakt gebundener veröffentlichter Leistungsnachweis für diese Version in den gelesenen Berichten; Anfängerzweck ist Nebeneinschätzung. Gegen Fast-Run- und Rig-First-Gegner gleich viele Startstellungen mit identischem Kartenzug untersuchen: erst echte Rezmöglichkeit vor beiden Zentralen, dann Fortwertungsreserve, anschließend Abgleich von tatsächlichen Punktechancen statt einer aggregierten Wall-Kopienzahl.

### 4 · TRQ 20 – Basic Namatoki Poison Pill

**Fundeck, direkt belegt ·** `standard_corp_trq20_a2_1`, 1.0.0, Revised Constructed gültig (Unlimited auch gültig, 1/15 ungültig).

- **Verteilung:** 50 Karten: 7 Agenden (14 %, 20 Punkte), 18 ICE (36 %), 14 Nodes (28 %), 4 Operationen (8 %), 7 Upgrades (14 %). 21/50 Schadenskandidaten einschließlich 4 Fetal AI und 5 Virus Test Site; 4/50 direkte frühe Stopperkandidaten (4 Quandary; in fünf 35,30 % statt 48,74 %); 2 Glacier benötigen zusätzlich je 1 Agendapunkt und sind nur bedingt nutzbar, 9/50 Wirtschaftskandidaten (7 BBS Whispering Campaign, 2 Information Laundering).
- **Plan / Engpass:** 5 Namatoki Plaza und 5 Virus Test Site haben jeweils 68,94 % Fundchance bis Karte zehn; gleichzeitig vorhanden, installiert, finanziert und ausreichend entwickelt sind sie damit nicht. Diese **Grundfassung hat keine Siren**, trotz Erwähnung im allgemeinen Familien-Guide; für diese Liste gilt ausdrücklich die Grundfassungsbeschreibung. [TRQ20-Nachdruck](https://www.arasaka.de/content/articles/trq/ai_advisor/aiadvisor.pdf#page=20) erklärt den langsamen gemeinsamen Aufbau und berichtet begrenzten Casual-Nutzen, nicht Turnierstärke.
- **Messung / Gegenprobe:** Keine aktuelle vergleichbare Messung gefunden; bei einem Spaßdeck zählt die glaubhafte Wahl zwischen Zugriff und Wertung als beabsichtigte Situation, nicht eine hohe Siegquote. Prüffälle bei gleicher installierter Falle: ein Runner mit großer Hand bzw. geringer Hand, ein offen liegendes bzw. geschütztes Zentralfort; Wartezeit, tatsächlich aufgewendete Klicks/Credits und unabhängige Wertungsroute vergleichen. Falls der Runner das vorbereitete Fort vermeidet, ist das fehlende Gelegenheit, nicht automatisch ein Regelproblem.

### 5 · TRQ 25 – The Toughest-Walls Fortress – 1/15

**Zweck offen; Kandidat Fundeck ·** `standard_corp_trq25_p4l_1`, 1.0.0, 1/15 gültig (auch Unlimited und Revised gültig).

- **Verteilung:** 45 Karten: 7 Agenden (15,6 %, 18 Punkte), 13 ICE (28,9 %), 11 Nodes (24,4 %), 11 Operationen (24,4 %), 3 Upgrades (6,7 %). 14/45 Wirtschaftskandidaten; 3/45 unmittelbare frühe Geldkarten Efficiency Experts (30,37 % in fünf), 0/45 direkte frühe Stopperkandidaten ohne Agendapunkt (0 % statt 11,11 %); 1 Glacier benötigt zusätzlich 1 Agendapunkt. Sandstorm ist zweimal vorhanden; seine variable Kostenquote steht ausdrücklich als unbekannt/variabel und wird nicht als fester Rezpreis behandelt.
- **Plan / Engpass:** Drei Data Masons (Rez 1) und drei Superior Net Barriers (Entwicklung 6) haben jeweils 53,88 % Fundchance bis Karte zehn. Die 1/15-Variante ersetzt gegenüber der Unlimited-betitelten Schwester die vierte Superior Net Barriers durch Ice Transmutation; bei 45 Karten sind maximal drei Kopien je kanonischer Regelkarte zulässig. Der Guide empfiehlt unterschiedliche ICE-Typen und Aufschläge, damit ein einzelner Wallbreaker nicht den gesamten Aufbau beantwortet.
- **Messung / Gegenprobe:** Der Zweck ist offen; die Formatvariante allein ist kein Versuch. Historische Quelle TRQ25 S.4 im Katalog; keine ähnliche Messung exakt dieses Hashes gefunden. Mit und ohne gezogene Data Masons sowie bei raschem Wallbreaker dieselbe Fortplanung, echten Rezpreis, erforderliche Zentralabdeckung und verbleibende Wertungscredits vergleichen; keine vierte Kopie stillschweigend hinzufügen, auch nicht bei einer hypothetischen 1/15-Variante.

### 6 · Zoll oder Zunder

**Kartentestdeck, begründeter Vorschlag ·** `standard_corp_zoll_oder_zunder`, 1.2.0, Revised Constructed gültig (Unlimited gültig, 1/15 ungültig).

- **Verteilung:** 45 Karten: 8 Agenden (17,8 %, 18 Punkte), 14 ICE (31,1 %), 8 Nodes (17,8 %), 11 Operationen (24,4 %), 4 Upgrades (8,9 %). 3/45 direkte früh günstige Stopper (The Tollkeeper; 30,37 % unter fünf), 9/45 bedingte Stoppkandidaten; 11/45 frühe Geldkandidaten (4 Security Pays, 4 Field Operations Budget, 3 Incident Log). Mehrfachrollen überschneiden sich, etwa Incident Log als Tagquelle und Wirtschaft; eine Auszahlmöglichkeit ist kein garantierter Ertrag zu Beginn.
- **Plan / Engpass:** Zwei Nemesis-Abwehrzentralen (39,90 % Fundchance bis Karte zehn) ergänzen 3 Identification, Please und 3 Incident Log; Verschleiß nach erfolgreichem Run bereitet den Tag für 4 Field Operations Budget vor. Wenn der Runner Tags sofort entfernt, bleiben geschützte sieben Punkte als Ausweichlinie. Die Set-Praxis sollte 12 hier allein vertretene Kartenarten nicht aus der Liste drängen, ohne ihre echten Einsatzfenster zu prüfen; namentlich **2 Argus**, 2 Sealed Shipment und 3 Hot Wire, deren Gelegenheit bei Auswertung getrennt zählen.
- **Messung / Gegenprobe:** [Referenzfeld 01](deck-lab.md#referenzfeld-01) bindet 1.2.0; auf Build 12363 (`e00566d3c1`), Normal-KI beider Seiten, vollständige Blöcke mit sechs Gegnern ergeben Runner-Siege in 33/36 gegen Zoll, aber 760 eigene Runner-Züge und 58,5 % Runner-Spielfluss. Diese [Messung](deck-performance.md#was-referenzfeld-01-über-die-fünf-kennzahlen-zeigt) betrifft die festgelegten Gegner und Version, nicht die Wirksamkeit jeder Zoll-Karte: kontrollierter erfolgreicher Run mit/ohne Nemesis-Aktivierungsbedingung, Verschleiß/Tag und anschließende tatsächlich bezahlte Budgetwahl protokollieren; Gegenfall Runner entfernt Tag, danach normal werten.

## Runner

### 7 · TRQ 7 – Bozomatic

**Turnierdeck, direkt belegt ·** `standard_runner_trq07_a5_1`, 1.0.0, Unlimited gültig (Revised gültig, 1/15 ungültig).

- **Verteilung:** 50 Karten: 20 Preps (40 %), 30 Programme (60 %); 13/50 Nachschubkandidaten (12 Jack ’n’ Joe und 1 MIT West Tier; 79,43 % Treffer in fünf), 8/50 Zetatech Software Installer als wirtschaftliche Installationsunterstützung. Nur je eine tatsächliche Basiskopie für Wall, Code Gate und Sentry (Wrecking Ball, Wizard’s Book, Forward’s Legacy); der bloße 3/50-Treffer irgendeines Breakers in fünf beträgt 27,60 %.
- **Plan / Engpass:** Fünf Clown, acht Installer, sieben Valu-Pak und fünf Afreet bauen gezielt ein sehr großes Rig, dann sollen drei Viral Pipeline (49,59 % Fundchance in zehn) aus günstigen Runs den Virenplan tragen. Gedruckter Speicherbedarf aller Programmkopien 30 MU ist nicht der reale Bedarf, da Rabatte/Hosting und nicht simultan benötigte Programme gesondert gelten. Setup-Zeit, Verlust von Einzelbreakern und feste Zusatzkosten sind die Engpässe: Wrecking Ball kostet 4 Installation, Forward's Legacy 9 und hat in der Beispielbegegnung keine belegte feste Kostenzahl. [TRQ7](https://www.arasaka.de/content/articles/trq/trq07/article5.html) berichtet historisch den Constructed-Sieg von Dennis Duncan und genau die Anlaufprobleme; heutige Siegquote nicht ableitbar.
- **Messung / Gegenprobe:** Keine aktuelle Messung dieses exakten Deckstands in gelesenen Berichten. Dieselben frühen Draws mit passendem bzw. fehlendem Einzelbreaker gegen einen frühen Agenda-Run und einmal gegen moderates Glacier prüfen; Zeit bis zu erstem finanzierbaren Zugriff, belegte MU und tatsächliche Pipeline-Nutzung messen, nicht nur nominelle Clownstärke.

### 8 · TRQ 11 – Big Dig – modernisierte Fassung

**Experimentaldeck, begründeter Vorschlag; Alternative Turnierdeck ·** `standard_runner_trq11_a3_2`, 1.0.0, Revised Constructed gültig (Unlimited gültig, 1/15 ungültig).

- **Verteilung:** 45 Karten: 12 Preps (26,7 %), 5 Hardware (11,1 %), 2 Programme (4,4 %), 26 Ressourcen (57,8 %). 10/45 Bodyweight Synthetic Blood (73,43 % Treffer unter fünf), 10 Top Runners’ Conference und 2 Loan from Chiba für Wirtschaft, 13 R&D Mole plus Rush Hour ergeben 14/45 zentrale Zugriffskandidaten (86,09 % in fünf). Nur 2 Rent-I-Con sind Breakerkandidaten für alle drei ICE-Typen zugleich: 39,90 % Fundchance bis Karte zehn, 4 MU bei beiden Kopien; keine feste Begegnungskostenquote im Werkzeug.
- **Plan / Engpass:** Die [TRQ11-Analyse](https://arasaka.de/content/articles/trq/trq11/article3.html) und der Guide stimmen über Breaker, Zugriffsmultiplikator und Finanzierung überein. Conference sammelt während des Aufbaus Credits, misc.for-sale und Loan tragen den vorgesehenen Schlusszug, viele Moles und Rush Hour multiplizieren den Zugriff; Mercenary Subcontract eröffnet alternative Deckerschöpfung. Vorzeitiger Einzelrun kann Conferences und den letzten Brecher verbrauchen; frühe Korpwertung und City Surveillance bestrafen das Abwarten.
- **Messung / Gegenprobe:** [Deckleistung](deck-performance.md#spielpausen-im-labor-untersuchen) dokumentiert Referenzserie 02 mit 59 gültigen Partien, davon 7 lange Pausen mit beiden Rent-I-Con im Heap, alle sieben verloren; exakter Build/Steuerung/Hash des Big-Dig-Teilfelds stehen in diesem Abschnitt nicht, deshalb diagnostisches Indiz statt aktuelle Messquote der Liste. Kontrollierte native Gegenprobe mit einem letzten Rent-I-Con und bekanntem vs. nicht bekanntem Ertrag des HQ-Runs: legaler Erhalt der F&E-Route, tatsächliche Rent-I-Con-Alternativen und finanzierter Zugriff prüfen, keine allgemeine KI-Stärke ableiten.

### 9 · Stealth Interface Starter

**Zweck offen; Kandidat Einsteigerdeck; Alternative Allrounddeck ·** `standard_runner_stealth_interface_starter`, 1.0.0, Unlimited gültig (auch Revised und 1/15 gültig).

- **Verteilung:** 45 Karten: 8 Preps (17,8 %), 10 Hardware (22,2 %), 19 Programme (42,2 %), 8 Ressourcen (17,8 %). 14/45 Wirtschaftskandidaten (u. a. 3 Cloak, 1 Newsgroup Filter, 2 Vewy Vewy Quiet); nur 2/45 unmittelbare frühe Geldkarten Livewire’s Contacts (21,21 % in fünf), 3/45 Nachschub, 2/45 Recovery/Suche über The Short Circuit (39,90 % bis zehn). Nominale Coverage Wall/Code Gate/Sentry 2/2/3 verschiedene Einzelexemplare: beispielsweise Pile Driver kostet 1, Codecracker 2, Loony Goon 4; der konkrete Bruch braucht zusätzlich Credits. 5/45 Schadensschutz und 2/45 Tag-Schutz (Fall Guy); nicht als automatisch laufende Prävention rechnen.
- **Plan / Engpass:** Guide erklärt zuerst Credits, Coverage und bezahlbaren Run, danach Interface mit HQ als Alternative; Anfängerziel ist plausibel, aber sieben verschiedene Breaker und restricted Stealth-Credits erzeugen komplexe, nicht beliebig austauschbare Wahl. 20 MU aller Programmkopien gegenüber 4 Start-MU verlangen Auswahl statt Vollinstallation. Seltene Green Knight Surge Buffers (2), Raven Microcyb Eagle/Owl (je 1) können Lernwert stiften, aber nur mit klarem Timing.
- **Messung / Gegenprobe:** Kein exakt gebundener Leistungs-/Neulingsnachweis in gelesenen Quellen. Anfänger-Test mit kurzen vorgegebenen unterschiedlichen ICE-Folgen, Begründbarkeit der Wahl sowie Anzahl vermeidbarer Geld-/MU-Fehler, Erholung nach verlorenem Breaker und erreichter Zugriff; erst menschliche Lernbeobachtung, KI-Test davon getrennt.

### 10 · R&D Express

**Allrounddeck, begründeter Vorschlag ·** `standard_runner_rd_express`, 1.1.0, Unlimited gültig (auch Revised und 1/15 gültig).

- **Verteilung:** 45 Karten: 26 Preps (57,8 %), 7 Hardware (15,6 %), 8 Programme (17,8 %), 4 Ressourcen (8,9 %). 17/45 Wirtschaftskandidaten, 6/45 unmittelbare frühe Geldkandidaten (je 3 Livewire’s Contacts und Stakeout; 52,87 % in fünf), 9/45 Nachschub, 4/45 Suche/Rückholung (3 Temple Microcode Outlet, 1 Gideon’s Pawnshop; 64,86 % in zehn). Nominal je 2 Corrosion, Codecracker und Loony Goon; konkrete Installation 3/2/4 Credits und je 1 MU, Kosten des vereinfachten Stärke-3-/Zwei-Subroutinen-Beispiels 3/3/5 Credits, nicht das reale Fort.
- **Plan / Engpass:** Guide stimmt mit dieser geradlinigen Folge überein: erst bezahlbare Coverage und Suche, dann 3 R&D Interface und 3 Rush Hour auf F&E, zusätzlich 2 HQ Interface und 3 Inside Job für andere Ziele. Drei unterschiedliche Basisbreaker verbrauchen 3 MU; Vewy Vewy Quiet ist zusätzliche Investition, Zetatech Mem Chip schafft Spielraum. Bei tiefer ICE-Staffel ist selbst Multiaccess wertlos, solange der tatsächliche Run nicht finanziert ist; 11/45 zentrale Zugriffskandidaten überschneiden sich mit anderen Rollen.
- **Messung / Gegenprobe:** [Referenzfeld 01](deck-lab.md#referenzfeld-01) bindet 1.1.0, aber die gleichmäßig besetzten Messwerte von Build 12363 und Normal-KI in [Deckleistung](deck-performance.md) geben hier keine isolierte aktuelle Siegquote dieser Liste. Aus dem Guide stammt die KI-Baseline-Absicht, nicht die Eignung der KI. Gegenprobe: je gleiche Startstellung mit blockiertem F&E und geöffnetem HQ bzw. günstiger Remote-Gelegenheit, bei gleichem Creditstand; Kostenbudget, tatsächlich gewählten Tutor und Zielentscheidung getrennt vom späteren Ergebnis prüfen.

### 11 · Gestohlenes Feuer

**Kartentestdeck, begründeter Vorschlag ·** `standard_runner_gestohlenes_feuer`, 1.0.0, Revised Constructed gültig (Unlimited gültig, 1/15 ungültig).

- **Verteilung:** 45 Karten: 21 Preps (46,7 %), 7 Hardware (15,6 %), 10 Programme (22,2 %), 7 Ressourcen (15,6 %). Nominal sieben Breakerkopien pro ICE-Typ sind dieselben 5 Prometheus und 2 Dummy Plug, nicht 21 unabhängige Breaker; ein Dummy Plug beantwortet nur einen Stopp, für 2 Credits plus Selbsttrash, ohne erfundene Vollbegegnungskosten. 16/45 Wirtschaftskandidaten (einschließlich 5 Auszahlreserven Workers’ Fund), 7/45 zentrale Zugriffskandidaten (2 Panorama, 3 Through the Sparks und 2 In This Order), 8/45 Nachschub und 3/45 Speicherstützen, 2/45 Schadensschutz; 5/45 Workers’ Fund, 3/45 For Services Rendered und 2/45 Panorama 2.0 sind konkrete geplante Schlüsselbausteine.
- **Ziehung / Finanzierung:** Für Prometheus aus 45 Karten beträgt bei 3/4/5 Exemplaren die exakte Chance nach zehn zufälligen Karten auf ≥1 Treffer **53,88/64,86/73,43 %**, auf ≥2 **11,95/20,93/30,57 %**; die vierte Kopie bringt damit 10,98 bzw. 8,99, die fünfte 8,57 bzw. 9,64 Prozentpunkte. Starthand: ≥1 30,37/38,66/46,14 % und ≥2 2,89/5,51/8,74 %. [Prometheus-CardSpec MW-R78](../../../packages/cards/src/specs/maintenance-window/mw_r78_prometheus.card-spec.ts) nennt Installation 12 Credits, 3 MU, Startstärke 5, je einen Credit pro Subroutine, +2 Stärke pro Credit, und Verschleiß auf beiden Karten nach vollständigem Brechen. Die fünf Startcredits reichen nicht zur Installation: selbst bei einer Hand mit Workers’ Fund (Installation 0, anschließend bis zu 3 Auszahlungen pro Aktion) und For Services Rendered (7 zahlen, 12 erhalten) wird aus 5 nach Installation+Auszahlung 8, nach For Services Rendered 13, nach bezahlter Prometheus-Installation nur 1 Credit und vier verbrauchte Aktionen. Eine isolierte Stärke-3-/Zwei-Routinen-Begegnung kostet bereits 2 Credits zusätzlich, ein tatsächlicher Run kann mehr verlangen. Panorama kostet zusätzlich 4 Credits und 1 MU, Through the Sparks verlangt 1 unverhinderbaren Net Damage für den HQ/F&E-Mehrfachzugriff.
- **Messung / Gegenprobe:** Keine Messung dieses neuen 1.0.0-Deckstands in den gelesenen Quellen. Für Kartentest zählt ein tatsächlich finanzierter Prometheus-Einsatz und nachvollziehbare Verschleißfolge (sowohl am ICE als auch am Breaker), auch bei späterer Niederlage. Für Turnierzweck wäre dieselbe Liste trotz hoher Fundchance nur dann überzeugend, wenn sie regelmäßig rechtzeitig finanziert Zugriff erzeugt und bei Verlust ausweichen kann. Später gleiche Ziehpositionen für 3/4/5-Kopien-Gegenlisten getrennt von Budget/Gegner variieren, tatsächliche Installations-/Run-Aktionsfolge sowie Verlust/Wiederaufbau messen; nur Modellrechnung in diesem Auftrag. Prometheus steht ausschließlich in dieser Standardliste; seltene Karten nicht einfach durch effizientere Alternativen ersetzen, ohne ihren Testzweck anders sinnvoll abzudecken.

### 12 · Umweg übers Archiv

**Kartentestdeck, begründeter Vorschlag ·** `standard_runner_umweg_uebers_archiv`, 1.2.0, Revised Constructed gültig (Unlimited gültig, 1/15 ungültig).

- **Verteilung:** 45 Karten: 9 Preps (20 %), 7 Hardware (15,6 %), 16 Programme (35,6 %), 13 Ressourcen (28,9 %); 10/45 Breakerkandidaten (3 Crowbar, je 2 Tuning Fork/Bodyguard und 3 Dummy Plug), nominell 6/5/5 Wall/Code Gate/Sentry. 16/45 Wirtschaftskandidaten (4 davon Auszahlreserven), 9/45 Nachschub, 5/45 Speicherstützen (3 Aster B-3, 2 Kestrel M-2), nominell 19 MU aller Programmkopien. Crowbar/Tuning Fork kosten je 3 Installation, Bodyguard 5, das feste Stärke-3-/Zwei-Routinen-Beispiel kostet 4/3/4 Credits.
- **Plan / Engpass:** Guide fordert zuerst günstige Archiv-Erfolge: 2 Ghost Town (9 Credits Installation, Fundchance 39,90 % in zehn) sammelt Marker für spätere Umgehung; 3 Recovery Thread (1 Credit) holt Programm für nächste Züge, und 2 Three Bridges belohnt das Wechseln von Zentralen. Speicher, Credits und ein erreichbares Archiv müssen vor dieser Folge tatsächlich vorhanden sein; bei teurem Archiv echte alternative Zentralangriffe. Seltene Ghost Town, Recovery Thread, Magpie und Three Bridges sind für diese Set-Kuration wichtig und nicht bloß wegen niedriger Gesamtwirkung auszubauen.
- **Messung / Gegenprobe:** [Deckleistung](deck-performance.md#was-die-bisherigen-vergleiche-zeigen) bindet 47 vergleichbare Partienpaare Version 1.2.0 aus PR46 und Wiederholung `b59b224ba6`: Startmedian Zug 3 gleich, 7→2 Partien ohne Start, 58,0→72,2 % Spielfluss, 13→21 Siege. Das sind zwei Softwarestände, keine isolierte Wirkung des Deckbaus; Referenzfeld 01 ist ebenfalls an diese Version gebunden. Gegenprobe mit identischen Ziehpositionen und billigem vs. geschützt-teurem Archiv: erst Markergewinn, tatsächlich gezielter Umgehungs-Run und bezahlte Breaker-/MU-Voraussetzung beobachten; dann verbrauchte Karten/Marker und Replay vergleichen, KI-Wahl getrennt ausweisen.

## Gegenprobe der Methode und Konsequenzen

- **Nominale Coverage überschätzt den Spielplan.** Würde man beim Gestohlenen Feuer lediglich 7 Kandidaten je ICE-Typ zählen, würde derselbe Prometheus mehrfach als unabhängige Coverage zählen und die Startfinanzierung verschüttet. Deshalb sind Rolleneinträge und deren Überlappungen sichtbar, jeder Breaker mit eigenem gedrucktem Installationspreis und MU, eine explizit vereinfachte Begegnungskostenprobe (oder unbekannt/bedingt) getrennt vom ungekürzten legalen Kostenpfad. Die Rechnung ist bewusst eine notwendige, keine hinreichende Voraussetzung. Die oben vollständig gerechnete Vorfinanzierungs-Gegenprobe zeigt die verbleibende Lücke zwischen Fund und Run ohne Simulation. In der vertieften Ausgabe wird zusätzlicher Selbsttrash und die einmalige Bruchquote getrennt angezeigt.
- **Konkrete Schwachstelle der ersten Methode:** Die erste Rollenprojektion übersah Line Nine (Auftragstakt hatte fälschlich 0 Wertungsunterstützer), Workers’ Fund (fehlte als Wirtschaft), Panorama und Through the Sparks (fälschlich Remote-Druck statt zentraler Mehrfachzugriff). Eine allgemeine, anhand strukturierter CardSpecs statt einzelner Karten-IDs aufgeweitete Regel erkennt jetzt 5 Line Nine, 5 Auszahlreserven Workers’ Fund und die 7 zentralen Zugriffskandidaten in Gestohlenes Feuer (zuvor nur 2). Die bereits vorhandene Legacy-Gewichtung und HTML-Ausgabe bleiben kompatibel; die neue Detailanalyse besitzt bewusst keine dritte Gesamtnote. Die gezielten Regressionen der Werkzeugänderung sind im separaten Prüfnachweis enthalten.
- **Deckzweck verändert Bewertung:** Gestohlenes Feuer mit einem erfolgreichen, überprüfbaren Verschleiß-Einsatz kann seinen Kartentestzweck schon erfüllen. Unter Turnierfragestellung muss derselbe Vorgang rechtzeitig wiederholt mit Siegchancen gegen unterschiedliche Gegnertypen verbunden werden. Umgekehrt beweist ein Sieg ohne Prometheus nicht, dass die Karte gut getestet wurde.
- **Anteile sind keine Schablone.** Weniger Agenda-Kopien bei gleicher Punktzahl senken die unmittelbare Exposition (ASD 8/45 vs. Auftragstakt 12/45 bei je 18 Punkten), erhöhen aber möglicherweise die Abhängigkeit von pünktlichem Ziehen. Ein Fundeck mit 21/50 Schadenskandidaten kann seinen seltenen Bluff erreichen, ohne zum Turnierdeck zu werden. Einsteigerspiel verlangt verständliche, finanzierbare Ausweichlinien (Stealth Starter), Allroundspiel alternative Ziele und Erholung (R&D Express). Experimental- und Kartentestlisten benötigen dagegen hinreichend viele gezielt erreichbare Schlüsselereignisse, nicht eine universelle Mindestanzahl ICE, Breaker oder Economy. Vorschläge zu Anteilen sind ohne geeignete Vergleichsreihen Hypothesen.
- **Beleggrenzen:** Listenspezifische Validergebnisse, Ziehchancen und gedruckte Kosten sind reproduzierbar; Timing, Ausführung, unbekannte/variable Kosten (z. B. Sandstorm), Spielspaß und Lerneffekt brauchen eine separate Prüfung. Kein Spiel wurde für diesen Auftrag neu gestartet; keine Deckliste, Regel, Engine, KI oder UI wurde verändert. Der Zugriff auf lokale private Spielergebnisse war nicht Voraussetzung; zitierte Teilbefunde entstammen ausschließlich den gebundenen Repository-Dokumenten bzw. ausgewiesenen Originalquellen. Menschliche Ergebnisse sind nicht mit KI-Selbstspiel gleichgesetzt.

## Reproduktion der zwölf Profile

Vom Repo-Root auf der genannten Basis mit dem geprüften Patch:

```sh
node --import tsx scripts/score-standard-decks.ts /tmp/deckbau-scoring.html --details-json /tmp/deckbau-details.json --draw-counts=5,10,15
node --input-type=module - > /tmp/deckbau-twelve-profiles.json <<'JS'
import fs from 'node:fs';
const ids = [
  "standard_corp_trq10_a3_1",
  "standard_corp_modellcup_auftragstakt",
  "standard_corp_ivory_bastion",
  "standard_corp_trq20_a2_1",
  "standard_corp_trq25_p4l_1",
  "standard_corp_zoll_oder_zunder",
  "standard_runner_trq07_a5_1",
  "standard_runner_trq11_a3_2",
  "standard_runner_stealth_interface_starter",
  "standard_runner_rd_express",
  "standard_runner_gestohlenes_feuer",
  "standard_runner_umweg_uebers_archiv"
];
const report = JSON.parse(fs.readFileSync('/tmp/deckbau-details.json','utf8'));
const chosen = ids.map(id => {
  const entries = report.profiles.filter(p => p.deck.id === id);
  if (entries.length !== 1) throw Error('Deckbindung: ' + id);
  return entries[0];
});
console.log(JSON.stringify({ ...report, profiles: chosen }, null, 2));
JS
```

Der vollständige JSON-Bericht bietet alle Rollen-Kartenbeiträge, Nenner, gedruckte Kostenstufen (Installation, Play, Rez, Advancement) und Starthand-/weitere Ziehwerte; diese Lesefassung fasst nur die zweckrelevanten Unterschiede zusammen. Aus dieser Stichprobe wird keine Reihenfolge der 139 Decks erzeugt.

## N1 technische Kontrollpunkte außerhalb der zwölf Profile

Sieben Runnerdecks im bevorzugten Unlimited enthalten acht wiederholte
Scaldan-/Viral-Pipeline-Fälle, deren Einzigartigkeitsprüfung nur für Revised
Constructed greift. Formatübergreifende Einzigartigkeit (z. B. Front Money)
bleibt in beiden Formaten aktiv; gleichzeitige Nutzung ist getrennt von
Decklegalität. Werkstatt am Nebengleis: One Hand Clapping benötigt in der
Stärke-3-/Zwei-Subroutinen-Illustration je Familie 4 Tarncredits; der eigene
3er-Vorrat allein genügt nicht. Schlagzeilenjäger: Redirector benötigt 5 / 5 /
7 Tarncredits (Wall / Code Gate / Sentry); gleiche Menge normale Credits
ist kein Ersatz. Erlaubte Quellen, Zeitpunkt, verbleibende Kapazität und
tatsächliche ICE-Eigenschaften bleiben Voraussetzungen. Keine neue Partie.
