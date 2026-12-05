#!/usr/bin/env bash
# Corre en un Mac (o Linux) el cuaderno v4 con los experimentos X1-X13 y la v5 (Modelo A), y trae los resultados al repo.
#
#   bash ml/correr_mejoras_mac.sh            # lo normal: ~30-40 min la primera vez (crea el entorno y descarga datos)
#   bash ml/correr_mejoras_mac.sh --subir    # además hace commit y push de los resultados a feature/mejoras
#   bash ml/correr_mejoras_mac.sh --sin-v5   # solo v4 + X1-X13 (lo que pide la rúbrica)
#   bash ml/correr_mejoras_mac.sh --completo # también Brasil, TabPFN y Chronos (mucho más lento; no cambia el conectado)
#
# Avance en vivo, en otra terminal:  tail -f data/ml_local/avance.log
set -euo pipefail
cd "$(dirname "$0")/.."

SUBIR=0; V5=1; COMPLETO=0
for arg in "$@"; do
  case "$arg" in
    --subir) SUBIR=1 ;;
    --sin-v5) V5=0 ;;
    --completo) COMPLETO=1 ;;
    *) echo "Opción desconocida: $arg"; exit 2 ;;
  esac
done

PY=ml/.venv/bin/python
instalar() {
  if command -v uv >/dev/null 2>&1; then uv pip install --python "$PY" "$@"; else "$PY" -m pip install -q "$@"; fi
}
# El kernel de Jupyter sale de ml/.venv y no de otro Python que haya en el Mac
export JUPYTER_DATA_DIR="$PWD/data/ml_local/jupyter"

# ---- 1. Entorno (solo la primera vez)
if [ ! -x "$PY" ]; then
  echo "== Creando ml/.venv con Python 3.12"
  if command -v uv >/dev/null 2>&1; then
    uv venv --python 3.12 ml/.venv
  else
    BASE_PY=""
    for p in python3.12 python3.13 python3.11; do
      if command -v "$p" >/dev/null 2>&1; then BASE_PY="$p"; break; fi
    done
    if [ -z "$BASE_PY" ]; then
      echo "No encontré Python 3.11-3.13. Instala uno de estos y vuelve a correr:"
      echo "  brew install python@3.12"
      echo "  o: curl -LsSf https://astral.sh/uv/install.sh | sh   (uv baja Python solo)"
      exit 1
    fi
    "$BASE_PY" -m venv ml/.venv
    "$PY" -m pip install -q --upgrade pip
  fi
fi
# Siempre: si una instalación anterior se cortó, aquí se completa (si ya está todo, tarda segundos)
instalar -r ml/requirements.txt
"$PY" -m ipykernel install --sys-prefix --name python3 >/dev/null
if [ "$COMPLETO" = 1 ]; then
  instalar chronos-forecasting tabpfn pysus || echo "⚠ No se instaló algún extra: esas celdas fallarán y el resto sigue"
fi
mkdir -p data/ml_local
[ -f data/ml_local/avance.log ] && mv data/ml_local/avance.log data/ml_local/avance_anterior.log

# ---- 2. Corrida (caffeinate evita que el Mac se duerma; en Linux no existe y se corre normal)
ARGS=(ml/notebooks/modelos_dengue_colab_v4.ipynb --extra ml/experimentos_v4_mejoras.py)
[ "$V5" = 1 ] && ARGS+=(--extra ml/experimentos_v5_mejoras.py --saltar 'V5·B' --saltar 'V5·Resumen')
[ "$COMPLETO" = 0 ] && ARGS+=(--rapido)
DESPIERTO=""
command -v caffeinate >/dev/null 2>&1 && DESPIERTO="caffeinate -i"
echo "== Corriendo el cuaderno (avance: tail -f data/ml_local/avance.log)"
$DESPIERTO "$PY" ml/correr_notebook_local.py "${ARGS[@]}"

echo "== Celdas con error en esta corrida:"
grep "ERROR" data/ml_local/avance.log | tail -20 || echo "  ninguna"

# ---- 3. Traer resultados al repo y verificar los ONNX
"$PY" ml/traer_resultados.py
"$PY" ml/verificar_modelos.py

# ---- 4. Subir (opcional)
if [ "$SUBIR" = 1 ]; then
  RAMA=$(git branch --show-current)
  if [ "$RAMA" != "feature/mejoras" ]; then
    echo "Estás en $RAMA: los resultados se suben solo desde feature/mejoras. No se hizo commit."
    exit 1
  fi
  git add ml/export
  if git diff --cached --quiet; then
    echo "No hay resultados nuevos que subir."
  else
    git commit -m "feat(ml): resultados de la corrida local (conectado, comparación justa X6-X9 políticas X10-X12 y fase nacional X13)"
    git push origin feature/mejoras
  fi
fi
echo "== Listo. Cuaderno ejecutado con todas las salidas: data/ml_local/modelos_dengue_colab_v4_ejecutado.ipynb"
