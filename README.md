# Muestreo y orden de salida del espárrago

Prototipo de trazabilidad de lotes de espárrago, de la **recepción** a la **venta final**. Cada lote se escanea con código de barras al recibirlo, al moverlo a cámara o a exhibición, al venderlo y al registrar merma. Con eso el sistema calcula la vida útil que le queda a cada lote y arma el **orden de salida**: qué vender primero para evitar el deterioro.

**Abrir la aplicación:** https://jorgfernvi.github.io/trazabilidad-esparrago/

## Qué hace

Pensada para usarse en el celular, en campo, desde que el comerciante recibe el lote.

- **Muestrear** (asistente de 4 pasos): 1) escanear el lote con la cámara, un lector USB o escribiendo el código, o crear un «lote nuevo sin etiqueta»; 2) elegir qué pasa con el lote (solo muestra, cámara de frío, exhibición, venta o merma); 3) registrar temperatura, turiones evaluados y defectos con botones + y −; la calidad (Buena, Regular, Mala) se calcula sola; 4) revisar y guardar.
- La primera vez que se escanea un lote es su **recepción**: lugar o comerciante, proveedor, producto, kg, jabas y, si se sabe, fecha de cosecha.
- **Lotes:** orden de salida según la vida útil que le queda a cada lote, con su historial de muestras y movimientos.
- **Reportes:** indicadores, defectos más frecuentes, merma por motivo, registro y exportación a Excel.
- **Ajustes:** conexión con Google Sheets, productos, etiquetas con código de barras (PDF A4), límites de calidad y temperaturas.
- **Sin señal en campo:** los registros se guardan en el celular y se envían a la hoja al volver la conexión.

## Cómo se calcula la vida restante

| Factor | Regla inicial (ajustable en la página) |
|---|---|
| Vida inicial | Días de vida en frío del producto, contados desde la recepción (12 para el verde). Si se conoce la cosecha, se usa «vida desde cosecha» menos los días ya pasados. |
| Calidad (de la última muestra) | Menos de 10 % de turiones con defecto = Buena (100 %); de 10 % a menos de 25 % = Regular (70 %); 25 % o más = Mala (40 %) |
| Temperatura | Hasta 4 °C: ×1 · de 4 a 10 °C: ×2,5 · más de 10 °C: ×5 |
| Estado | ≤ 1 día: Vender hoy · ≤ 3 días: Vender primero · ≤ 0: Revisar calidad |

Son supuestos de partida, no datos medidos: se calibran durante el piloto.

## Datos compartidos con Google Sheets

La app guarda los lotes en la hoja de Google Sheets **Trazabilidad espárrago — datos** (pestañas Lotes, Movimientos, Productos, Etiquetas y Config). Todos los equipos conectados a la hoja ven los mismos lotes: la app guarda cada escaneo en 1 o 2 segundos y revisa cambios cada 6 segundos.

Para conectarla, una sola vez:

1. Abre la hoja → **Extensiones → Apps Script**.
2. Borra lo que haya y pega el contenido de [`apps-script/Codigo.gs`](apps-script/Codigo.gs). Si ya lo tenías, reemplázalo por esta versión y luego en **Implementar → Gestionar implementaciones → editar → Nueva versión**.
3. Cambia `CLAVE` por una clave tuya y guarda.
4. **Implementar → Nueva implementación → tipo Aplicación web**. Ejecutar como: **Yo**. Quién tiene acceso: **Cualquier usuario**. Autoriza los permisos.
5. Copia la URL que termina en `/exec`.
6. En la app, abre «Conexión con Google Sheets», pega la URL y la clave, y pulsa Conectar.

Para que otro equipo se conecte sin escribir nada, comparte este link (contiene la clave, compártelo solo con tu equipo):
`https://jorgfernvi.github.io/trazabilidad-esparrago/?hoja=URL_EXEC&clave=TU_CLAVE`

Sin conexión, la app guarda los datos en el navegador de cada equipo.

## Archivos

- `index.html`: la aplicación completa, en un solo archivo.
- `apps-script/Codigo.gs`: el script que conecta la hoja de Google Sheets con la app. Carga desde CDN: SheetJS (Excel), JsBarcode (códigos), jsPDF (PDF) y ZXing (lectura de fotos).
