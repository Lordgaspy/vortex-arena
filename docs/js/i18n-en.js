/**
 * Inglés. Tres niveles, en este orden (ver t() en i18n.js):
 *  1. EN: frases completas, tal cual.
 *  2. PATRONES: frases con datos (números, nombres), con expresiones regulares.
 *  3. FRASES: trozos que se sustituyen dentro de textos compuestos ("GARAJE · Contra Nilo..."),
 *     también en mayúsculas. Los nombres propios (piezas, rivales) no se traducen.
 */
/** Nombres de animal de las peonzas, en español (como en modelo.js) y en inglés. */
export const ANIMALES_EN = {
  León: 'Lion',
  Tigre: 'Tiger',
  Pantera: 'Panther',
  Erizo: 'Hedgehog',
  Armadillo: 'Armadillo',
  Pangolín: 'Pangolin',
  Tortuga: 'Tortoise',
  Lobo: 'Wolf',
  Camello: 'Camel',
  Rinoceronte: 'Rhino',
  Hipopótamo: 'Hippo',
  Abeja: 'Bee',
};
function conMayusculas(o) {
  const r = {};
  for (const [es, en] of Object.entries(o)) {
    r[es] = en;
    r[es.toUpperCase()] = en.toUpperCase();
  }
  return r;
}
const animal = s => ANIMALES_EN[s] ?? s;

