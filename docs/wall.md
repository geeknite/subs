# Mur client (admin#405)

Mur anti-adblock **nomes client** (`../wall`, `standalone.js`). Orientatiu: no protegeix dades i es pot
desactivar des del navegador. Mai elimina contingut. Ara mateix **esta apagat**: els HTML porten
`gn-ads.js` i `gn-paywall.js`.

## Activar (ordre exacta, des de `subs/`)

```sh
GN_WALL=1 node scripts/wall.mjs          # PowerShell: $env:GN_WALL='1'; node scripts/wall.mjs
node --check app.js && node --check i18n.js && node scripts/notify-indexnow.js --dry-run
git add gn-wall index.html legal.html privacy.html
git commit -m "feat: enable client wall (admin#405)"
```

`node --test test/wall.test.mjs` valida l'script sobre una copia temporal; **corre'l ABANS d'activar**: despres d'activar,
el tercer test (pagines committejades = estat apagat) fallara a proposit i s'ha d'actualitzar/retirar.

El script copia `standalone.js`, `popup.js`, `detect.js`, `strings.js` a `gn-wall/` i, als 3 HTML, treu
`gn-ads.js` i `gn-paywall.js` i afegeix `#gn-wall-config` + `<script type="module" src="gn-wall/standalone.js">`.
El mur demana la sessio a `https://www.geeknite.com/api/session` i nomes despres injecta l'etiqueta d'AdSense
(`ca-pub-2992269112655291`, de `ads.txt`). Legal i privacitat no tenen pop-up. `gn-analytics.js` no es toca.
Sense `GN_WALL=1` l'script no fa res. Push i deploy: ho fa `GeekNite-PushBatch`.

## Revertir

```sh
git revert <hash-del-commit-d-activacio>
```

## Limits

- **`prices.json` es un cataleg public** (es llegeix amb un `fetch` directe): un mur de client NO el protegeix.
  No s'hi ha posat res; no es considera confidencial.
- No s'envien dades personals: la peticio de sessio porta nomes la cookie de `geeknite.com` (`credentials: include`).
