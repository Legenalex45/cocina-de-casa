---
name: menu-semanal
description: Genera el menú de la semana siguiente de Cocina de casa y su lista de la compra en Supabase, respetando cuotas, gustos y patologías. Úsala cada sábado o cuando Alejandro pida un menú nuevo.
---

# Menú semanal

## Pasos

1. Calcula el lunes de la semana a planificar (la siguiente si hoy es viernes, sábado o domingo; si no, la actual) en hora de Madrid.
2. Si ya existe `menus` para ese lunes y Alejandro no ha pedido rehacerlo, no lo toques: informa y para.
3. Lee `recetas`, `personas` y el menú de la semana anterior.
4. Elige 7 comidas y 7 cenas con las cuotas de `CLAUDE.md`:
   - Legumbre 2 comidas; pescado 3–4 (mínimo 2 azules: caballa, salmón, pez espada); carne 2–4; arroz o pasta 1–2; como mucho 2 `ocasional`. Si sale paella o arroz caldoso, recuerda que Alejandro no lo come.
   - Sin repetir plato. Sin repetir categoría dos días seguidos en la misma comida. Evita lo de la semana anterior.
   - Respeta `evita` de quien come en casa (`activo = true`). Ten en cuenta las fechas que Alejandro haya dicho que no come en casa.
   - Viernes o domingo, un plato de la Vega si lo hay.
5. Guarda: `insert into menus (semana, dias) values (…) on conflict (semana) do update set dias = excluded.dias, actualizado = now()`. `dias` = 7 objetos `{"comida": id, "cena": id}` de lunes a domingo.
6. Lista de la compra: no la calcules tú. La app la hace con el botón «Hacer la lista» (resta lo que hay en `despensa`, suma desayunos y meriendas de `basicos` y quita a quien no come un plato). Si hace falta dejarla hecha, avisa a Alejandro para que la genere desde la pestaña Compra.
7. Resume a Alejandro el menú en 7 líneas (día: comida / cena) y cuántos productos tiene la lista.
