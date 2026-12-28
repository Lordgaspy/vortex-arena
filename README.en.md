# 🌀 Vortex Arena

🇪🇸 [Versión en español](README.md)

[![CI](https://github.com/Lordgaspy/vortex-arena/actions/workflows/ci.yml/badge.svg)](https://github.com/Lordgaspy/vortex-arena/actions/workflows/ci.yml)
![Java 21](https://img.shields.io/badge/Java-21-orange?logo=openjdk)
![Tests](https://img.shields.io/badge/tests-Java%2061%20·%20web%20243-brightgreen)
[![MIT License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**A 2D spinning-top battle game** I first built in **plain Java 21** (Swing + Java2D) and then took to the
browser. It has spinning-top physics, an AI opponent, a tournament mode, special skills, slow-motion replays and
sound generated in code. No game engine and no libraries. The web version plays real public-domain metal
impacts (CC0, by Kenney; see the [credits](docs/sonidos/CREDITOS.md)); everything else is programmed.

![A real fight in the web version: the Lion launches from the lower left, uses its Rush and bursts the Tortoise; then the slow-motion replay](media/combate-en.gif)

### ▶ [Play it in your browser](https://Lordgaspy.github.io/vortex-arena/) · or run the Java version ([how](#running-it))

## About

I'm a first-year student of **Multiplatform Application Development (DAM)** in Spain. Vortex Arena started as
a way to practise what I learn in class (object-oriented programming, Java, data structures, good practices) on
something you can actually play. It grew into a full game with **layered architecture, design patterns,
automated tests and continuous integration**.

## What the web version adds

| | |
|---|---|
| 🧊 **3D version** | The same game with a new look: metal tops built from their real parts, shadows, glow and a broadcast-style camera. It lives at [`3d.html`](https://lordgaspy.github.io/vortex-arena/3d.html) with quick match, tournament, part-by-part garage, online by link, touch controls and both languages. |
| 🌐 **Online 1 vs 1** | Create a room, send the link and play from two computers with no server of my own (WebRTC via PeerJS). Each player picks a name, and if the connection drops the match waits 30 s for the other player to come back. Tested between two real computers ([#30](https://github.com/Lordgaspy/vortex-arena/issues/30)) and with E2E tests between two tabs in CI; it survives switching tabs, the guest reloading and drops of the room server. If you don't want the rival to see your public IP, tick *Hide my IP*. The host plays with no delay while the guest sees the fight about 150 ms late. |
| 🤖 **AI with 3 difficulties** | A rule-based system with its own inference engine (attack, dodge or hold) that decides from both tops' spin and Integrity and **recognises your play style**. Press `F3` during a fight and it explains which rule fired and why. See [how I applied my AI course](#knowledge-based-ai-ai-course). |
| 🧩 **Top types** | Attack, Defense, Stamina and Balance, from the style of your parts. They form a cycle: Attack beats Stamina, Stamina beats Defense (grazes hurt it less) and Defense beats Attack (it barely gets knocked back), each around 63 %. Balance sits at 45-47 % against all. Both tops launch at 150° and 30°, between two gaps, so neither side has an edge. |
| 🦁 **Animals** | Every top is named after an animal of its type: predators for Attack (Lion, Tiger, Panther), armour or spines for Defense (Hedgehog, Armadillo, Pangolin), endurance for Stamina (Tortoise, Wolf, Camel) and animals that only fight when provoked for Balance (Rhino, Hippo, Bee). The Core picks which one. When you use your skill, its animal flashes above the top (hand-made outlines in `docs/js/siluetas.js`). |
| ♿ **Accessibility** | *Colours* button (or C key) with a colour-blind palette (Okabe-Ito), the type letter next to each top (A, D, S, B) and an `aria-live` region that announces phase, score and result to screen readers. Full keyboard play and light effects when the system asks for reduced motion. |
| ✨ **Effects** | Sparks, screen shake, a trail in the type colour that glows brighter the faster the top spins, and a slow-motion zoom on the final blow. *Effects* button (or E key): all, light (no shake or zoom, for slow phones or motion sickness) or off. They never change the match: they have their own randomness. |
| 📱 **Mobile** | Virtual joystick and buttons that only appear on touch screens. The layout fits the phone screen; landscape plays best. |
| 🗣️ **ES / EN** | Starts in your browser's language, and you can switch. |

![Two tops clashing in the 3D version](media/13-3d.jpg)

## How to play

| | |
|---|---|
| ![Start screen](media/10-inicio-en.png) | ![Garage](media/02-garaje-en.png) |
| **Start**: how to play and which mode to enter (ES / EN) | **Garage**: build your top from 4 parts (81 combinations) |

| | |
|---|---|
| ![Online room created](media/11-online-sala-en.png) | ![Online fight seen from both windows](media/12-online-en.png) |
| **Online**: create a room and send the link | The same fight in both windows: each player sees their own top as "YOU" |

First to 3 points wins the match.

| Finish | How | Points |
|---|---|---|
| **Spin-out** | The rival top runs out of spin | 1 |
| **Ring-out** | You knock it out through one of the 3 gaps in the rim | 1 |
| **Burst** | Its Integrity reaches 0 after the clashes | 2 |

Each top is built from a *Core*, an *Attack Ring*, a *Weight Disk* and a *Tip* (81 combinations). Each core has
a skill: **Rush** (double-impact dash), **Shield** (1.6 s without Integrity damage) or **Revive** (25 % of the
spin back, once per round). Types form a cycle, **Attack** > **Stamina** > **Defense** > **Attack**: Defense
has *Anchor* (70 % less knockback) and slow grazes do less damage to Stamina. Stadiums: **Classic** (wide gaps,
most ring-outs), **Flat** (gentle slope, longer fights) and **Deep** (steep slope and hard exits, more bursts).
In the web version about half the fights end in Spin-out, three in ten in Ring-out and one in five in Burst.

**Controls:** `WASD`/arrows or drag with the mouse or finger to steer · `SPACE` skill · `R` restart the round (web: only in the first 1.5 s of a quick match) ·
`ESC` back (web: pauses a match) · `M` mute · `F3` FPS/UPS and explain the AI (web).

## Running it

```bash
git clone https://github.com/Lordgaspy/vortex-arena.git
cd vortex-arena
./run.sh                          # Java version (needs JDK 21)
./test.sh                         # 61 JUnit 5 tests
node --test test/web/*.test.mjs   # web tests (Node 22, nothing to install)
(cd test/e2e && npm ci && npx playwright install chromium && node e2e.cjs)   # E2E in Chromium: AI and online
python3 -m http.server -d docs    # web version at http://localhost:8000
```

## Architecture

Java: `view → game → physics / ai → model`, with the State, Memento and Observer patterns, a fixed-step game loop
and dependency injection for deterministic tests. The web version follows the same idea with ES modules and no
bundler:

```mermaid
flowchart LR
  main[main.js<br/>fixed-step loop] --> partida[partida.js<br/>phases and score]
  main --> render[render/<br/>canvas, HUD, screens]
  partida --> fisica[fisica.js] & ia[ia.js<br/>perception and movement]
  partida --> torneo[torneo.js<br/>rivals and records] & reacciones[reacciones.js<br/>effects and sound per event]
  fisica --> modelo[modelo.js + parametros.js<br/>parts, types, stadiums]
  ia --> modelo
  ia --> reglas[reglasIA.js<br/>knowledge base] & motor[motorReglas.js<br/>inference engine] & patrones[patrones.js<br/>opponent style]
  online[online.js] --> red[red/<br/>room, protocol, host, guest] --> peerjs[(PeerJS / WebRTC)]
  online -. hooks .-> partida
  render --> i18n[i18n.js<br/>ES / EN]
```

## Knowledge-based AI (AI course)

Between September and November 2026 I took the course **IFCT155PO, *Introduction to Artificial
Intelligence and Algorithms*** (180 h). To apply it to something real, I rebuilt the web version's
opponent AI: it used to be a state machine with hand-written `if`s; now it is a **knowledge-based
system** with an inference engine I wrote myself, no libraries.

![Explain-AI mode (F3)](media/09-explicar-ia.png)

| Course topic | Where in the code | What it does |
|---|---|---|
| **AI basics: agents** | [`ia.js`](docs/js/ia.js) | The AI is an agent that perceives, decides and acts every few tenths of a second. Each instance has its own state. |
| **Symbols and numerical methods** | `percibir()` in [`ia.js`](docs/js/ia.js) | Turns numbers (distances, speeds, remaining spin estimated with an integral) into symbolic facts such as `amenaza` (threat) or `pierdo_en_giro` (losing on spin). Numbers stay in perception and movement; reasoning is symbolic. |
| **Knowledge-based systems** | [`reglasIA.js`](docs/js/reglasIA.js) | The knowledge base: declarative `if … then …` rules with a priority and a plain-language reason. Kept apart from the engine: changing the AI means changing data, not code. |
| **Inference engines** | [`motorReglas.js`](docs/js/motorReglas.js) | Forward chaining with a recognise-act cycle, monotonic working memory, refraction and conflict resolution by priority and specificity. Generic: it knows nothing about the game. |
| **Rules** | [`reglasIA.js`](docs/js/reglasIA.js) | Layered rules (intermediate facts → desire → constraints → action) that chain: `threat ∧ collision_not_worth_it ⇒ collision_danger ⇒ DODGE`. Each difficulty is a rule set: Easy has no dodge rule. |
| **Constraints** | `estado_asentado`, `esquivar_no_espera` and `validarBase()` | Hysteresis is a constraint (no state change before 0.35 s except to dodge). The rule base is also validated: unique ids and **stratification** (a rule that derives a fact has higher priority than any rule that uses it), so negation as failure never fires too early. |
| **Patterns** | [`patrones.js`](docs/js/patrones.js) | Recognises the opponent's style: extracts features with exponential moving averages and classifies them with thresholds and hysteresis. If you sit in the centre waiting, the AI notices and applies `contra_campero`. |
| **Algorithms and evaluation** | [`test/web/patrones.mjs`](test/web/patrones.mjs), [`dificultad.mjs`](test/web/dificultad.mjs) | Every rule is measured with seeded AI-vs-AI matches before it goes in. Rules that didn't help were left out (see below). |
| **Explainability** | `explicarDecision()` in [`ia.js`](docs/js/ia.js) | Press `F3` in a fight: the rule that decided, why, the chain of fired rules, the facts and the pattern it has seen in you. |

**How I checked nothing broke.** First I moved the state machine to rules without changing its behaviour:
60 seeded matches give **exactly** the same result as before, and a test compares 20,000 decisions made by
the rules against the original state machine. Then I added patterns and measured them
(`node test/web/patrones.mjs`, 600 matches per figure): Hard with patterns beats itself without them
**54 %** of the time and Normal **55 %** with identical tops; with random tops there is no noticeable
effect (50-51 %).

What **didn't** work counts too: going after an opponent waiting in the centre made Hard worse (47 %),
because in this physics attacking costs spin; and dodging an aggressive opponent more changed nothing
measurable. Those rules are not in.

## Technical decisions

- **Java frozen as the historical, catalogue and constants reference.** The Java version stays as the
  original engine and new work goes into the web. A test reads the Java source and checks that what both
  versions share (parts, stadiums and the constants marked "= Java" in `parametros.js`) still matches. The web's
  physics (inertia, tip drag, concave rim) and AI (rule engine) go further and are not compared with Java's
  behaviour. When the web changes something on purpose, it leaves the test and the PR explains why.
- **Fixed timestep with interpolation.** Logic always runs at 60 updates per second and rendering interpolates
  between steps, so the game plays the same on a 60 Hz and a 144 Hz screen.
- **Refactors proven with screenshots.** I replay the same match with a seeded `Math.random` and a controlled
  `requestAnimationFrame` in Playwright. If the canvas screenshots match, the refactor changed nothing.
- **Balance by seeded simulation.** AI-vs-AI matches are deterministic for a given seed. I use them to measure
  win rates per difficulty and per top type before changing any number, and tests check that no type
  dominates another with mixed parts. Current state (`node test/web/jugabilidad.mjs garaje 1000 21` and
  `node test/web/finales.mjs`): the 81 garage combinations win 28-79 % against random opponents; endings split
  into Spin-out 47-54 %, Ring-out 23-29 % and Burst 19-25 % depending on the stadium; and the types form a cycle
  where each beats its prey around 60 % of the time. Tests guard the endings, the cycle and determinism. All
  of it is AI vs AI, not human players.
- **Authoritative host for online play.** Only the host runs the physics and the guest sends its inputs, so
  there are never two simulations to drift apart. Everything that comes over the network is validated. See
  [docs/MULTIJUGADOR.md](docs/MULTIJUGADOR.md) (in Spanish).
- **Nothing from other domains.** The only outside code is PeerJS 1.5.4 for online play and three.js 0.188.0 for the 3D version,
  copied into `docs/vendor/` with their licences and loaded only when you use them; the Rajdhani font (OFL) lives in
  `docs/fonts/`. The page's CSP only allows its own JavaScript.
- **Translate when drawing.** The code stays in Spanish and `t()` translates right before drawing, so no screen
  had to be rewritten. A test checks that no visible text lacks an English version.

## Roadmap

Version 2.0.1 is the final version of the 2D game, and 3.0 adds the whole game in 3D. [ROADMAP.md](ROADMAP.md) (in Spanish) lists what was done and,
under *Ideas futuras*, what was left out: a global leaderboard with my own Spring Boot API, 3-player online, a
TURN server for tricky networks, and rematch, host migration and client-side prediction.

## How I built it

I built this project pairing with Claude (Anthropic's AI) in a pair-programming and code-review workflow. I led
the development, the decisions and the implementation, and used Claude to challenge my code, refactor and polish
the architecture. It felt like working in a real team, with someone technical reviewing every change and making
me defend each decision.

## License

[MIT](LICENSE) © 2026 Lordgaspy. Educational, non-commercial project.
