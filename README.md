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

## Cómo funciona el despliegue

```
Celulares con la clave ──registran──▶ Hoja de Google (Apps Script) ◀──cada 5 min── GitHub Action
                                         │ (tiempo real, ~6 s)                         │
                                         ▼                                             ▼
                         Inspectores ven lo mismo al instante          data/muestras.geojson (en este repo)
                                                                                       │
                                                              Cualquier visitante ve el histórico (solo lectura)
```

- **Quien registra** entra una vez con la clave del equipo: lo que guarda va a la hoja al momento y los demás inspectores lo ven en unos segundos. Sin señal, se guarda en el celular y se envía al volver la conexión.
- **Cualquier visitante** (sin clave) ve el histórico desde `data/muestras.geojson`, que una GitHub Action actualiza cada ~5 minutos. GitHub muestra ese archivo como mapa.
- Cada muestra guarda la **ubicación GPS** del celular (si el usuario da permiso), así el GeoJSON tiene puntos.

> El repositorio es público: el GeoJSON (con lugares, responsables y ubicaciones) también lo es.

## Pasos para desplegar (una sola vez)

1. **Publicar la página**: en este repositorio, *Settings → Pages → Branch: `main` / `(root)` → Save*. En 1–2 minutos queda en `https://jorgfernvi.github.io/trazabilidad-esparrago/`.
2. **Limpiar la hoja** *Trazabilidad espárrago — datos*: borra las filas 2 en adelante de las pestañas Lotes y Movimientos.
3. **Instalar el script en la hoja**: *Extensiones → Apps Script*, pega [`apps-script/Codigo.gs`](apps-script/Codigo.gs), cambia `CLAVE` por una clave tuya y guarda. *Implementar → Nueva implementación → Aplicación web*, ejecutar como **Yo**, acceso **Cualquier usuario**, autoriza. Copia la URL que termina en `/exec`.
4. **Decirle a la página dónde está la hoja**: edita [`config.json`](config.json) en GitHub (ícono del lápiz) y pon la URL: `{"hoja": "https://script.google.com/macros/s/…/exec"}`. Guarda con *Commit changes*.
5. *(Opcional)* La Action toma la URL de `config.json`. Solo si prefieres no dejarla ahí, créala como secreto `SHEETS_URL` en *Settings → Secrets and variables → Actions*.
6. **Probar la Action**: pestaña *Actions → Actualizar histórico GeoJSON → Run workflow*. Debe terminar en verde.
7. **Repartir los links**:
   - Para ver el histórico: `https://jorgfernvi.github.io/trazabilidad-esparrago/`
   - Para registrar (cada celular, una sola vez): `https://jorgfernvi.github.io/trazabilidad-esparrago/?clave=TU_CLAVE` — compártelo solo con tu equipo.

Si cambias el script más adelante: *Implementar → Gestionar implementaciones → editar → Nueva versión* (la URL no cambia).

### Cuando tengas dominio propio

*Settings → Pages → Custom domain*: escribe el dominio (por ejemplo `muestreo.tuempresa.pe`) y guarda. En tu proveedor de dominio crea un registro **CNAME** que apunte a `jorgfernvi.github.io`. Cuando el certificado esté listo, activa *Enforce HTTPS*. Los links viejos de github.io redirigen solos al dominio nuevo.

## Archivos

- `index.html`: la aplicación completa, en un solo archivo.
- `apps-script/Codigo.gs`: el script que conecta la hoja de Google Sheets con la app y entrega el GeoJSON.
- `config.json`: la URL de la hoja (Apps Script) que usa la página.
- `data/muestras.geojson`: el histórico público, actualizado por la Action.
- `.github/workflows/actualizar-geojson.yml` y `.github/scripts/actualizar-geojson.sh`: la actualización automática cada 5 minutos. Carga desde CDN: SheetJS (Excel), JsBarcode (códigos), jsPDF (PDF) y ZXing (lectura de fotos).
