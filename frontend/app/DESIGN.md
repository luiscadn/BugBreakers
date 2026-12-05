# DESIGN.md · Dengue en Claro (app ciudadana)

Sistema de diseño de la PWA ciudadana. Fuente: "Brief de innovación — Dengue en Claro" (identidad visual, 4-dic-2026).
Formato inspirado en la colección awesome-design-md. Si este archivo y el brief se contradicen, manda el brief.

## Overview

**Marca:** Dengue en Claro. **Eslogan:** Entiende el riesgo. Actúa a tiempo. **Concepto:** claridad tropical.

**Para quién:** Marta, 48 años, cuidadora del hogar en zona urbana vulnerable, internet inestable, poco tiempo.
Quiere proteger a su familia, prevenir criaderos y saber cuándo buscar ayuda. Lee en un Android de gama baja, al sol,
con una mano. Todo lo que no le ayuda a decidir qué hacer hoy sobra.

**Elemento memorable (el único):** *las ondas*. El isotipo es un pin con ondas concéntricas alrededor de un *Aedes aegypti*.
Ese mismo gesto es el lenguaje del riesgo en toda la app: tres anillos concéntricos alrededor de un punto. Cuántos anillos
están "encendidos" dice el nivel (1 bajo, 2 moderado, 3 alto), siempre con la palabra y un símbolo. Sin datos, los
anillos van punteados en gris. Es lo único que se anima solo (una vez, al revelar el resultado). Todo lo demás es
quieto, tipográfico y disciplinado.

**Lo que NO es:** no es un kit de tarjetas SaaS (todo en cajas iguales con sombra), no lleva degradados decorativos,
no usa etiquetas en mayúsculas sostenidas sobre cada título, no usa números 01/02/03 si el contenido no es una secuencia,
no pega "→" a los botones, no separa metadatos con " · ".

## Colors

### Brand (primitivos)
| Token | HEX | Uso |
|---|---|---|
| `petroleo` | `#103E43` | Títulos, texto principal, navegación, logotipo. Confianza y ciencia. |
| `brote` | `#BDE78D` | Botón primario y énfasis de marca (siempre con texto petróleo encima). |
| `marfil` | `#F8F5EB` | Fondo de la app (≈60 % de la superficie). |
| `turquesa` | `#287C79` | Interacción: selección, foco, progreso, enlaces, bordes de inputs. |
| `arcilla` | `#F1C29B` | Acento gráfico e ilustración (≤2 %). Nunca texto. |
| `agua` | `#D3E8E4` | Contenedores informativos y superficies secundarias. |
| `blanco` | `#FFFFFF` | Superficies elevadas (hojas, inputs, opciones). |

Texto secundario: `petroleo-suave` `#4A6A6B` (≥ 4.6:1 sobre marfil, blanco y agua). Texto turquesa: `turquesa-texto` `#226F6C`; el turquesa `#287C79` solo para bordes, rellenos y foco (no llega a 4.5:1 sobre agua). Bordes: petróleo al 14 %. Verificado con `node scripts/contraste.mjs`.

### Semantic (estados; nunca se usan como marca)
| Estado | Texto / icono | Fondo | Símbolo | Anillos |
|---|---|---|---|---|
| Riesgo bajo | `#245B40` | `#E0F0E4` | ● círculo | 1 de 3 |
| Riesgo moderado | `#765008` | `#FFF0C2` | ▲ triángulo | 2 de 3 |
| Riesgo alto | `#9B381E` | `#FCE4D8` | ■ cuadrado | 3 de 3 |
| Urgencia sanitaria | `#A61B29` | `#FDE8EB` | ! en hexágono/octágono | No usa anillos: es otra cosa |
| Información insuficiente | `#435457` | `#E8EDED` | ? | Anillos punteados |

En la app el nivel `medio` del modelo se muestra como **"Riesgo moderado"**.
Riesgo territorial y urgencia sanitaria son conceptos distintos: la urgencia nunca usa los anillos ni la palabra "riesgo".

### Cartographic (mapa)
Bajo `#A8D5BA`, moderado `#F4D35E`, alto `#D95335`, sin datos `#D5DBDE` con patrón diagonal. Fondo `#F8F5EB`,
límites `#FFFFFF` 1.2 px, municipio seleccionado borde `#103E43` 3 px, hover 2 px, agua `#D3E8E4`, etiquetas petróleo.
Teselas base desaturadas (CSS `filter: grayscale(1) contrast(.9) brightness(1.05)` sobre la capa de teselas).

## Typography

