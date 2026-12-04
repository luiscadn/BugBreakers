// Copia los modelos reales de Carol (ml/export/) a public/modelos/, encima de los falsos.
// Uso: npm run modelos   (desde frontend/app)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origen = path.resolve(app, '../../ml/export');
const destino = path.join(app, 'public/modelos');
const archivos = ['modelo_sintomas', 'modelo_riesgo'].flatMap((m) => [`${m}.onnx`, `${m}.json`])
  .concat(['casos_prueba_sintomas.json', 'casos_prueba_riesgo.json']);

let n = 0;
for (const a of archivos) {
  const o = path.join(origen, a);
  if (fs.existsSync(o)) { fs.copyFileSync(o, path.join(destino, a)); console.log(`ok ${a}`); n++; }
  else console.log(`-- ${a}: no está en ml/export, se queda el falso`);
}
console.log(`${n} archivos copiados. Corre "npm test" para la paridad.`);
