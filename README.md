# Grimoire – Blood on the Clocktower (Trouble Brewing)

Tablet-optimiertes Erzähler-Grimoire, gebaut mit **Vue 3** und **Vuetify 3**.
Kein Build-Schritt nötig: Vue, Vuetify und die Material Design Icons liegen in `vendor/`,
die App läuft damit komplett offline.

## Starten

```bash
cd app
python3 -m http.server 8000 --bind 0.0.0.0
```

- Am Mac: http://localhost:8000
- Am Tablet (gleiches WLAN): `http://<IP-des-Macs>:8000` und über „Zum Home-Bildschirm“ als App ablegen.

Der Service Worker (Offline-Cache) funktioniert nur über `https://` oder `localhost`.
Für echten Offline-Betrieb auf dem Tablet den Ordner `app/` auf einem HTTPS-Host ablegen
(z. B. GitHub Pages, Netlify).

Der Spielstand wird automatisch im Browser gespeichert (`localStorage`).

## Funktionen

- **Aufbau:** Spieler und Sitzordnung, Charakterauswahl mit Verteilungstabelle (5–15 Spieler),
  Baron (+2 Außenseiter), Säufer mit „glaubt zu sein“, die drei Vorschläge aus dem Regelbuch,
  Zufallsauswahl, zufällige Verteilung und „Rollen einzeln zeigen“ (Tablet wird herumgereicht).
- **Grimoire:** Token im Kreis, Erinnerungsmarker zur Kreismitte hin, Leichentuch, Geisterstimme,
  Vergiftungs-Anzeige. Antippen öffnet den Spieler-Dialog (Tod, Charakter, Marker, Platz, Notizen).
- **Nacht:** Schritte in der Reihenfolge des Nachtbogens (erste und weitere Nächte), Schergen- und
  Dämonen-Info samt Bluffs, Hinweise auf die wahre Information (Chef, Empath, Wahrsager …),
  Marker per Antippen im Grimoire setzen, Imp-Angriff mit Prüfung von Mönch, Soldat und Bürgermeister,
  Selbsttötung des Imps und Scarlet Woman.
- **Tag:** Nominierungen (Regeln für einmal pro Tag), Abstimmungsdialog in Sitzreihenfolge mit
  Geisterstimmen, Block-/Gleichstand-Logik, Hinrichtung, Virgin, Slayer und Saint.
- **Siegbedingungen:** Dämon tot, Saint hingerichtet, 2 Spieler übrig, Mayor. Die App schlägt das
  Spielende vor, entscheiden muss der Erzähler.
- **Für Spieler zeigen:** Vollbild-Infotoken („Du bist“, „Das ist der Dämon“, Bluffs, Zahlen, Ja/Nein).
- **Spion-Ansicht** ohne Erzähler-Hilfen, **Grimoire verbergen**, **Rückgängig**, Almanach, Regeln, Protokoll.
- **Sprache Deutsch / Englisch** (Titelleiste, „DE/EN“). Umschalten geht jederzeit, auch mitten im Spiel. Auf Deutsch werden eigene Rollennamen verwendet (z. B. Kannibale, Häuptling, Seherin), Außenseiter heißen „Fremde“; die Zuordnung steht in `NAMES_DE` in `js/data.js`.

## Struktur

```
app/
  index.html            Einstieg
  css/app.css           Layout (Querformat: Grimoire + Seitenleiste, Hochformat: untereinander)
  js/messages.js        Wörterbücher der Oberfläche (de/en) und Regel-Kurzreferenz
  js/i18n.js            Sprachwahl: t('schlüssel'), L({ de, en })
  js/data.js            Charaktere (zweisprachig), Nachtreihenfolge, Verteilungstabelle, Vorschläge
  js/store.js           Spielzustand und Regeln
  js/components/*.js    Vue-Komponenten
  js/app.js             App-Shell und Vuetify-Theme
  vendor/               Vue, Vuetify, MDI-Icons (lokal)
  sw.js, manifest.webmanifest, icon.svg   PWA
```
