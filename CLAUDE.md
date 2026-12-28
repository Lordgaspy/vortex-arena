# Reglas del proyecto

Instrucciones para trabajar en este repositorio (personas y asistentes de IA).

## Alcance
- **Java 21 congelado.** No se toca `src/`, `test/*.java` ni `tools/` salvo para corregir un fallo
  que rompa la CI. Es el motor original y la referencia.
- **Todo lo nuevo, solo en la web:** `docs/index.html` + módulos ES en `docs/js/`, sin bundler ni
  dependencias en el juego. Tests en `test/web/` con `node --test`.
- **Dos excepciones: PeerJS** para el modo online **y three.js** para la versión 3D (beta). PeerJS va copiado tal cual de npm en `docs/vendor/`
  con la versión en el nombre y su licencia, y se carga solo al entrar en el online (nada de CDN).
  Ver [docs/MULTIJUGADOR.md](docs/MULTIJUGADOR.md). three.js sigue las mismas reglas y solo lo carga
  `docs/3d.html`: el juego 2D no lo descarga.
- **Versión 3D:** `docs/3d.html` + `docs/3d/`. Solo dibuja y lee mandos: la física, la IA y las reglas
  son las de `docs/js/`. Si cambia el importmap de `3d.html`, hay que recalcular su hash en la CSP.
- La web debe seguir funcionando en GitHub Pages: rutas relativas y nada que necesite servidor.

## Forma de trabajar
- **Un PR por paso** de [ROADMAP.md](ROADMAP.md), enlazando su Issue. No se empieza el siguiente
  paso hasta que el anterior esté en `main` y haya OK explícito.
- **No mergear.** Se abre el PR y lo revisa y mergea Lordgaspy.
- **Commits convencionales en español** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `ci:`,
  `chore:`), sin líneas de autoría de IA (ni `Co-Authored-By` ni `Claude-Session`).
- **Cierre de cada paso:** tests Java (`./test.sh`) y JS (`node --test test/web/*.test.mjs`) en
  verde, CI en verde, y PR con resumen, lo hecho, lo pendiente y los riesgos.

## Comprobaciones útiles
- Web en local: `python3 -m http.server -d docs` → http://localhost:8000 (los módulos ES no
  cargan con `file://`).
- Para demostrar que un refactor no cambia el comportamiento: misma partida con `Math.random`
  sembrado y `requestAnimationFrame` controlado en Playwright, comparando capturas del canvas.
