---
name: nueva-receta
description: Convierte un plato que pide la familia en una receta completa de Cocina de casa (tradicional, Thermomix, raciones por persona y variantes de salud) y la guarda en Supabase. Úsala cuando haya filas en la tabla pendientes o cuando Alejandro pida añadir una comida.
---

# Nueva receta

## Pasos

1. Lee las reglas de la casa en `CLAUDE.md` y los perfiles actuales: `select id, nombre, evita, patologias, activo from personas`.
2. Toma el plato: de la tabla `pendientes` (`select * from pendientes order by creado`) o del mensaje de Alejandro. Respeta las notas de cómo se hace en casa.
3. Escribe la receta con esta forma exacta:
   - `id`: nombre en minúsculas, sin tildes, con guiones (ej. `habas-con-jamon`).
   - `categoria`: legumbre | pescado | carne | huevo | verdura | arroz-pasta | sopa.
   - `momento`: `{comida}`, `{cena}` o `{comida,cena}`.
   - `tiempo` en minutos. `ocasional` = true si es frito, procesado o muy graso.
   - `salud`: una frase con el consejo más útil.
   - `ingredientes`: lista de `{n, g, u, grupo, sec}`. `g` por persona adulta estándar en crudo. `u`: g | ml | ud | cda | diente | "". `grupo`: proteina | hidrato | verdura | grasa | otro. `sec`: Frutería | Carnicería | Pescadería | Charcutería | Lácteos y huevos | Panadería | Despensa | Congelados. Sal y especias con `g: 0`. Usa los mismos nombres que las recetas existentes ("Aceite de oliva virgen extra", "Huevos", "Patata", "Cebolla"…) para que la lista de la compra los sume.
   - `tradicional`: 3–5 pasos cortos.
   - `thermomix`: 3–5 pasos para TM5/TM6 con tiempo / temperatura / velocidad. Si algo se hace mejor fuera (plancha, horno), dilo.
   - `variantes`: objeto `{id_persona: "nota"}` solo para quien necesite un cambio (Amparo: todo bien hecho; José Antonio: menos sal; Alejandro: menos grasa o fibra si aplica).
4. Adapta el plato si choca con las reglas (fritos → plancha u horno; nata → leche evaporada o nada; embutido → menos o fuera).
5. Inserta con `execute_sql` usando `jsonb_to_recordset` y dollar quoting (`$j$…$j$`). Si sale de `pendientes`, borra esa fila en la misma consulta.
6. Comprueba con `select id, nombre from recetas where id = '…'` y cuenta a Alejandro en dos líneas qué has añadido y qué has adaptado.

## No hagas

- No inventes ingredientes raros ni marcas.
- No pongas recomendaciones médicas nuevas: solo las que están en los perfiles.