### Familias (servidas localmente con @fontsource y precacheadas por el service worker)
- **Manrope** 600 / 700 / 800: marca, titulares, números grandes. Interletrado −1 % a −2 % en display.
- **Atkinson Hyperlegible** 400 / 700: interfaz, preguntas largas, cuerpo, etiquetas, estadísticas.

### Jerarquía móvil (tamaño / interlineado)
| Token | Familia | Medida |
|---|---|---|
| `display` | Manrope 800 | 36/42 |
| `h1` | Manrope 800 | 28/34 |
| `h2` | Manrope 700 | 24/30 |
| `h3` | Manrope 700 | 20/26 |
| `body` | Atkinson 400 | 18/27 (texto base de la app) |
| `label` | Atkinson 700 | 16/24 |
| `aux` | Atkinson 400 | 14/20 (mínimo absoluto; nada más pequeño) |

### Principios
- Oraciones en tono de conversación, mayúscula inicial, verbos claros. Sin MAYÚSCULAS SOSTENIDAS.
- Líneas de menos de 60 caracteres en móvil. Alineación a la izquierda siempre (nada centrado salvo el anillo de riesgo).
- La tipografía hace la jerarquía; el color solo la refuerza.

## Layout

- Unidad base 4 px. Escala: 4, 8, 12, 16, 24, 32, 40, 48.
- Margen lateral móvil 20 px. Retícula de 4 columnas. Ancho máximo del contenido 480 px, centrado en pantallas grandes.
- Ritmo vertical: 32 px entre secciones, 16 px dentro de una sección, 8 px entre título y su texto.
- Las secciones se separan por espacio y por tipografía, no por cajas. Solo van en contenedor: la información
  importante (agua), las hojas de acción (blanco) y los estados semánticos (su fondo).

### Inicio (wireframe)
```
┌──────────────────────────────┐
│ [isotipo] Dengue en Claro  ◌ │  ◌ = estado de conexión/envío (píldora)
│                              │
│ Santiago de Cali             │  display, petróleo
│ Valle del Cauca  [Cambiar]   │
│                              │
│      ((( ■ )))               │  anillos de riesgo del municipio (o punteados si no hay dato)
│ Riesgo alto esta semana      │  h2 en color semántico + símbolo
│ Dato del 4 de diciembre      │  aux
│                              │
│ [  Evaluar mi entorno      ] │  botón primario brote
│                              │
│ Tengo síntomas            >  │  filas de acción (icono lineal + título + ayuda),
│ Centros de salud          >  │  separadas por línea fina, 64 px de alto
│ Reportar en mi zona       >  │
│ Mapa del departamento     >  │
│                              │
│ Aviso de no diagnóstico      │  aux
├──────────────────────────────┤
│ Inicio  Mi zona  Síntomas  Centros  Reportar │  navegación inferior
└──────────────────────────────┘
```
Sin municipio elegido, el hero es el eslogan en display ("Entiende el riesgo. Actúa a tiempo.") + buscador + "Usar mi ubicación".

### Cuestionario (una pregunta por pantalla)
```
┌──────────────────────────────┐
│ < Atrás        3 de 10       │
│ ▬▬▬▬▬▬▬▭▭▭▭▭▭▭▭▭▭▭▭▭▭▭▭▭▭▭  │  progreso turquesa, 4 px, segmentado
│                              │
│ ¿Hay cortes de agua          │  h1 Manrope
│ en tu barrio?                │
│ Ayuda corta en aux           │
│                              │
│ ┌──────────────────────────┐ │  opciones: filas blancas de 64 px, radio 8,
│ │ ○  Sí                    │ │  borde petróleo 14 %; seleccionada: borde turquesa 2 px,
│ └──────────────────────────┘ │  fondo agua, círculo relleno. Tocar avanza (160 ms).
│ │ ○  No                    │ │
│ │ ○  No sé                 │ │
└──────────────────────────────┘
```
Las opciones quedan en la mitad inferior de la pantalla (ley de Fitts: alcance del pulgar).

### Resultado de riesgo
Anillos grandes (≈160 px) con revelado único: los anillos aparecen de dentro hacia fuera en 3 × 160 ms
(desactivado con `prefers-reduced-motion`). Debajo, nivel en h1 con color semántico, la frecuencia como frase grande
("8 de cada 10 semanas parecidas terminaron en brote"), fecha del dato. Luego "Por qué" (factores), "Ajustes por reglas",
"Qué hacer ahora" (precauciones como lista con check), avisos obligatorios en contenedor agua, y guardar.

