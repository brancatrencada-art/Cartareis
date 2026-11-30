# ⭐ Cartes als Reis

Web familiar per escriure la carta als Reis d'Orient, veure què demanen els altres i marcar «Jo ho regalo» perquè ningú no repeteixi regals.

- Cada carta s'adreça a Melcior, Gaspar, Baltasar o als tres.
- Les reserves dels regals de la teva pròpia carta queden amagades: sorpresa!
- Desert animat amb caravana de camells, el tió (pica'l i caga regals), el caganer i altres sorpreses.
- No cal cap compte per fer-la servir.

## Com funciona

| Part | On és |
|---|---|
| Pàgina web (`index.html`) | GitHub Pages |
| Servidor (`Code.gs`) | Google Apps Script, enganxat a un full de Google |
| Dades | Pestanyes `Cartes` i `Regals` del full de Google |

La pàgina crida el servidor amb `fetch` (POST amb JSON `{fn, args}`). Si `API_URL` és buida, la web funciona en **mode de prova** amb cartes d'exemple.

## Posar-la en marxa

Mira [INSTRUCCIONS.txt](INSTRUCCIONS.txt).
