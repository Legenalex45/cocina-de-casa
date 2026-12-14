/* Sesiones guiadas de deporte y movimientos que Alejandro va aprendiendo.
   Solo datos: la lógica está en app.js (sección «sesiones guiadas»).
   Vídeos revisados el 14 dic 2026. Para añadir una sesión nueva basta con otra entrada en SESIONES. */

const YT = id => 'https://www.youtube.com/watch?v=' + id;

// Movimientos y pasos con seguimiento (me cuesta / regular / me sale)
const MOVS = [
  { id: 'ginga', g: 'Capoeira', n: 'Ginga', v: YT('Ticu4XkGqHo'), tip: 'Pie de atrás apoyado solo de punta, rodillas siempre algo dobladas y el brazo contrario delante de la cara. Peso repartido: si te caes hacia delante, vas demasiado tieso.' },
  { id: 'cocorinha', g: 'Capoeira', n: 'Cocorinha', v: YT('_IGKUM7lAcY'), tip: 'Cuclillas con los talones en el suelo si puedes, una mano protegiendo la cabeza y la otra cerca del suelo. Espalda recta, no te dejes caer.' },
  { id: 'esquiva-frente', g: 'Capoeira', n: 'Esquiva de frente', v: YT('Bb65bPR1Fq0'), tip: 'Bajas el tronco hacia delante con las piernas abiertas, brazo protegiendo la cara. Mira siempre al frente, nunca al suelo.' },
  { id: 'esquiva-lateral', g: 'Capoeira', n: 'Esquiva lateral', v: YT('oJ6MKke0N_c'), tip: 'Desde la ginga, bajas hacia un lado doblando esa rodilla; la otra pierna queda estirada. La mano de ese lado cerca del suelo y la otra en la cara.' },
  { id: 'quebrada', g: 'Capoeira', n: 'Quebrada', v: YT('qv8nmA9mjqI'), tip: 'Giras el tronco y lo bajas apartándote del ataque. Muévete con la cadera, no solo con la espalda.' },
  { id: 'negativa', g: 'Capoeira', n: 'Negativa', v: YT('IvvunWTC5HQ'), tip: 'Pierna de apoyo muy doblada, la otra estirada y baja, mano en el suelo y la otra protegiendo. Sube y baja despacio: aquí se trabaja mucho la pierna.' },
  { id: 'meia-lua-frente', g: 'Capoeira', n: 'Meia lua de frente', v: YT('UzG2bNa4CrE'), tip: 'Pierna estirada que dibuja un arco de fuera a dentro delante de ti. Despacio y controlada: la altura llega sola con la flexibilidad.' },
  { id: 'queixada', g: 'Capoeira', n: 'Queixada', v: YT('PlBgKJLubgE'), tip: 'Giras el tronco hacia un lado y la pierna de atrás sube en arco de dentro a fuera. Gira sobre la punta del pie de apoyo para no forzar la rodilla.' },
  { id: 'martelo', g: 'Capoeira', n: 'Martelo', v: YT('PlBgKJLubgE'), tip: 'Patada con el empeine, de lado, girando la cadera. Empieza bajo, a la altura de la rodilla, y sube cuando salga limpio.' },
  { id: 'queda-quatro', g: 'Capoeira', n: 'Queda de quatro', v: YT('Ticu4XkGqHo'), tip: 'Te sientas hacia atrás apoyando las manos detrás, con los dedos hacia fuera. Baja controlado, sin dejarte caer sobre las muñecas.' },
  { id: 'role', g: 'Capoeira', n: 'Rolê', v: YT('Ticu4XkGqHo'), tip: 'Giro por el suelo apoyando manos y pies, mirando siempre al compañero. Despacio al principio, cuidando las muñecas.' },
  { id: 'au', g: 'Capoeira', n: 'Aú (rueda)', v: YT('L_IbMPlaPQk'), tip: 'Primero apoyos de manos y pateos contra la pared. Mira al suelo entre las manos y empuja con los hombros. Deja 2 horas desde la última comida.' },
  { id: 'ponte', g: 'Capoeira', n: 'Ponte (puente)', v: null, tip: 'Desde tumbado boca arriba, empuja con pies y manos. Si aún no sube, haz solo el puente de glúteo (hombros en el suelo).' },
  { id: 'basico-linea', g: 'Salsa', n: 'Paso básico en línea', v: YT('wV8cDpJa2f4'), tip: 'Cuenta 1-2-3, 5-6-7: en el 4 y el 8 no pisas. Pasos cortos y peso en la parte delantera del pie.' },
  { id: 'marcha', g: 'Salsa', n: 'Marcha', v: YT('tE18rzWcnBE'), tip: 'Marchas en el sitio a tiempo de salsa. Rodillas sueltas: el movimiento de cadera sale de doblar y estirar las rodillas.' },
  { id: 'laterales', g: 'Salsa', n: 'Laterales', v: YT('tE18rzWcnBE'), tip: 'Abres hacia un lado en el 1 y en el 5. Vuelve siempre al centro; no te desplaces.' },
  { id: 'cruzado-atras', g: 'Salsa', n: 'Cruzado atrás', v: YT('tE18rzWcnBE'), tip: 'El pie cruza por detrás del otro, de punta. Mantén los hombros quietos y de frente.' },
  { id: 'linea', g: 'Salsa', n: 'Paso de línea (Lau Dance)', v: YT('tE18rzWcnBE'), tip: 'Adelante y atrás sobre una línea imaginaria. Pasos cortos: si das zancadas, pierdes el tiempo.' },
  { id: 'giro-derecha', g: 'Salsa', n: 'Giro a la derecha', v: YT('p7Ns9DY7U70'), tip: 'Preparas en el 1-2-3 y giras en el 5-6-7 sobre la punta de los pies. Fija la mirada en un punto y gira la cabeza la última para no marearte.' },
  { id: 'giro-izquierda', g: 'Salsa', n: 'Giro a la izquierda', v: YT('BuixLDzJ2qE'), tip: 'Igual que el de la derecha pero al revés. Brazos cerca del cuerpo para girar más fácil.' },
  { id: 'pasos-libres', g: 'Salsa', n: 'Pasos libres (shines)', v: YT('f5BwH05o5vM'), tip: 'Pasos sueltos sin pareja. Apréndelos de uno en uno y luego encadénalos cada 8 tiempos.' }
];

