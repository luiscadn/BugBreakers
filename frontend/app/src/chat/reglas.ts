/**
 * Los textos obligatorios que usa Zancu, leídos de reglas_ops.json como en `logic/index.ts` (mismos textos).
 * Están aquí y no se importan de `../logic` para que la carpeta chat/ no arrastre onnxruntime-web:
 * así el panel web (frontend/panel) usa el mismo Zancu sin instalar las dependencias de la app.
 */
import reglas from '../logic/data/reglas_ops.json'

export const mensajes = (): typeof reglas.mensajes => reglas.mensajes

export const signosAlarmaCortos = (): { id: string; texto: string }[] =>
  reglas.signos_alarma.map((s) => ({ id: s.id, texto: s.corto }))
