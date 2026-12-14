---
name: revision-salud
description: Revisa la semana de salud de Alejandro (pasos, sueño, pulso, peso, cintura y hábitos de la tabla salud) frente a las metas de su plan y propone un único ajuste. Úsala los domingos o cuando Alejandro pregunte cómo va.
---

# Revisión de salud

## Metas del plan (noviembre de 2026)

- Peso de partida 87 kg (165 cm, mucha musculatura). Meta a 3 meses 82–83 kg; a 6 meses 78–80 kg. Ritmo sano: unos 0,5 kg por semana; más de 1 kg por semana varias semanas = come demasiado poco.
- Cintura: bajar de 94 cm a la larga.
- Pasos: media de 7.000 el primer mes y 9.000 desde el tercero.
- Sueño: 7 h (7–7,5 h desde la semana 3). Acostarse antes de las 00:30.
- Hábitos diarios: sin dulces ni refrescos, pescado o legumbre, verdura en comida y cena, sin picar con la cena ligera, a la cama a su hora, movimiento.

## Pasos

1. `select * from salud where fecha >= current_date - 13 order by fecha` (dos semanas para comparar).
2. Calcula de la última semana: media de pasos, de sueño y de pulso en reposo; cambio de peso; % de cada hábito cumplido.
3. Compara con la semana anterior y con las metas.
4. Escribe a Alejandro, en tono cercano y sin sermones:
   - Una línea con lo mejor de la semana.
   - Tres cifras: pasos, sueño y peso (con su cambio).
   - El hábito más flojo.
   - **Un solo ajuste** concreto para la semana siguiente.
5. Si ve algo que encaje con una señal de alarma del plan (bajada muy rápida de peso, días sin comer, dolor fuerte), recuérdale hablar con su médico. No des diagnósticos.

## No hagas

- No cambies las metas por tu cuenta: si crees que hay que ajustarlas, propónlo.
- No guardes nada en la tabla `salud`: solo lees.

## Dónde lo ve Alejandro

Guarda el ajuste de la semana (2–3 frases, en tono cercano) en `salud_semana`: `insert into salud_semana (semana, texto) values (<lunes de la semana que empieza>, '…') on conflict (semana) do update set texto = excluded.texto`. Sale arriba en la pestaña Salud de la app.

Deporte: la app guarda en `salud.habitos.deporte_t` (lista: Capoeira, Salsa, Pádel, Vóley, Movilidad, Otro) y `salud.habitos.deporte_min` (minutos del día). Una sesión cuenta desde 15 min; la meta en época de exámenes es 3 sesiones por semana. Inclúyelo en las tres cifras si hay datos. Las sesiones guiadas quedan en `salud.habitos.sesiones` (nombre, hora de inicio y fin, minutos, dureza 1–10 y nota) y lo que aprende en `salud.habitos.mov` (id del movimiento → v: 1 me cuesta, 2 regular, 3 me sale, y nota). Los movimientos y sesiones están en `deporte.js`.

Metas actuales: tabla `metas` (`datos` jsonb). La app también guarda en `salud.habitos.barriga` (1 bien, 2 regular, 3 mal) y en `notas` lo que le sentó mal: úsalo para ver si algún plato se repite los días malos.