// Bloques reutilizables
const CALENTAR = {
  t: 'Calentamiento', min: 8,
  como: ['Círculos de tobillos, 10 por lado.', 'Círculos de rodillas con las manos en ellas, 10 a cada lado.', 'Círculos amplios de cadera, 10 a cada lado.', 'Giros de tronco suaves y gato-vaca a cuatro patas, 10.', 'Círculos de hombros adelante y atrás, 10 de cada.', 'Muñecas: círculos y apoyos suaves en el suelo, 30 s (las vas a usar en los apoyos).', '2 minutos de ginga lenta para subir pulsaciones.'],
  trabaja: 'Tobillos, rodillas, cadera, columna, hombros y muñecas: todas las articulaciones que vas a usar.',
  notar: 'Calor en el cuerpo, las articulaciones más sueltas y la respiración un poco más rápida. Al acabar deberías poder hablar sin problema.',
  parar: 'Si una articulación duele (no tirantez, dolor), haz ese movimiento más pequeño o sáltalo.',
  videos: [['Calentamiento articular de todo el cuerpo (3 min)', YT('5aAkskctYGY')], ['30 ejercicios de movilidad, capoeira flow (5 min)', YT('OEiU65hTxJE')]]
};
const ESTIRAR = {
  t: 'Estiramientos', min: 8,
  como: ['Isquios (detrás del muslo): sentado, piernas estiradas, lleva el pecho hacia las rodillas. 45 s.', 'Aductores (cara interna del muslo): postura de rana a cuatro patas, rodillas abiertas, cadera hacia atrás. 45 s.', 'Flexor de cadera: zancada baja con la rodilla de atrás en el suelo, empuja la cadera hacia delante. 45 s por lado.', 'Cuádriceps: de pie o tumbado de lado, talón al glúteo. 30 s por lado.', 'Pecho y hombro: brazo apoyado en una pared, gira el cuerpo hacia fuera. 30 s por lado.'],
  trabaja: 'Las piernas y la cadera (lo que más trabaja la capoeira) y el pecho y los hombros.',
  notar: 'Tirantez suave en el centro del músculo, como un 3 o 4 sobre 10. Respira lento: con cada salida de aire bajas un poco más.',
  parar: 'Si notas el tirón en la rodilla, la espalda baja o un pinchazo, sal de la postura. No se rebota.',
  videos: [['Estiramientos de todo el cuerpo después de entrenar (12 min)', YT('YQQfhILVR7c')], ['10 minutos de estiramiento completo (Anabel Otero)', YT('02scBFmuoPA')]]
};