export const EN = {
  // ---- Inicio y HTML
  'Vortex Arena · Combate de peonzas en el navegador': 'Vortex Arena · Spinning-top battles in your browser',
  'Combate de peonzas con física de verdad: lanza la tuya, empuja al rival y aguanta girando más que él.':
    'Spinning-top battles with real physics: launch yours, push your rival and keep spinning longer than them.',
  'Cómo se juega': 'How to play',
  'Teclado:': 'Keyboard:',
  'WASD o flechas para inclinar tu peonza, Espacio para la habilidad, R repite la ronda, M silencia y Esc vuelve atrás.':
    'WASD or arrow keys tilt your top, Space uses your skill, R restarts the round, M mutes and Esc goes back.',
  'Ratón o dedo:': 'Mouse or finger:',
  'mantén pulsado y arrastra hacia donde quieras ir. En el móvil hay joystick y botones en pantalla.':
    'press and drag where you want to go. On phones there is an on-screen joystick and buttons.',
  'Cómo se gana:': 'How to win:',
  'por Desgaste (el rival se para, 1 punto), Expulsión (sale por una tronera, 1 punto) o Estallido (su Integridad llega a 0, 2 puntos). La partida es a 3 puntos.':
    'by Spin-out (the rival stops, 1 point), Ring-out (it leaves through a gap, 1 point) or Burst (its Integrity hits 0, 2 points). First to 3 points wins.',
  'Tipos de peonza:': 'Top types:',
  'Ataque, Defensa, Resistencia o Equilibrio, según el estilo de tus piezas. El Ataque gana a la Resistencia, la Resistencia a la Defensa y la Defensa al Ataque; el Equilibrio aguanta contra todos.':
    'Attack, Defense, Stamina or Balance, from the style of your parts. Attack beats Stamina, Stamina beats Defense and Defense beats Attack; Balance holds up against all.',
  'Jugar contra IA': 'Play vs AI',
  'Crear sala online': 'Create online room',
  'Enter o Espacio: jugar contra la IA': 'Enter or Space: play vs AI',
  'Vortex Arena: juego de peonzas': 'Vortex Arena: spinning-top game',
  'Controles táctiles': 'Touch controls',
  'Joystick: arrastra para mover la peonza': 'Joystick: drag to move your top',
  Pausa: 'Pause',
  PAUSA: 'PAUSE',
  'Enlace de la sala': 'Room link',
  Volver: 'Back',
  Seguir: 'Resume',
  'Repetir lanzamiento': 'Redo launch',
  Rendirse: 'Give up',
  'Volver al garaje': 'Back to garage',
  'Sonido: sí': 'Sound: on',
  'Sonido: no': 'Sound: off',
  'Silenciar (M)': 'Mute (M)',
  'Efectos: todos': 'Effects: all',
  'Efectos: suaves': 'Effects: light',
  'Efectos: no': 'Effects: off',
  'Colores: normales': 'Colours: normal',
  'Colores: daltonismo': 'Colours: colour-blind',
  'Menú principal.': 'Main menu.',
  'Garaje: elige las piezas de tu peonza.': 'Garage: pick the parts of your top.',
  'Torneo: elige rival.': 'Tournament: pick a rival.',
  'Lanzamiento: elige ángulo y potencia.': 'Launch: pick angle and power.',
  '¡Combate!': 'Fight!',
  'Empate: ambas peonzas caen a la vez.': 'Draw: both tops fall at once.',
  'Repetición del final.': 'Replay of the finish.',
  Lanzar: 'Launch',
  Habilidad: 'Skill',
  Saltar: 'Skip',
  Abandonar: 'Quit',
  Jugar: 'Play',
  Jugador: 'Player',
  'Tu nombre': 'Your name',
  'Gira el móvil para ver el estadio en grande': 'Turn your phone sideways to see the stadium bigger',

  // ---- Online
  Cancelar: 'Cancel',
  'Copiar enlace': 'Copy link',
  '¡Copiado!': 'Copied!',
  'Partida online': 'Online match',
  'Tu rival verá tu IP pública: así funciona la conexión directa (WebRTC). Juega con gente que conozcas.':
    'Your rival will see your public IP: that is how the direct connection (WebRTC) works. Play with people you know.',
  'Ocultar mi IP (pasa por un servidor intermedio: más lento y puede fallar)': 'Hide my IP (goes through a relay server: slower and may fail)',
  'Volver al menú': 'Back to menu',
  'Creando sala…': 'Creating room…',
  'Conectando con el servidor de salas.': 'Connecting to the room server.',
  'Sala creada': 'Room created',
  'Envía este enlace a tu rival. La partida empieza en cuanto lo abra. Si cierras esta pestaña, la sala desaparece.':
    'Send this link to your rival. The match starts as soon as they open it. If you close this tab, the room is gone.',
  'Uniéndote a la sala…': 'Joining the room…',
  'Conectando con tu rival. Puede tardar unos segundos.': 'Connecting to your rival. It can take a few seconds.',
  'Jugar online': 'Play online',
  'Jugar en 3D': 'Play in 3D',
  // ---- Versión 3D (3d.html)
  'Vortex Arena 3D': 'Vortex Arena 3D',
  'Estadio de Vortex Arena en 3D': 'Vortex Arena stadium in 3D',
  Torneo: 'Tournament',
  Estadio: 'Stadium',
  Potencia: 'Power',
  Giro: 'Spin',
  Integridad: 'Integrity',
  Agilidad: 'Agility',
  Peso: 'Weight',
  Tú: 'You',
  Salir: 'Leave',
  anterior: 'previous',
  siguiente: 'next',
  'Empezar torneo': 'Start tournament',
  'Peonzas listas para jugar': 'Ready-made tops',
  'Elige tu peonza': 'Choose your top',
  '¡Al combate!': 'Fight!',
  'Preparar tu peonza': 'Prepare your top',
  'Próximo rival': 'Next rival',
  '¡Campeón!': 'Champion!',
  Eliminado: 'Eliminated',
  'Potencia fijada': 'Power locked',
  'Apunta y fija la potencia': 'Aim and lock the power',
  'Rendirse cuesta una vida del torneo.': 'Giving up costs a tournament life.',
  Ajustes: 'Settings',
  'Versión 2D': '2D version',
  'Cámara: TV': 'Camera: TV',
  'Cámara: desde arriba': 'Camera: from above',
  'Calidad: auto, alta': 'Quality: auto, high',
  'Calidad: auto, media': 'Quality: auto, medium',
  'Calidad: auto, baja': 'Quality: auto, low',
  'Calidad: alta': 'Quality: high',
  'Calidad: media': 'Quality: medium',
  'Calidad: baja': 'Quality: low',
  'Tu navegador no está usando la tarjeta gráfica y el 3D irá lento. Activa la aceleración por hardware en sus ajustes.':
    'Your browser is not using the graphics card, so 3D will be slow. Turn on hardware acceleration in its settings.',
  'Calidad: mínima': 'Quality: lowest',
  'Calidad: auto, mínima': 'Quality: auto, lowest',
  'No se ha podido iniciar el 3D: este navegador no tiene WebGL 2 activado.':
    "The 3D version couldn't start: WebGL 2 is not enabled in this browser.",
  'Así te verá tu rival.': 'This is how your rival will see you.',
  'Crear sala': 'Create room',
  'Te han invitado a una partida': "You've been invited to a match",
  'Escribe tu nombre y entra.': 'Type your name and join.',
  Unirme: 'Join',
  'El enlace de la sala no es válido. Pide a tu amigo que te lo envíe otra vez.':
    'The room link is not valid. Ask your friend to send it again.',
  'La sala no existe o ya se cerró. Pide a tu amigo un enlace nuevo.': "The room doesn't exist or is closed. Ask your friend for a new link.",
  'Ese código de sala ya está en uso. Crea otra sala.': 'That room code is already in use. Create another room.',
  'El enlace de la sala no es válido.': 'The room link is not valid.',
  'Se perdió la conexión con el servidor de salas. Revisa tu conexión a internet.':
    'Lost connection to the room server. Check your internet connection.',
  'El servidor de salas no responde. Prueba de nuevo en un rato.': 'The room server is not responding. Try again later.',
  'Se perdió la conexión con el servidor de salas.': 'Lost connection to the room server.',
  'Tu navegador no admite WebRTC. Prueba con Chrome, Firefox o Edge actualizados.':
    "Your browser doesn't support WebRTC. Try an up-to-date Chrome, Firefox or Edge.",
  'No se pudo conectar directamente con el otro ordenador. Suele pasar en redes de instituto, empresa o datos móviles que bloquean WebRTC. Probad otra red (por ejemplo, la de casa).':
    "Couldn't connect directly to the other computer. This happens on school, office or mobile networks that block WebRTC. Try another network (your home one, for example).",
  'No se pudo cargar el modo online. Recarga la página.': "Couldn't load online mode. Reload the page.",
  'La sala ya está llena: solo caben dos jugadores.': 'The room is full: only two players fit.',
  'El otro jugador tiene otra versión del juego. Recargad los dos la página.':
    'The other player has a different version of the game. Both of you, reload the page.',
  'El otro jugador ha salido de la sala.': 'The other player left the room.',
  'Al reconectar contestó alguien que no es el host de la partida (no conoce el secreto de la sala). Por seguridad se ha cortado. Pedid un enlace nuevo.':
    "On reconnecting, someone who isn't the match host answered (they don't know the room secret). It was cut off for safety. Ask for a new link.",
  'El host no responde. Puede que haya cerrado la pestaña.': 'The host is not responding. They may have closed the tab.',
  'Se ha perdido la conexión con el otro jugador.': 'Lost connection to the other player.',

  // ---- Menú, torneo y garaje
  'Elige cómo quieres jugar': 'Choose how to play',
  'COMBATE RÁPIDO': 'QUICK MATCH',
  'Una partida a 3 puntos contra una IA al azar': 'A 3-point match against a random AI',
  Dificultad: 'Difficulty',
  DIFICULTAD: 'DIFFICULTY',
  TORNEO: 'TOURNAMENT',
  '4 rivales cada vez más duros, cada uno en su estadio. Tienes 3 vidas.':
    '4 rivals, each tougher than the last, each in their own stadium. You have 3 lives.',
  'Antes de cada combate ves su peonza: elige tus piezas para contrarrestarla.':
    'Before each fight you see their top: pick your parts to counter it.',
  'Aún no has jugado ningún torneo': "You haven't played a tournament yet",
  '↑ ↓  Elegir fila      ← →  Cambiar      ENTER  Jugar      (o toca las tarjetas)':
    '↑ ↓  Choose row      ← →  Change      ENTER  Play      (or tap the cards)',
  '¡CAMPEÓN!': 'CHAMPION!',
  ELIMINADO: 'ELIMINATED',
  'ENTER: volver al menú': 'ENTER: back to menu',
  'ENTER  Preparar tu peonza      ESC  Abandonar torneo': 'ENTER  Prepare your top      ESC  Leave tournament',
  'PRÓXIMO RIVAL': 'NEXT RIVAL',
  VENCIDO: 'DEFEATED',
  '↑ ↓  Categoría o tipo     ← →  Cambiar     ENTER  ¡Al combate!     ESC  Volver     (o toca tarjetas y peonza)':
    '↑ ↓  Part or type     ← →  Change     ENTER  Fight!     ESC  Back     (or tap cards and top)',
  'Plana = órbita agresiva y gasta RPM  ·  Aguja = centro y aguanta  ·  Bola = equilibrio':
    'Flat = aggressive orbit, burns RPM  ·  Needle = stays centred, lasts  ·  Ball = balance',
  AGILIDAD: 'AGILITY',
  PESO: 'WEIGHT',
  'Consejo: aguanta en el centro con resistencia y deja que gaste sus RPM.':
    'Tip: hold the centre with stamina and let it burn its RPM.',
  'Consejo: una defensa no sale fácil; gánale por resistencia o búscale el estallido.':
    "Tip: a defense won't leave easily; outlast it or go for the burst.",
  'Consejo: el ataque rompe a la resistencia; no le dejes girar tranquilo.':
    "Tip: attack breaks stamina; don't let it spin in peace.",
  'Consejo: rival flexible; cualquier combo sólido sirve.': 'Tip: flexible rival; any solid combo works.',

  // ---- Lanzamiento, combate y finales
  'PREPARA EL LANZAMIENTO': 'GET READY TO LAUNCH',
  POTENCIA: 'POWER',
  LANZAMIENTO: 'LAUNCH',
  'EN POSICIÓN': 'IN POSITION',
  'Recto al centro': 'Straight to the centre',
  'Inclinado · a favor del giro': 'Angled · with the spin',
  'Inclinado · contra el giro': 'Angled · against the spin',
  'ESPACIO / toque  fijar potencia': 'SPACE / tap  lock power',
  '← / →    ajustar ángulo': '← / →    adjust angle',
  '¡YA!': 'GO!',
  '¡A GIRAR!': 'SPIN IT!',
  '¡LISTO!': 'READY!',
  '¡ESPACIO!': 'SPACE!',
  '¡TAMBALEO!': 'WOBBLE!',
  'Ambas peonzas caen a la vez · sin puntos': 'Both tops fall at once · no points',
  'R / ENTER: ver resultado': 'R / ENTER: see result',
  'R / ENTER: siguiente ronda': 'R / ENTER: next round',
  'R / ENTER: volver al garaje': 'R / ENTER: back to garage',
  'R / ENTER: volver al torneo': 'R / ENTER: back to tournament',
  '¡Has ganado el torneo! Eres el nuevo campeón.': "You've won the tournament! You're the new champion.",
  VICTORIA: 'VICTORY',
  DERROTA: 'DEFEAT',
  EMPATE: 'DRAW',
  TÚ: 'YOU',
  INTEGRIDAD: 'INTEGRITY',
  RPM: 'RPM',
  'WASD / Flechas   mover tu peonza': 'WASD / Arrows   move your top',
  'Ratón o dedo: mantén y arrastra': 'Mouse or finger: hold and drag',
  'ESPACIO   habilidad (espíritu 100%)': 'SPACE   skill (spirit 100%)',
  'ESC  salir de la sala   M  sonido': 'ESC  leave room   M  sound',
  'ESC  pausa   M  sonido': 'ESC  pause   M  sound',
  'R  repetir salida   ESC  pausa   M  sonido': 'R  redo launch   ESC  pause   M  sound',
  'ENTER o toque: saltar': 'ENTER or tap: skip',
  ESTALLADA: 'BURST',
  PARADA: 'STOPPED',
  FUERA: 'OUT',
  // Animales de las peonzas (modelo.js, ANIMALES). Van aquí y no en FRASES para que no se traduzcan
  // dentro de los nombres de pieza ("Cangrejo Titán" sigue igual). El garaje los pinta en mayúsculas.
  ...conMayusculas(ANIMALES_EN),
  // Iguales en los dos idiomas
  Normal: 'Normal',
  'VORTEX ARENA': 'VORTEX ARENA',
};

