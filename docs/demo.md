# Casos de la demo (app de síntomas)

Los tres casos son ficticios. Se repiten idénticos en `frontend/app/src/tests/logic/casos_demo.test.ts`: si algo de las reglas o de los modelos los cambia, `npm test` avisa antes de la presentación.

Responde "No" a todo lo que no aparezca en el caso. Para cada caso, dile al jurado lo que dice la pantalla: **no es un diagnóstico**.

## 1. Urgencias (por reglas)

- Signos de alarma: **vómito que no para = Sí** (el resto, No).
- Resultado esperado: **Ve a urgencias ahora**, botón **Llamar al 123**, sin probabilidad. Aviso de no tomar ibuprofeno, naproxeno ni aspirina.
- Lo que demuestra: un "Sí" o un "No sé" en una señal de peligro manda a urgencias de inmediato, sin consultar el modelo. También sirve la variante: **mareo al pararse = No sé**.

## 2. Consulta hoy con prueba recomendada (por reglas)

- Mujer de 28 años, **en embarazo = Sí**.
- Fiebre Sí, dolor de cabeza Sí, dolores musculares Sí. Empezó hace 2 días.
- Resultado esperado: **Consulta hoy**, explicación "por estar en embarazo, te recomendamos consultar hoy" y "Te recomendamos hacerte la prueba de dengue".
- Lo que demuestra: las reglas clínicas suben el nivel aunque el modelo dé bajo, y se presentan como regla, no como IA.

## 3. Consulta y vigila (depende del modelo)

- Hombre de 30 años, **fiebre = Sí y dolor detrás de los ojos = Sí** (el resto de síntomas, No). Empezó hace 3 días.
- Resultado esperado: **Consulta y vigila**, sin prueba recomendada, con la lista de señales por las que debe ir a urgencias.
- Con el Modelo B v7.0.0 da probabilidad 0,274, con umbral `prioridad_hoy` = 0,2852 (queda cerca: con la v2.0.0 daba 0,176 frente a 0,4154). Solo tiene 1 síntoma típico, así que no recomienda la prueba.
- El caso anterior ("solo fiebre", 2 días) dejó de servir con el modelo real: da 0,438, por encima del umbral. Si Carol publica otra versión, correr `npm test`: `casos_demo.test.ts` avisa si este caso cambia de nivel.
- Lo que demuestra: el modelo corre en el teléfono, sin internet (hacerlo en modo avión).
