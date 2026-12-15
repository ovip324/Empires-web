# Empires & Allies Web — Fase 1 (Isla Isométrica Móvil)

Base modular en HTML5 Canvas 2.5D inspirada en *Empires & Allies* con controles táctiles estilo *Clash of Clans*, lista para desplegar en **GitHub Pages** y posteriormente empaquetar como **APK** con Capacitor.

## Qué incluye esta Fase 1
- **Mapa isométrico 2.5D (24x24)** con tierra firme, playa, mar costero (construible naval) y mar profundo animado.
- **Cámara táctil nativa:** arrastre con 1 dedo con inercia, *pinch-to-zoom* con 2 dedos y soporte para mouse/rueda en PC.
- **Construcción y reubicación libre:** coloca y mueve edificios de 1x1, 2x2 y 3x3 en tierra o costa con vista previa verde/roja y confirmación táctil.
- **Unidades físicas en tu isla:** entrena Infantería, Tanques, Artillería, Cazas, Bombarderos, Destructores, Submarinos y Titanes Coloso; cada unidad aparece físicamente en tierra o mar y puedes moverla libremente.
- **Economía en tiempo real + guardado automático:** producción por temporizadores, progreso offline en `localStorage` y configuración editable en `data/buildings.json` y `data/units.json`.
- **Lista para PWA:** incluye `manifest.json` y `sw.js` para instalarla en Android en pantalla completa horizontal.

## Cómo publicarlo en GitHub Pages (en 2 minutos)
1. Crea un repositorio nuevo en GitHub (por ejemplo `empires-web`).
2. Sube el contenido de esta carpeta a la rama `main` (asegúrate de que `index.html` quede en la raíz del repositorio).
3. En GitHub entra a **Settings → Pages**.
4. En **Source**, selecciona **Deploy from a branch**, elige la rama `main` y la carpeta `/ (root)`, y haz clic en **Save**.
5. En ~1 minuto tu juego estará en vivo en `https://TU-USUARIO.github.io/empires-web/`. Ábrelo en tu celular y pulsa **Agregar a pantalla de inicio** para jugarlo en pantalla completa.

## Próxima Fase 2
- Escena de combate táctico **5 vs. 5** por turnos usando las unidades desplegadas en tu isla.
- Ventajas por subclase, barra de súper poderes y bajas/reparaciones reales.
- Mapa de campaña contra la Alianza Oscura e invasiones directas sobre tus edificios.