/** [expresión, sustitución] para textos con datos. */
/** @type {Array<[RegExp, string | ((...grupos: string[]) => string)]>} */
export const PATRONES = [
  [/^Ángulo: (-?\d+)º$/, 'Angle: $1º'],
  [/^\+(\d+) PUNTOS? PARA TI$/, '+$1 POINT(S) FOR YOU'],
  [/^\+(\d+) PUNTOS? PARA TU RIVAL$/, '+$1 POINT(S) FOR YOUR RIVAL'],
  [/^\+(\d+) PUNTOS? PARA LA IA$/, '+$1 POINT(S) FOR THE AI'],
  [/^Tu (.+) domina la arena\.$/, (m, a) => `Your ${animal(a)} rules the arena.`],
  [/^La IA \((.+)\) se lleva la partida\. Ajusta tu combo en el garaje\.$/, 'The AI ($1) takes the match. Tweak your combo in the garage.'],
  [/^Sin vidas: quedas eliminado tras vencer a (\d+) rivales\.$/, 'Out of lives: eliminated after beating $1 rivals.'],
  [/^Siguiente rival: (.+)$/, 'Next rival: $1'],
  [/^Pierdes una vida\. Te quedan (\d+)\. Prueba otro combo\.$/, 'You lose a life. $1 left. Try another combo.'],
  [/^Peso ([\d.]+) g   ·   Fricción ([\d.]+)   ·   Agresividad ([\d.]+)   ·   Impacto ([\d.]+)$/, 'Weight $1 g   ·   Friction $2   ·   Aggression $3   ·   Impact $4'],
  [/^Récord: (\d+) \/ 4 rivales   ·   Torneos ganados: (\d+)$/, 'Best: $1 / 4 rivals   ·   Tournaments won: $2'],
  [/^Récord: (\d+)   ·   Torneos ganados: (\d+)$/, 'Best: $1   ·   Tournaments won: $2'],
  [/^Rivales vencidos: (\d+) \/ (\d+)$/, 'Rivals beaten: $1 / $2'],
  [/^RONDA (\d+)  ·  a (\d+) pts$/, 'ROUND $1  ·  first to $2'],
  [/^ESPACIO   habilidad \(espíritu (\d+)%\)$/, 'SPACE   skill (spirit $1%)'],
  [/^Se cortó la conexión con (.+) · reconectando… (\d+) s$/, 'Connection to $1 lost · reconnecting… $2 s'],
  [
    /^ONLINE · (.+) contra (.+?)( · \d+ ms)?( · Esperando a que tu rival elija peonza…| · Esperando a que tu rival siga…| · Tu rival tiene el juego en segundo plano: la partida sigue cuando vuelva)?$/,
    (m, a, b, p = '', e = '') =>
      `ONLINE · ${a} vs ${b}${p}${
        {
          '': '',
          ' · Esperando a que tu rival elija peonza…': ' · Waiting for your rival to pick a top…',
          ' · Esperando a que tu rival siga…': ' · Waiting for your rival to continue…',
        }[e] ?? ' · Your rival has the game in the background: the match resumes when they return'
      }`,
  ],
  [/^Error de conexión \((.+)\)\.$/, 'Connection error ($1).'],
  [/^Marcador: tú (\d+), (la IA|tu rival) (\d+)\.$/, (m, a, q, b) => `Score: you ${a}, ${q === 'la IA' ? 'the AI' : 'your rival'} ${b}.`],
  [
    /^(Ganas|La IA gana|Tu rival gana) la ronda por (DESGASTE|EXPULSIÓN|ESTALLIDO) \((\d+) puntos?\)\.$/,
    (m, q, f, p) =>
      `${{ Ganas: 'You win', 'La IA gana': 'The AI wins', 'Tu rival gana': 'Your rival wins' }[q]} the round by ${{ DESGASTE: 'spin-out', EXPULSIÓN: 'ring-out', ESTALLIDO: 'burst' }[f]} (${p} point${p === '1' ? '' : 's'}).`,
  ],
  [/^(Victoria|Derrota): (\d+) a (\d+)\.$/, (m, v, a, b) => `${v === 'Victoria' ? 'Victory' : 'Defeat'}: ${a} to ${b}.`],
  [/^(\d+) rivales cada vez más duros/, '$1 rivals, each tougher than the last'],
];

