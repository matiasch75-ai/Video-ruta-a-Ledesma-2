# Video ruta Ledesma

Animación del viaje Río Cuarto → Libertador Gral. San Martín (25/12) renderizada a MP4 con GitHub Actions.

## Cómo generar el video desde el celular

1. Abrí este repositorio en la app de GitHub.
2. **Actions → Renderizar video → Run workflow**.
3. Elegí formato (vertical, horizontal o ambos) y duración (30, 45 o 60 s) y confirmá.
4. Esperá el tilde verde (5 a 15 minutos).
5. Entrá a **Releases → Video ruta Ledesma** y descargá el `.mp4`.

## Archivos

- `index.html`: la animación (trazado de Mapbox, avisos, estaciones, horarios).
- `render.mjs`: abre la animación en Chromium sin pantalla, captura cada cuadro y arma el MP4 con ffmpeg.
- `.github/workflows/render.yml`: el flujo que se ejecuta con "Run workflow".

Horarios estimados con Mapbox (16 h 9 min de manejo + paradas). Estaciones según Ruta0; confirmar horarios del 25/12.
