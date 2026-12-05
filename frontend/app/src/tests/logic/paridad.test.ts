// Paridad: la app debe dar lo mismo que scikit-learn (diferencia < 0,0001).
// Usa ml/export/ si Carol ya publicó; si no, los ONNX falsos de public/modelos.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cargarModelo } from '../../logic';
import { DIR_MODELOS, leerCasos, usarModelosDelDisco } from './ayuda';

const ML_EXPORT = path.resolve(__dirname, '../../../../../ml/export');

for (const nombre of ['sintomas', 'riesgo'] as const) {
  const dir = fs.existsSync(path.join(ML_EXPORT, `casos_prueba_${nombre}.json`)) &&
    fs.existsSync(path.join(ML_EXPORT, `modelo_${nombre}.onnx`)) ? ML_EXPORT : DIR_MODELOS;
  describe(`paridad modelo ${nombre} (${path.basename(dir)})`, () => {
    it('20 casos con diferencia < 0,0001', async () => {
      usarModelosDelDisco(dir);
      const m = await cargarModelo(nombre);
      const casos = leerCasos(path.join(dir, `casos_prueba_${nombre}.json`));
      expect(casos.length).toBeGreaterThan(0);
      for (const c of casos) {
        const vars = Object.fromEntries(m.meta.variables.map((v, i) => [v, c.entrada[i]]));
        expect(Math.abs((await m.probabilidad(vars)) - c.probabilidad)).toBeLessThan(1e-4);
      }
      usarModelosDelDisco();
    });
  });
}