### Resultado de síntomas
Urgencias: bloque completo rojo urgencia (fondo `#FDE8EB`, borde izquierdo 6 px `#A61B29`), ícono !, mensaje en h1,
botón urgente "Llamar al 123" (fondo `#A61B29`, texto blanco) arriba de todo. Consulta hoy / consulta y vigila: tono
informativo, no alarmante, con el siguiente paso como botón primario ("Ver centros de salud cercanos").

## Elevation

Casi plana. Una sola sombra para lo que flota (barra inferior y hojas): `0 -1px 0 #103E4314, 0 8px 24px -12px #103E432E`.
Nada de sombras en filas ni contenedores de contenido.

## Components

### Buttons (radio 8 px, alto mínimo 52 px, label Atkinson 700 18 px)
- **Primario:** fondo `brote`, texto `petroleo`. Presionado: brote 8 % más oscuro. Uno por pantalla.
- **Secundario:** fondo blanco o marfil, borde 2 px y texto `petroleo`.
- **Urgente:** fondo `#A61B29`, texto blanco. Solo para atención inmediata (Llamar al 123, Ir a urgencias).
- **Fantasma:** texto turquesa subrayado al pasar; para acciones terciarias (Cambiar, Atrás).
- Deshabilitado: 40 % de opacidad y explicación en texto cercano de por qué.

### Filas de acción
Icono lineal 24 px (trazo 1.75 px, petróleo) + título label + ayuda aux + chevron. Alto ≥ 64 px. Separador 1 px petróleo 10 %.

### Campos de formulario
Fondo blanco, borde 2 px turquesa, radio 8, etiqueta visible arriba (label), ayuda debajo (aux), foco con anillo
turquesa 3 px desplazado 2 px, error en urgencia con texto explicativo (no solo color).

### Contenedor informativo
Fondo `agua`, texto petróleo, radio 16, padding 16–20. Para avisos obligatorios, "cómo funciona", estados vacíos.

### Indicador de riesgo (`RiskRings`)
SVG con 3 anillos concéntricos alrededor de un punto central con el símbolo del nivel. Props: nivel
(`bajo|medio|alto|sin_datos`), tamaño (`sm` 40 px, `md` 88 px, `lg` 160 px), animar. Siempre acompañado de texto.
`role="img"` con `aria-label` "Riesgo alto: 3 de 3 anillos".

### Estado de conexión y envío (píldora en la barra superior, radio 999)
| Estado | Texto | Estilo |
|---|---|---|
| En línea, nada pendiente | "Al día" | agua + punto turquesa |
| Pendientes | "3 por enviar" | marfil + borde petróleo |
| Enviando | "Enviando…" | agua + punto que pulsa (sin pulso si reduce motion) |
| Sin conexión | "Sin internet" | `#E8EDED` + icono de nube tachada |
| Error | "No se pudo enviar" | fondo urgencia suave, texto urgencia |
La píldora enlaza a "Mis datos".

### Navegación inferior
5 destinos con icono lineal y etiqueta siempre visible (Inicio, Mi zona, Síntomas, Centros, Reportar).
Activo: píldora `agua` detrás del icono, etiqueta en 700. Alto 64 px + safe-area.

### Estados vacíos y errores
Explican qué pasó y qué hacer, con una acción. Nunca se disculpan, nunca son vagos.
Ej.: "Aún no hay datos de tu municipio en este teléfono. Abre la app una vez con internet para descargarlos." + [Reintentar].

## Motion

- Duración 160 ms, curva `cubic-bezier(.2,.8,.2,1)`. Solo para responder a acciones (seleccionar, avanzar, abrir).
- Un único momento orquestado: el revelado de los anillos del resultado.
- Transición entre preguntas: desplazamiento horizontal corto (8 px) + opacidad.
- `prefers-reduced-motion: reduce` desactiva todo movimiento no esencial.

## Accessibility (objetivo WCAG 2.2 AA)

- Contraste ≥ 4.5:1 en texto normal, ≥ 3:1 en texto grande y en bordes de controles.
- Objetivo táctil ≥ 48 × 48 px.
- El color nunca es la única señal: nivel = palabra + símbolo + número de anillos.
- Foco visible siempre (anillo turquesa). `lang="es"`. `aria-live="polite"` en resultados y estados de envío.
- Texto base 18 px; nada por debajo de 14 px.

## Iconography

Lineal, trazo 1.75 px, puntas redondeadas, 24 px, petróleo. Mismo set en toda la app (SVG inline propio).
Isotipo: pin petróleo + anillo brote + ondas + mosquito con marcas claras (versión simplificada para 24–32 px).
