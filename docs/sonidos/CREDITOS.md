# Sonidos: origen y licencia

Todas las grabaciones de esta carpeta son de **Kenney** ([kenney.nl](https://kenney.nl)) y tienen
licencia **CC0 1.0** (dominio público): se pueden usar, modificar y vender sin pagar ni citar.
Aun así se cita, porque es lo correcto y deja claro de dónde sale cada archivo.

- Licencia: <https://creativecommons.org/publicdomain/zero/1.0/>
- Copia usada: [series-ai/jam-ready-assets](https://github.com/series-ai/jam-ready-assets), que
  guarda cada pack sin tocar junto a su `License.txt` original de Kenney.

Los archivos se han pasado a MP3 mono de 80 kbps con `ffmpeg` (MP3 lo decodifican todos los
navegadores, también Safari en iPhone) y algunos son la mezcla de dos grabaciones.

| Archivo | Sonido en el juego | Grabación original (pack de Kenney) |
| --- | --- | --- |
| `choque-1.mp3` … `choque-5.mp3` | Choque entre peonzas | `impactMetal_light_000` … `_004` (Impact Sounds) |
| `choque-fuerte-1.mp3` … `choque-fuerte-5.mp3` | Choque fuerte | `impactMetal_medium_000` … `_004` (Impact Sounds) |
| `critico.mp3` | Golpe crítico | `impactMetal_heavy_001` + `impactBell_heavy_003` (Impact Sounds) |
| `pared-1.mp3` … `pared-3.mp3` | Roce con el borde del estadio | `impactGeneric_light_000`, `_002`, `_004` (Impact Sounds) |
| `expulsion.mp3` | Expulsión | `woosh2` (Foley Sounds) + `impactPunch_heavy_000` (Impact Sounds) |
| `estallido.mp3` | Estallido | `explosionCrunch_000` (Sci-Fi Sounds) + `impactMetal_heavy_001` (Impact Sounds) |
| `embestida.mp3` | Habilidad Embestida (Ataque) | `woosh3` + `swordMetal4` (Foley Sounds) |
| `escudo.mp3` | Habilidad Escudo (Defensa) | `forceField_000` (Sci-Fi Sounds) |
| `lanzar.mp3` | Lanzamiento | `woosh1` + `swordMetal5` (Foley Sounds) |
| `ui.mp3` | Botones y menús | `click_001` (Interface Sounds) |

Siguen sintetizados en `docs/js/audio.js` (sin archivo): el giro de las peonzas (ruido filtrado
según las RPM), la cuenta atrás, Renacer y los jingles de punto, fallo, victoria y derrota.

**Antes de añadir un sonido nuevo:** que sea CC0 o de dominio público y apuntarlo en esta tabla.
Nada de CC-BY-NC ("no comercial") ni de sonidos sin licencia clara.
