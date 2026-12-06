# 🌀 Vortex Arena

🇪🇸 [Versión en español](README.md)

[![CI](https://github.com/Lordgaspy/vortex-arena/actions/workflows/ci.yml/badge.svg)](https://github.com/Lordgaspy/vortex-arena/actions/workflows/ci.yml)
![Java 21](https://img.shields.io/badge/Java-21-orange?logo=openjdk)
![Tests](https://img.shields.io/badge/tests-Java%2061%20·%20web%20113-brightgreen)
[![MIT License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**A 2D spinning-top battle game** I first built in **plain Java 21** (Swing + Java2D) and then took to the
browser. It has spinning-top physics, an AI opponent, a tournament mode, special skills, slow-motion replays and
sound generated in code. No game engine, no libraries and no image or audio files: everything is programmed.

![Vortex Arena gameplay](docs/img/gameplay.gif)

### ▶ [Play it in your browser](https://Lordgaspy.github.io/vortex-arena/) · or run the Java version ([how](#running-it))

## About

I'm a first-year student of **Multiplatform Application Development (DAM)** in Spain. Vortex Arena started as
a way to practise what I learn in class (object-oriented programming, Java, data structures, good practices) on
something you can actually play. It grew into a full game with **layered architecture, design patterns,
automated tests and continuous integration**.

## What the web version adds

| | |
|---|---|
| 🌐 **Online 1 vs 1** | Create a room, send the link and play from two computers with no server of my own (WebRTC via PeerJS). Each player picks a name, and if the connection drops the match waits 30 s for the other player to come back. |
| 🤖 **AI with 3 difficulties** | A state machine (attack, dodge or hold) that decides from both tops' spin and Integrity. Easy, Normal and Hard change how fast it reacts, how well it aims and whether it goes for the gaps. |
| 🧩 **Top types** | Attack, Defense, Stamina and Balance, with a rock-paper-scissors measured by simulation: Attack beats Stamina, Stamina beats Defense, Defense beats Attack. |
| 📱 **Mobile** | Virtual joystick and buttons that only appear on touch screens. |
| 🗣️ **ES / EN** | Starts in your browser's language, and you can switch. |

## How to play

First to 3 points wins the match.

| Finish | How | Points |
|---|---|---|
| **Spin-out** | The rival top runs out of spin | 1 |
| **Ring-out** | You knock it out through one of the 3 gaps in the rim | 1 |
| **Burst** | Its Integrity reaches 0 after the clashes | 2 |

Each top is built from a *Core*, an *Attack Ring*, a *Weight Disk* and a *Tip* (81 combinations). Each core has
a skill: **Rush** (double-impact dash), **Shield** (1.6 s without Integrity damage) or **Revive** (25 % of the
spin back, once per round).

**Controls:** `WASD`/arrows or drag with the mouse or finger to steer · `SPACE` skill · `R` restart the round ·
`ESC` back · `M` mute · `F3` FPS/UPS and AI state (web).

## Running it

```bash
git clone https://github.com/Lordgaspy/vortex-arena.git
cd vortex-arena
./run.sh                          # Java version (needs JDK 21)
./test.sh                         # 61 JUnit 5 tests
node --test test/web/*.test.mjs   # web tests (Node 22, nothing to install)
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
  partida --> fisica[fisica.js] & ia[ia.js<br/>state machine]
  fisica --> modelo[modelo.js + parametros.js<br/>parts, types, stadiums]
  ia --> modelo
  online[online.js] --> red[red/<br/>room, protocol, host, guest] --> peerjs[(PeerJS / WebRTC)]
  online -. hooks .-> partida
  render --> i18n[i18n.js<br/>ES / EN]
```

## Technical decisions

- **Java frozen as the reference.** The Java version stays as the original engine and new work goes into the
  web. A test reads the Java source and checks that what both versions share (parts, stadiums, constants) still
  matches. When the web changes something on purpose, it leaves the test and the PR explains why.
- **Fixed timestep with interpolation.** Logic always runs at 60 updates per second and rendering interpolates
  between steps, so the game plays the same on a 60 Hz and a 144 Hz screen.
- **Refactors proven with screenshots.** I replay the same match with a seeded `Math.random` and a controlled
  `requestAnimationFrame` in Playwright. If the canvas screenshots match, the refactor changed nothing.
- **Balance by seeded simulation.** AI-vs-AI matches are deterministic for a given seed. I use them to measure
  win rates per difficulty and per top type before changing any number, and tests keep the order in place.
- **Authoritative host for online play.** Only the host runs the physics and the guest sends its inputs, so
  there are never two simulations to drift apart. Everything that comes over the network is validated. See
  [docs/MULTIJUGADOR.md](docs/MULTIJUGADOR.md) (in Spanish).
- **Translate when drawing.** The code stays in Spanish and `t()` translates right before drawing, so no screen
  had to be rewritten. A test checks that no visible text lacks an English version.

## Roadmap

See [ROADMAP.md](ROADMAP.md) (in Spanish) for what's done and what's next: game-feel options, a TURN server for
tricky networks and an optional global leaderboard.

## How I built it

I built this project pairing with Claude (Anthropic's AI) in a pair-programming and code-review workflow. I led
the development, the decisions and the implementation, and used Claude to challenge my code, refactor and polish
the architecture. It felt like working in a real team, with someone technical reviewing every change and making
me defend each decision.

## License

[MIT](LICENSE) © 2026 Lordgaspy. Educational, non-commercial project.
