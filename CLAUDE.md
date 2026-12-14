# Cocina de casa

App web familiar (PWA) de la casa de Alejandro: menú semanal, recetas tradicionales y Thermomix, raciones por persona, lista de la compra y seguimiento de salud de Alejandro.

## Piezas

- **Web**: archivos estáticos en la raíz (`index.html`, `app.js`, `deporte.js`, `estilo.css`, `config.js`, `sw.js`, `manifest.webmanifest`). `deporte.js` guarda las sesiones guiadas y los movimientos: para añadir una sesión basta con editarlo. Se publica con GitHub Pages desde `main` en https://legenalex45.github.io/cocina-de-casa/
- **Base de datos**: Supabase, proyecto `cocina-de-casa` (id `ldxgvicfvpklxdhfpoue`, región eu-west-3). Se gestiona con el conector oficial de Supabase (`execute_sql`, `apply_migration`).
- **Acceso**: inicio de sesión por correo (enlace o código). Solo entran los correos de la tabla `miembros`. `rol = 'admin'` es Alejandro.
- **Seguridad**: RLS en todas las tablas. Las funciones `privado.es_miembro()` y `privado.es_admin()` deciden el acceso. La tabla `salud` solo la ve el admin. Tras cada cambio de esquema, revisa `get_advisors` (security).

## Tablas

| Tabla | Qué guarda |
| --- | --- |
| `personas` | Perfil de cada miembro: `fh` (factor hidrato), `fp` (factor proteína), `evita`, `patologias`, `activo` (come en casa) |
| `recetas` | `ingredientes` (jsonb: n, g por persona estándar, u, grupo, sec), `tradicional`, `thermomix`, `variantes` (jsonb: id de persona → nota) |
| `menus` | `semana` (lunes, date) → `dias`: 7 × {comida, cena} con ids de receta |
| `compras` | `semana` → `items`: {k, n, q (a comprar), u, sec, ok, nec, casa, comp (lo que se compró)} |
| `basicos` | Desayunos, meriendas y básicos de casa: `q` = lo que se gasta a la semana |
| `despensa` | Lo que hay en casa (`clave` normalizada, q en g, ml o ud). Se suma al comprar (rpc `ajustar_despensa`), se resta al cocinar (rpc `consumir_pasados`, tabla `consumos`) y los básicos se van gastando por días |
| `tiendas` | Producto → Lidl o Mercadona |
| `productos` | Códigos de barras escaneados con su información de Open Food Facts y tamaño del paquete |
| `pendientes` | Platos que la familia pide añadir; los completa Claude con la skill `nueva-receta` |
| `salud` | Un registro por día de Alejandro: pasos, sueño, pulso (fuente reloj o manual), peso, cintura, hábitos (incluye `deporte_t`, `deporte_min`, `sesiones` y `mov`, ver `deporte.js`) |
| `miembros` | Correos autorizados |

## Reglas de la casa (no se negocian)

- **Alejandro**: no come paella ni arroz caldoso. Enfermedad de Crohn, operado en enero de 2026 (sin válvula ileocecal). Triglicéridos altos. Quiere perder grasa: `fh` 0,8 y `fp` 1,1. Nada de fritos, poca grasa, pocos azúcares. Fibra normal salvo que digestivo diga lo contrario. No le gusta la paella.
- **Amparo** (madre): quimioterapia por cáncer de mama. Todo bien cocinado: nada crudo ni poco hecho (pescado, carne, huevos con yema cuajada), fruta y verdura bien lavadas. Lo que diga su equipo de oncología manda sobre todo lo demás.
- **José Antonio** (padre): triglicéridos y tensión altos. Poca sal: cuidado con jamón, embutido, aceitunas, bacalao mal desalado, caldos de pastilla y salsa de soja.
- **Lorena** (hermana): sin indicaciones por ahora.
- Cuando una receta necesite un cambio para alguien, va en `variantes`, con frases cortas y prácticas.
- Cocina de la Vega de Granada y lo que se hace en casa. Ingredientes de supermercado normal.
- Recetas con dos versiones: tradicional y Thermomix (TM5/TM6), indicando tiempo, temperatura y velocidad.
- Cantidades `g` por persona adulta estándar, en crudo. Sal y especias con `g: 0`. Aceite en `cda`, ajo en `diente`.

## Menú semanal

Cuotas por semana: legumbre 2 (comidas), pescado 3–4 (sobre todo cenas, al menos 2 azules), carne 2–4, arroz o pasta 1–2, como mucho 2 platos `ocasional`. Sin repetir plato en la semana, sin repetir categoría dos días seguidos en la misma comida y evitando lo de la semana anterior.

## Estilo

Todo en español de España, claro y cercano, pensado para leerse en el móvil. Nada de jerga.

## Recetas

La fuente es `datos/recetas.json` (31 platos de casa, dic 2026). Se cargan en Supabase descargando el JSON con `pg_net` desde raw.githubusercontent.com. Los platos que la familia hace fritos o rebozados se mantienen, con la versión de Alejandro (plancha o air fryer) en `variantes`.

## Base de datos (buenas prácticas, revisado 3 dic 2026)

- Antes de tocar el esquema, carga la skill `supabase-postgres-best-practices`.
- `anon` no tiene permisos en `public` (ni tablas ni funciones): todo pasa por usuarios con sesión y RLS. Las tablas nuevas no heredan permisos para `anon`.
- Una sola política por tabla y acción; funciones de RLS envueltas en `(select …)`.
- Reglas `check` en `personas`, `despensa`, `basicos`, `salud` y `alimentos`: valores imposibles no entran.
- `compras.items` se guarda con control de versión (`actualizado`): si dos personas marcan a la vez, la app junta los cambios en vez de pisarlos.
- Tarea `pg_cron` `limpiar-reloj-crudo`: borra cada noche los envíos en bruto del reloj de más de 30 días.
