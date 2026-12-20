# subs (subs.geeknite.com)

Calculadora de costos de subscripcions: web estatica (HTML + CSS + `app.js` sense framework), 7 idiomes
que es canvien al client sobre una sola URL. Sense build ni dependencies: GitHub Pages serveix
el que hi ha committejat. Per veure-la, obre `index.html` o serveix l'arrel amb qualsevol
servidor estatic.

Porta: `node --check app.js && node scripts/notify-indexnow.js --dry-run`

(No hi ha package.json ni tests. La porta comprova la sintaxi de `app.js` i que `sitemap.xml`
es parseja i llista les URLs; el dry-run no envia res.)

## Fitxers

- `index.html`, `legal.html`, `privacy.html`, `styles.css`, `app.js`: el lloc.
- `sitemap.xml` (nomes la pagina de l'app, no privacy/legal), `robots.txt`, `llms.txt`, `ads.txt`.
- `scripts/notify-indexnow.js` + `.github/workflows/indexnow.yml` (nomes `workflow_dispatch`; l'enviament
  diari el fa la tasca del PC GeekNite-IndexNow).

## No tocar

- `ad06e02d-ed1e-487e-83da-bac2af1c5a28.txt`: clau IndexNow publica; el nom i el contingut han de coincidir
  amb `KEY` a `scripts/notify-indexnow.js`.
- `CNAME` (domini) i `ads.txt` (AdSense): nomes els canvia en Ferran.
- `og-image.png` / `og-image.svg`: imatge social; no els reescriguis sense motiu.
- Nomes l'angles s'indexa (README): no afegeixis URLs per idioma al sitemap.
- No facis push: ho fa `GeekNite-PushBatch`.