// Sesiones guiadas: tipo = chip de deporte que se marca al guardarla
const SESIONES = [
  { id: 'capoeira-a', n: 'Capoeira A: ginga, esquivas y patadas', tipo: 'Capoeira', bloques: [
    CALENTAR,
    { t: 'Ginga', min: 10, movs: ['ginga'], como: ['Mira primero el curso de principiantes hasta la ginga.', '3 bloques de 2 minutos de ginga con 1 minuto de descanso.', 'El primero lento y mirándote en un espejo o grabándote; los otros dos a ritmo de música.'], trabaja: 'Piernas, glúteos y coordinación. Es la base de todo lo demás.', notar: 'Piernas cargadas y algo de sudor. Te tiene que salir suelta, sin pensar en cada paso.', parar: 'Molestia en la rodilla de delante: abre un poco más los pies y no dejes que la rodilla pase de la punta.', videos: [['Curso gratuito de capoeira, principiantes (25 min)', YT('Ticu4XkGqHo')]] },
    { t: 'Esquivas', min: 10, movs: ['cocorinha', 'esquiva-frente', 'esquiva-lateral', 'negativa'], como: ['Mira el vídeo de 1 minuto de cada esquiva antes de hacerla.', '10 repeticiones de cada una por lado, saliendo y volviendo a la ginga.', 'Al final, 1 minuto mezclándolas como si te atacaran.'], trabaja: 'Piernas (sobre todo la negativa), cadera y espalda.', notar: 'Muslos ardiendo un poco. Es normal en la negativa.', parar: 'Si la tripa o la cicatriz molestan al doblarte, haz las esquivas menos profundas.', videos: [['Cocorinha', YT('_IGKUM7lAcY')], ['Esquiva de frente', YT('Bb65bPR1Fq0')], ['Esquiva lateral', YT('oJ6MKke0N_c')], ['Negativa', YT('IvvunWTC5HQ')]] },
    { t: 'Patadas', min: 12, movs: ['meia-lua-frente', 'queixada', 'martelo'], como: ['3 series de 8 por lado de cada patada, despacio y controladas.', 'Altura cómoda: mejor baja y limpia que alta y torcida.', 'Últimos 3 minutos: ginga, meia lua de frente, cocorinha y vuelta a la ginga, sin parar.'], trabaja: 'Cadera, glúteo medio, aductores y equilibrio.', notar: 'Cadera caliente y algo de cansancio en la pierna de apoyo.', parar: 'Si notas pinchazo en la ingle, baja la altura de la patada.', videos: [['Meia lua de frente', YT('UzG2bNa4CrE')], ['15 patadas para principiantes', YT('PlBgKJLubgE')]] },
    { t: 'Acondicionamiento', min: 12, como: ['Circuito de 3 vueltas: 40 s de trabajo y 20 s de descanso por ejercicio.', 'Sentadilla bajando a cocorinha.', 'Flexiones (con rodillas apoyadas si hace falta).', 'Plancha con giro de cadera.', 'Zancada atrás alterna.', 'Ginga rápida.'], trabaja: 'Piernas, glúteos, pecho, hombros y abdomen.', notar: 'Respiración fuerte pero puedes decir frases cortas. Dureza de 7 sobre 10.', parar: 'Si la plancha molesta en la tripa o la cicatriz, cámbiala por más sentadillas y pregúntalo en digestivo.' },
    ESTIRAR
  ] },
  { id: 'capoeira-b', n: 'Capoeira B: suelo y flexibilidad', tipo: 'Capoeira', aviso: 'Deja unas 2 horas desde la última comida: hay movimientos con la cabeza abajo y el ardor puede empeorar.', bloques: [
    CALENTAR,
    { t: 'Repaso de ginga y esquivas', min: 10, movs: ['ginga', 'cocorinha', 'esquiva-lateral', 'negativa'], como: ['2 minutos de ginga.', 'Ginga con esquivas a tu aire, 3 bloques de 2 minutos.'], trabaja: 'Piernas y coordinación.', notar: 'Que te salen con menos esfuerzo que el primer día.' },
    { t: 'Suelo', min: 15, movs: ['queda-quatro', 'role', 'au', 'ponte'], como: ['Queda de quatro: 10 de cada lado.', 'Rolê: 10 de cada lado, despacio.', 'Preparación del aú: apoyos de manos y pateos contra la pared, 5 × 5. El aú completo, desde la semana 3.', 'Ponte: 5 × 15 s (o puente de glúteo si aún no sube).'], trabaja: 'Hombros, muñecas, brazos, abdomen y espalda.', notar: 'Hombros y brazos cansados. Algo de mareo al subir de golpe es normal: levántate despacio.', parar: 'Dolor en la muñeca: apoya sobre los puños o descansa. Ardor fuerte: deja las posturas con la cabeza abajo para otro día.', videos: [['Aú de frente', YT('L_IbMPlaPQk')], ['Curso gratuito de capoeira, principiantes', YT('Ticu4XkGqHo')]] },
    { t: 'Acondicionamiento', min: 10, como: ['Pino apoyado en la pared, 3 × 20 s.', 'Cocorinha quieta, 3 × 30 s.', 'Escalador lento, 3 × 30 s.'], trabaja: 'Hombros, piernas y abdomen.', notar: 'Hombros cargados y piernas temblando un poco en la cocorinha.', parar: 'Ardor o mareo en el pino: cámbialo por plancha con los pies en el suelo.' },
    { t: 'Flexibilidad larga', min: 15, como: ['Postura 90/90 de cadera, 1 min por lado.', 'Pancake: sentado con las piernas abiertas, llevas el pecho hacia delante, 1 min.', 'Paloma, 1 min por lado.', 'Puente con apoyo, 3 × 20 s.', 'Gato-vaca, 1 min para soltar la espalda.'], trabaja: 'Cadera, aductores, glúteos y espalda: lo que más necesitas para las patadas.', notar: 'Tirantez de 3 o 4 sobre 10. Con los días tienes que llegar un poco más lejos.', parar: 'Dolor en la rodilla en la paloma o el 90/90: sube la cadera con un cojín.', videos: [['7 minutos de movilidad de cadera (PhysioWods)', YT('cIRT0DbbpjE')]] }
  ] },
  { id: 'salsa-2', n: 'Salsa: giros y pasos libres', tipo: 'Salsa', bloques: [
    { t: 'Calentamiento con música', min: 5, como: ['Pon una salsa tranquila.', 'Círculos de tobillos, rodillas, cadera y hombros al ritmo.', 'Paso básico suave hasta que la canción acabe.'], trabaja: 'Tobillos, rodillas y cadera.', notar: 'Cuerpo suelto y el ritmo dentro.' , videos: [['Calentamiento articular (3 min)', YT('5aAkskctYGY')]] },
    { t: 'Repaso de lo que sabes', min: 10, movs: ['basico-linea', 'marcha', 'laterales', 'cruzado-atras', 'linea'], como: ['Una canción entera cambiando de paso cada 8 tiempos.', 'Si te pierdes, vuelve al básico y engánchate en el siguiente 1.'], trabaja: 'Ritmo y memoria de los pasos.', notar: 'Que cambias de paso sin parar la música.' },
    { t: 'Giros', min: 15, movs: ['giro-derecha', 'giro-izquierda'], como: ['10 giros a la derecha despacio, contando.', 'Aprende el giro a la izquierda con el vídeo.', 'Termina alternando: básico, giro derecha, básico, giro izquierda.'], trabaja: 'Equilibrio y control del tronco.', notar: 'Algo de mareo al principio. Se pasa fijando la mirada en un punto.', parar: 'Si te mareas mucho, para 30 s y sigue más despacio.', videos: [['Giro a la derecha e izquierda (Salsaventura)', YT('BuixLDzJ2qE')], ['Giro a la izquierda (Alfonso y Mónica)', YT('X7FMm7UU2fE')]] },
    { t: 'Pasos libres nuevos', min: 15, movs: ['pasos-libres'], como: ['Sigue el vídeo paso a paso, pausando las veces que haga falta.', 'Cada paso, primero sin música y luego con música.'], trabaja: 'Coordinación de pies y cadera.', notar: 'Gemelos y tobillos algo cargados.', videos: [['5 pasos libres básicos de salsa (Viaje de Éxito)', YT('f5BwH05o5vM')]] },
    { t: 'Mini coreo y grabación', min: 5, como: ['8 tiempos de básico, giro a la derecha, 8 de cruzado atrás, giro a la izquierda y un paso libre.', 'Grábate una vez con el móvil y mírate: ¿hombros quietos?, ¿vas a tiempo?'], trabaja: 'Juntarlo todo.', notar: 'Que sale seguido, aunque no sea perfecto.' },
    { t: 'Estiramientos', min: 5, como: ['Gemelos contra la pared, 30 s por lado.', 'Cuádriceps de pie, 30 s por lado.', 'Flexor de cadera en zancada, 30 s por lado.'], trabaja: 'Piernas y cadera.', notar: 'Tirantez suave, nunca dolor.' }
  ] },
  { id: 'movilidad-15', n: 'Movilidad exprés (15 min)', tipo: 'Movilidad', bloques: [
    { t: 'Movilidad de todo el cuerpo', min: 10, como: ['Sigue el vídeo entero a tu ritmo.'], trabaja: 'Columna, cadera, hombros y tobillos.', notar: 'Cuerpo más suelto que al empezar.', videos: [['Rutina de movilidad de 10 minutos (PhysioWods)', YT('N8iG4-VvJ-s')]] },
    { t: 'Cadera', min: 5, como: ['90/90 de cadera, 1 min por lado.', 'Zancada baja con giro de tronco, 1 min por lado.', 'Cocorinha quieta, 1 min.'], trabaja: 'Cadera: la llave para las patadas y para estar menos rígido de tanto estar sentado.', notar: 'Tirantez suave en la ingle y el glúteo.' }
  ] },
  { id: 'plan-b', n: 'Plan B de examen (20 min)', tipo: 'Capoeira', bloques: [
    { t: 'Ginga', min: 5, movs: ['ginga'], como: ['1 min de movilidad de tobillos, rodillas y cadera.', '4 min de ginga con música.'], trabaja: 'Piernas y coordinación.', notar: 'Que entras en calor.' },
    { t: 'Circuito', min: 10, como: ['2 vueltas: 40 s de trabajo y 20 s de descanso.', 'Sentadilla a cocorinha, flexiones, zancada atrás, ginga rápida y negativa alterna.'], trabaja: 'Todo el cuerpo.', notar: 'Dureza de 6 o 7 sobre 10.', parar: 'Si has dormido menos de 6 horas, hazlo a ritmo suave.' },
    { t: 'Estiramientos', min: 5, como: ['Isquios, flexor de cadera y aductores, 1 min cada uno.'], trabaja: 'Piernas y cadera.', notar: 'Tirantez suave.' }
  ] }
];