/** [español, inglés] que se sustituyen dentro de textos compuestos. Los largos primero. */
const BASE = [
  ['GARAJE', 'GARAGE'],
  ['Combate rápido', 'Quick match'],
  ['Contra ', 'Against '],
  ['Estadio Clásico', 'Classic Stadium'],
  ['Estadio Plano', 'Flat Stadium'],
  ['Estadio Profundo', 'Deep Stadium'],
  ['Troneras anchas: el que más expulsiones da', 'Wide gaps: the most ring-outs'],
  ['Poca pendiente: combates largos, gana quien aguanta', 'Gentle slope: long fights, endurance wins'],
  ['Mucha pendiente y salidas difíciles: más estallidos', 'Steep slope and hard exits: more bursts'],
  ['Clásico', 'Classic'],
  ['Profundo', 'Deep'],
  ['Plano', 'Flat'],
  ['Habilidad: ', 'Skill: '],
  ['Estadio ', 'Stadium '],
  ['Tipo: ', 'Type: '],
  ['Impulso hacia el rival con x2 de impacto', 'Dash at the rival with x2 impact'],
  ['1,6 s inmune al daño a la integridad y mitad de retroceso', '1.6 s immune to integrity damage, half knockback'],
  ['Recupera un 25% de las RPM iniciales (1 vez por ronda)', 'Recovers 25% of starting RPM (once per round)'],
  ['Golpea fuerte y empuja a las troneras. Gana a Resistencia', 'Hits hard and pushes to the gaps. Beats Stamina'],
  ['Anclaje: casi no retrocede al chocar. Gana a Ataque', 'Anchor: barely knocked back. Beats Attack'],
  ['Gira más y los roces le dañan menos. Gana a Defensa', 'Spins longer, grazes hurt it less. Beats Defense'],
  ['Un poco de todo: aguanta contra cualquiera', 'A bit of everything: holds up against anyone'],
  ['Va a por ti sin pensar y se acerca demasiado a las troneras', 'Rushes you without thinking and gets too close to the gaps'],
  ['Lee el combate a ratos e intenta echarte por una tronera', 'Reads the fight now and then and tries to push you out'],
  ['Reacciona rápido, apunta a las troneras y solo choca si le conviene', 'Reacts fast, aims for the gaps and only clashes when it pays'],
  ['Anillo de Ataque', 'Attack Ring'],
  ['Disco de Peso', 'Weight Disk'],
  ['Punta de Rendimiento', 'Performance Tip'],
  ['Núcleo', 'Core'],
  ['ESPÍRITU', 'SPIRIT'],
  ['Embestida', 'Rush'],
  ['Escudo', 'Shield'],
  ['Renacer', 'Revive'],
  ['Campeón invicto', 'Unbeaten champion'],
  ['El aprendiz', 'The apprentice'],
  ['La muralla', 'The wall'],
  ['El cazador', 'The hunter'],
  ['Agresiva', 'Aggressive'],
  ['Defensiva', 'Defensive'],
  ['Equilibrada', 'Balanced'],
  ['Equilibrio', 'Balance'],
  ['Resistencia', 'Stamina'],
  ['Defensa', 'Defense'],
  ['Ataque', 'Attack'],
  ['Difícil', 'Hard'],
  ['Fácil', 'Easy'],
  ['IA ', 'AI '],
  ['REPETICIÓN', 'REPLAY'],
  ['DESGASTE', 'SPIN-OUT'],
  ['EXPULSIÓN', 'RING-OUT'],
  ['ESTALLIDO', 'BURST'],
  ['EMPATE', 'DRAW'],
  [' · online', ' · online'],
];
export const FRASES = [...BASE, ...BASE.map(([a, b]) => [a.toUpperCase(), b.toUpperCase()])]
  .filter(([a], i, arr) => arr.findIndex(([x]) => x === a) === i)
  .sort((x, y) => y[0].length - x[0].length);
