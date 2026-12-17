# Gleichnamige ICE bis zum Zugende derezzen

Der CardSpec-Vertrag `temporarily_derez_rezzed_ice_by_title` verlangt einen
erfolgreichen Run auf HQ in diesem Runnerzug und bindet im Spielangebot ein
aktuell gerezztes, installiertes ICE. Der Preis besteht aus den gedruckten
Prep-Kosten und dem einmalig vom Runner bezahlten Rezkostenangebot des Ziels.
Die Engine revalidiert Preis, Slot, Seite und Ausführung vor der Zahlung.

Nur tatsächlich gerezzte, installierte Karten mit dem gleichen kanonischen
Eigennamen werden derezzt. Die Engine bindet die einzelnen öffentlichen ICE
bis zum Ende dieses Zuges. Nicht gerezzte Kopien, bloße temporäre Begegnungen
und ICE anderer Titel sind keine Wirkungsempfänger. Ein ICE, das seine
Installation verlässt, verliert diese Bindung.

Am Ende des Runnerzuges gibt es für jedes noch vorhandene, zulässige gebundene
ICE eine eigene Korp-Auswahl. Die gemeinsame Rez-Laufzeit führt die gewählte
kostenfreie Variante ohne Runfortsetzung aus; ohne zulässige, kostenfreie
Variante wird kein Bezahlangebot daraus gemacht. Der Rezzustand bleibt beim
Ablehnen unverändert. Die Zugfortsetzung erfolgt erst nach allen Angeboten.

Die Korp-Verteidigungsplanung bindet ihre Wahl an das aktuelle kostenfreie
Angebot. Die Runner-Planung bewertet nach der tatsächlichen Zahlung nur eine
noch in diesem Zug erreichbare Folge, keine permanente Entfernung. Die
öffentliche Darstellung verwendet Quell-/Zieldefinition sowie Fort und
ICE-Position, keine unbekannte Kopie.
