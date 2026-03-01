# ArbScan — Cursor + GitHub + Railway ohjeet

## Vaihe 1: Lataa tiedostot

Lataa nämä tiedostot (saat ne chat-ikkunasta):
- `arbitrage-finder.html` → fronttend
- `arbscan-backend/` kansio → backend

---

## Vaihe 2: Avaa Cursor

1. Lataa Cursor: **cursor.com** (ilmainen)
2. Avaa Cursor
3. **File → Open Folder** → luo uusi kansio esim. `arbscan` työpöydälle
4. Kopioi ladattu `arbscan-backend` kansion **sisältö** sinne

Kansiorakenteen pitää näyttää tältä Cursorissa:
```
arbscan/
  src/
    index.js
  package.json
  railway.toml
  .gitignore
  .env.example
```

---

## Vaihe 3: Push GitHubiin Cursorista

Avaa Cursorin terminaali: **Terminal → New Terminal**

Kopioi ja aja nämä komennot yksi kerrallaan:

```bash
git init
git add .
git commit -m "Initial ArbScan backend"
git branch -M main
git remote add origin https://github.com/SINUN-KÄYTTÄJÄNIMI/arbscan-backend.git
git push -u origin main
```

⚠️ Vaihda `SINUN-KÄYTTÄJÄNIMI` omaan GitHub-käyttäjänimeesi!

---

## Vaihe 4: Deploy Railwayhin

1. Mene **railway.app**
2. **New Project → Deploy from GitHub repo**
3. Valitse `arbscan-backend`
4. Odota ~2 min että deploy valmistuu ✅
5. Mene **Settings → Networking → Generate Domain**
6. Kopioi URL: `https://arbscan-backend-xxxx.up.railway.app`

---

## Vaihe 5: Testaa backend toimii

Avaa selaimessa:
```
https://sinun-railway-url.up.railway.app/
```

Pitäisi näyttää:
```json
{"status":"ok","service":"ArbScan Backend","version":"1.0.0"}
```

---

## Vaihe 6: Konfiguroi frontend

1. Avaa `arbitrage-finder.html` selaimessa (tuplaklikkaa tiedostoa)
2. Klikkaa **⚙ API-avain**
3. Syötä Railway URL: `https://sinun-railway-url.up.railway.app`
4. Syötä The Odds API -avain (the-odds-api.com → dashboard)
5. **Tallenna & Hae** → arbitraasit alkavat latautumaan! 🎉

---

## Claude Cursorissa

Cursorissa on sisäänrakennettu AI-assistentti joka käyttää Claude-mallia.

- Paina **Ctrl+L** (tai Cmd+L Mac) → avaa AI-chat
- Paina **Ctrl+K** → muokkaa koodia suoraan
- Voit kysyä suoraan: *"Lisää automaattinen päivitys joka 60 sekuntia"*

Se ei ole täysin sama kuin Claude Code (Anthropicin oma työkalu), mutta toimii erittäin hyvin koodin muokkaamiseen.

---

## Ongelmatilanteet

**Railway build epäonnistuu?**
→ Tarkista että `package.json` on olemassa juurikansiossa

**CORS-virhe frontendissä?**
→ Tarkista Railway URL — ei kauttaviivaa lopussa

**"apiKey puuttuu" virhe?**
→ API-avain ei tallentunut — avaa ⚙ uudelleen ja tallenna
