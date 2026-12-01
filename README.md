# Orden de salida del espárrago

Prototipo de trazabilidad de lotes de espárrago, de la **recepción** a la **venta final**. Cada lote se escanea con código de barras al recibirlo, al moverlo a cámara o a exhibición, al venderlo y al registrar merma. Con eso el sistema calcula la vida útil que le queda a cada lote y arma el **orden de salida**: qué vender primero para evitar el deterioro.

**Abrir la aplicación:** https://jorgfernvi.github.io/trazabilidad-esparrago/

## Qué hace

- **Escaneo** con lector USB o Bluetooth (funciona como teclado) o con la cámara del celular (foto del código). Lee Code 128, EAN, QR y etiquetas GS1.
- **Acciones:** Recepción, Cámara de frío, Exhibición, Venta (parcial o total) y Merma / descarte.
- **Vida restante estimada** desde la recepción, ajustada por la calidad al recibir y por la temperatura registrada.
- **Orden de salida:** cada lote aparece con su estado (Vender hoy, Vender primero, En buen estado o Revisar calidad) y qué hacer con él.
- **Aviso de venta fuera de orden** cuando se vende un lote más nuevo que otro del mismo producto que se deteriora antes.
- **Indicadores:** kg para vender hoy, stock, ventas en orden, merma (kg y S/) y tiempo de registro ahorrado.
- **Lista de productos** editable y **etiquetas con código de barras** automáticas, con PDF para imprimir (A4, 10 por hoja).
- **Exportar a Excel:** orden de salida, resumen, lotes, movimientos, merma, productos y etiquetas.

## Cómo se calcula la vida restante

| Factor | Regla inicial (ajustable en la página) |
|---|---|
| Vida inicial | Días de vida en frío del producto, contados desde la recepción (12 para el verde). Si se conoce la cosecha, se usa «vida desde cosecha» menos los días ya pasados. |
| Calidad al recibir | Buena 100 %, Regular 70 %, Mala 40 % |
| Temperatura | Hasta 4 °C: ×1 · de 4 a 10 °C: ×2,5 · más de 10 °C: ×5 |
| Estado | ≤ 1 día: Vender hoy · ≤ 3 días: Vender primero · ≤ 0: Revisar calidad |

Son supuestos de partida, no datos medidos: se calibran durante el piloto.

## Datos compartidos con Google Sheets

La app guarda los lotes en la hoja de Google Sheets **Trazabilidad espárrago — datos** (pestañas Lotes, Movimientos, Productos, Etiquetas y Config). Todos los equipos conectados a la hoja ven los mismos lotes: la app guarda cada escaneo en 1 o 2 segundos y revisa cambios cada 6 segundos.

Para conectarla, una sola vez:

1. Abre la hoja → **Extensiones → Apps Script**.
2. Borra lo que haya y pega el contenido de [`apps-script/Codigo.gs`](apps-script/Codigo.gs).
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
