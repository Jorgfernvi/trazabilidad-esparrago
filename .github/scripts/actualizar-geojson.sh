#!/usr/bin/env bash
# Descarga el historial de la hoja (Apps Script) y lo guarda en data/muestras.geojson si cambió.
set -euo pipefail
if [ -z "${SHEETS_URL:-}" ] || [ -z "${SHEETS_KEY:-}" ]; then
  echo "Faltan los secretos SHEETS_URL y SHEETS_KEY (Settings → Secrets and variables → Actions)."; exit 1
fi
mkdir -p data
curl -fsSL --retry 3 --get --data-urlencode "action=geojson" --data-urlencode "key=${SHEETS_KEY}" "${SHEETS_URL}" -o /tmp/nuevo.json
if ! jq -e '.type == "FeatureCollection"' /tmp/nuevo.json > /dev/null; then
  echo "La hoja no devolvió un GeoJSON válido:"; head -c 300 /tmp/nuevo.json; echo; exit 1
fi
jq 'del(.generado, .rev)' /tmp/nuevo.json > /tmp/nuevo.cmp
if [ -f data/muestras.geojson ] && jq 'del(.generado, .rev)' data/muestras.geojson | cmp -s - /tmp/nuevo.cmp; then
  echo "Sin cambios."; echo "cambio=no" >> "${GITHUB_OUTPUT:-/dev/null}"; exit 0
fi
jq '.' /tmp/nuevo.json > data/muestras.geojson
echo "Histórico actualizado: $(jq '.features | length' data/muestras.geojson) registros."
echo "cambio=si" >> "${GITHUB_OUTPUT:-/dev/null}"
