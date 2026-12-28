# FacelaBingo

Calculadora de premios y tablero de bingo para iPhone. HTML, CSS y JavaScript, sin dependencias ni servidor.

## Publicar una versión nueva

1. Cambia los archivos.
2. **Sube el número de `VERSION` en `sw.js`** (`1.0.0` → `1.0.1`). Sin esto, los iPhone que ya la tienen no verán los cambios.
3. Súbelo a GitHub. Al abrir la app aparecerá «Hay una versión nueva» con el botón Actualizar.

Si añades un archivo, inclúyelo también en la lista `ARCHIVOS` de `sw.js`.

## Redondeo

Todo se calcula en céntimos enteros. Cada parte se redondea hacia abajo y los céntimos que sobran van siempre al bingo.

Pruebas: `node --test tests/*.mjs`

Tipografía: Syncopate (licencia Apache 2.0, en `fonts/`).
