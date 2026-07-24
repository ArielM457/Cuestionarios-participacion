# Plataforma de cuestionarios — Laboratoria

App para que las alumnas respondan cuestionarios pregunta por pregunta y, al terminar,
vean qué fallaron, cuál era la respuesta correcta y por qué. Incluye un panel para que
las facilitadoras creen cuestionarios, los compartan por QR y revisen los resultados.

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind · Supabase (Postgres).

---

## Puesta en marcha (≈15 minutos)

### 1. Crear el proyecto en Supabase

1. Entra a [supabase.com](https://supabase.com) y crea un proyecto (el plan free alcanza).
2. Cuando termine de aprovisionar, ve a **SQL Editor → New query**.
3. Pega **todo** el contenido de [supabase/schema.sql](supabase/schema.sql) y dale **Run**.
   Crea las tablas y los índices. Es **idempotente**: cada vez que actualices el proyecto vuelve
   a correrlo y agrega lo que falte sin borrar datos (incluye la migración a cohortes y a
   respuestas múltiples).

> Si ya habías corrido una versión anterior del schema, **vuelve a correrlo**: agrega las columnas
> de cohorte y de respuesta múltiple que necesita esta versión.

### 2. Configurar las variables de entorno

```bash
cp .env.example .env.local
```

Llena `.env.local` con:

| Variable | Dónde sale |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → Data API → Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API Keys → **service_role** (no la `anon`) |
| `ADMIN_PASSWORD` | La eliges tú. Es la contraseña compartida para entrar a `/admin` |

> La `service_role` key solo se usa en el servidor y nunca llega al navegador. No la subas a git
> ni la pegues en un chat. `.env.local` ya está en `.gitignore`.

### 3. Correr la app

```bash
npm install
npm run dev
```

Dos accesos, separados a propósito:

| Quién | Ruta | Detalle |
| --- | --- | --- |
| **Alumnas** | <http://localhost:3000/> (el home) | Lista de cuestionarios publicados, sin contraseña. No hay ningún enlace al panel desde aquí. |
| **Facilitadoras** | <http://localhost:3000/admin> | Panel, pide la `ADMIN_PASSWORD`. Comparte esta URL solo con el equipo. |

El home es exclusivo de las alumnas: si no hay cuestionarios publicados, ven un mensaje pidiéndoles
que esperen a que la facilitadora publique el contenido.

### Cohorte por defecto (opcional)

Al crear un cuestionario el campo **Cohorte** se rellena con "Cohorte 2". Para cambiar ese valor
por defecto, agrega a `.env.local`:

```
DEFAULT_COHORT=Cohorte 3
```

---

## Identidad visual

La UI usa la paleta y el estilo de Laboratoria: **amarillo + negro sobre blanco**, botones tipo
píldora y tipografía grotesca geométrica.

- **Amarillo** `#FFE000` — está en un solo lugar: `brand.400` en
  [tailwind.config.ts](tailwind.config.ts) (y la variable `--brand` en
  [app/globals.css](app/globals.css)). Si tienes el hex exacto de la marca, cámbialo ahí y se
  propaga a toda la app.
- **Negro** para acciones principales y texto. El amarillo nunca lleva texto blanco encima
  (no pasa contraste): sobre amarillo siempre va negro, igual que en su web.
- **Tipografía:** DM Sans, la más parecida entre las libres al tipo de su sitio. Va como archivo
  local en `app/fonts/` para que compile sin internet. Para cambiarla, reemplaza el `.woff2` y
  la referencia en [app/layout.tsx](app/layout.tsx).
- **Verde y rojo** se mantienen solo para correcto/incorrecto. Ahí el color comunica algo
  funcional y marcar un error en amarillo se leería como "atención", no como "está mal".

---

## Cómo se usa

### Panel de facilitadoras (`/admin`)

| Sección | Para qué sirve |
| --- | --- |
| **Crear cuestionario** | Formulario a mano: certificación, sesión, **cohorte**, título, tiempo límite opcional, y por cada pregunta el enunciado, las opciones (marcando la correcta), un interruptor de **varias respuestas correctas** y una explicación opcional. |
| **Ver cuestionarios** | Lista con cohorte, cuántas preguntas y cuántas respuestas tiene cada uno. Al entrar a uno: **por pregunta** (% de acierto, para saber qué repasar en vivo) y **por persona** (buscador por nombre o email, y el detalle de qué respondió cada una). |
| **Importar archivo** | Sube un JSON o CSV con las preguntas ya escritas, o pega el contenido. Muestra un preview antes de guardar nada. |

Desde el detalle de un cuestionario también puedes **compartir** (link + código QR para proyectar),
**editar**, **reabrir para otra cohorte**, **publicar/despublicar** y **eliminar**.

### Cohortes

Cada cuestionario tiene una **cohorte abierta** (la que responden las alumnas ahora mismo). Cuando
un grupo nuevo tiene que responder el mismo cuestionario, entra al detalle y toca **Reabrir para
otra cohorte**: escribe el nombre (te sugiere el siguiente número) y el cuestionario se vuelve a
publicar para ese grupo. Las respuestas de las cohortes anteriores **no se borran**: en el detalle
aparecen unas pestañas para ver los resultados de cada cohorte por separado.

### Preguntas de varias respuestas

En el formulario, marca **"Varias respuestas correctas"** en una pregunta para que las opciones
pasen de círculo (una sola) a casilla (varias). La alumna verá casillas y deberá marcar **todas**
las correctas: se califica el conjunto exacto, sin puntaje parcial. En la importación se detecta
solo: si una pregunta trae más de una respuesta correcta (`"correctas": ["A","C"]` en JSON o
`"A,C"` en el CSV), queda como de varias respuestas.

### Exportar resultados a CSV

En el detalle de un cuestionario, arriba de los resultados, hay un botón **"Exportar CSV"** que
descarga un archivo con una fila por alumna: nombre, email, cohorte, puntaje, porcentaje, fecha de
entrega y una columna por cada pregunta con lo que respondió (marcando "(incorrecta)" cuando
falló, o "Sin responder" si la dejó en blanco). Exporta la cohorte que estés viendo; si hay más de
una, al lado aparece un link para exportar todas juntas. El archivo lleva BOM UTF-8 para que Excel
en Windows muestre bien tildes y eñes.

### Alumnas

1. Entran por el link o escaneando el QR.
2. Escriben nombre y email (sin contraseñas).
3. Responden pregunta por pregunta, con barra de progreso y —si el cuestionario tiene tiempo
   límite— un contador que entrega automáticamente al llegar a cero.
4. Antes de entregar ven qué preguntas les faltan y pueden volver a cualquiera.
5. Al entregar ven su puntaje y la revisión pregunta por pregunta.

Si se recarga la página o se cae el wifi a mitad del cuestionario, el avance queda guardado en
el navegador y se retoma donde iba.

---

## Formato de importación

Hay plantillas descargables desde la misma pantalla de importar, y también aquí:
[plantilla.json](public/plantillas/plantilla.json) · [plantilla.csv](public/plantillas/plantilla.csv)

### JSON

```json
{
  "certificacion": "Fundamentos de JavaScript",
  "sesion": "Sesion 3",
  "cohorte": "Cohorte 2",
  "titulo": "Arrays y metodos de iteracion",
  "tiempo_limite_minutos": 15,
  "preguntas": [
    {
      "pregunta": "Que metodo agrega un elemento al final de un array?",
      "opciones": ["push()", "pop()", "shift()", "unshift()"],
      "correcta": "A",
      "explicacion": "push() agrega al final y devuelve la nueva longitud."
    },
    {
      "pregunta": "Cuales son valores falsy? (varias respuestas)",
      "opciones": ["0", "'' (vacia)", "'0'", "null"],
      "correctas": ["A", "B", "D"]
    }
  ]
}
```

- `cohorte` es opcional; si falta, se usa la cohorte por defecto (`DEFAULT_COHORT`).
- `explicacion` es opcional. Si falta, en los resultados igual se marca cuál era la correcta.
- **Una respuesta:** `"correcta": "A"` (letra) o `2` (número, la segunda opción).
- **Varias respuestas:** `"correctas": ["A", "C"]`. La pregunta se marca como de respuesta
  múltiple automáticamente.
- También acepta las claves en inglés (`title`, `session`, `questions`, `options`, `is_correct`…)
  y opciones como objetos `{ "label": "...", "is_correct": true }` (marca `is_correct` en todas las
  correctas).

### CSV

```csv
certificacion,sesion,cohorte,titulo,tiempo_limite_minutos,pregunta,opcion_a,opcion_b,opcion_c,opcion_d,correcta,explicacion
Fundamentos de JavaScript,Sesion 3,Cohorte 2,Arrays,15,Que hace push()?,Agrega al final,Quita del final,...,A,"Explicacion aqui"
```

- Una fila por pregunta. Certificación, sesión, cohorte, título y tiempo se toman de la **primera fila**.
- Puedes usar `opcion_a` … `opcion_h`; las columnas vacías se ignoran.
- La columna `correcta` admite una (`A`) o **varias** respuestas entre comillas: `"A,C"`.
- Se admiten comas dentro de una celda si va entre comillas dobles.

---

## Publicar en internet (para que entren desde el celular)

```bash
npm i -g vercel
vercel
```

En Vercel → Settings → Environment Variables, carga las mismas tres variables de `.env.local`.
El QR de la pantalla de compartir usa el dominio real, así que funciona igual en local que en producción.

---

## Notas de diseño

- **La respuesta correcta nunca viaja al navegador mientras se responde.** Todo el acceso a la base
  de datos pasa por el servidor de Next.js; el cuestionario que recibe la alumna no incluye el campo
  `is_correct`, y la calificación se hace en el servidor al entregar. No se puede hacer trampa con
  las devtools.
- Las tablas tienen RLS activado **sin políticas públicas** a propósito: solo la `service_role` key
  del servidor puede leerlas.
- Se permite responder varias veces; cada intento queda guardado por separado.
- Editar un cuestionario reescribe sus preguntas, y eso borra las respuestas ya entregadas de ese
  cuestionario. La pantalla de edición lo avisa.

## Mapa del código

| Ruta | Qué hay |
| --- | --- |
| [lib/queries.ts](lib/queries.ts) | Todo el acceso a datos y la calificación |
| [lib/import-parser.ts](lib/import-parser.ts) | Parser de JSON y CSV (sin tocar la base de datos) |
| [lib/auth.ts](lib/auth.ts) + [middleware.ts](middleware.ts) | Protección del panel admin |
| [components/QuizRunner.tsx](components/QuizRunner.tsx) | La experiencia de la alumna |
| [components/QuizForm.tsx](components/QuizForm.tsx) | Crear y editar cuestionarios |
| [supabase/schema.sql](supabase/schema.sql) | Esquema de la base de datos |
