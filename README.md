# Fútbol Familia GG
Fútbol arcade de pixel art para jugar en familia, con el espíritu de los Nekketsu de la NES: seis contra seis visto desde arriba, formaciones, clima, cuatro reinos con sus trampas, poderes que se devuelven, golpes que se esquivan con un salto y una Gran Copa. Se juega con teclado, mando o pantalla táctil, de a uno o de a dos.

- Jugar en desarrollo: `npm install && npm run dev`
- Pruebas: `npm test`
- Construir: `npm run build` (la carpeta `dist/` es el juego completo, súbela a cualquier hosting estático)
- Zip con lanzadores para la compu: `bash tools/pack.sh`

Los jugadores nuevos están dibujados píxel a píxel en código para este juego. Los de antes siguen en Ajustes: son los atletas del Nekketsu Olympic GG, armados con PixelForja a partir del Universal LPC Spritesheet Character Generator (créditos pieza por pieza en `public/assets/nes/CREDITOS.txt`, licencias CC-BY-SA 3.0, GPL 3.0, OGA-BY 3.0, CC-BY 3.0 y CC0). Paisajes generados con IA y procesados a 16 bits. Música y sonidos sintetizados en el navegador. Ver `docs/LICENSES.md`.
