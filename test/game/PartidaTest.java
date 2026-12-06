package game;

import game.Partida.Accion;
import game.Partida.Fase;
import model.Peonza;
import model.Pieza;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Reglas de la partida: flujo de fases y puntuación. Usa solo la API pública. */
class PartidaTest {

    private static final double DT = 1 / 60.0;
    private Partida p;

    @BeforeEach
    void crear() {
        p = new Partida(new Random(42));
    }

    private void pulsar(Accion a) {
        p.entrada(a, true);
        p.update(DT);
        p.entrada(a, false);
        p.update(DT);
    }

    private void avanzar(double segundos) {
        for (int i = 0; i < segundos * 60; i++) p.update(DT);
    }

    /** Menú → combate rápido (estadio Clásico) → garaje. */
    private void irAlGaraje() {
        pulsar(Accion.CONFIRMAR);
        assertEquals(Fase.GARAJE, p.fase());
    }

    private void empezarCombate() {
        if (p.fase() == Fase.MENU) irAlGaraje();
        pulsar(Accion.CONFIRMAR);
        avanzar(Partida.DURACION_LANZAMIENTO + 0.1);
        assertEquals(Fase.COMBATE, p.fase());
    }

    /** Avanza hasta salir del combate (el hit-stop puede retrasar un par de frames). */
    private void hastaFinDeRonda() {
        for (int i = 0; i < 30 && p.fase() == Fase.COMBATE; i++) p.update(DT);
        assertEquals(Fase.FIN_RONDA, p.fase());
    }

    /** Desde el fin de ronda decisivo hasta la pantalla final (saltando la repetición). */
    private void hastaFinDePartida() {
        for (int i = 0; i < 600 && p.fase() != Fase.FIN_PARTIDA; i++) {
            if (p.fase() == Fase.REPETICION) pulsar(Accion.CONFIRMAR);
            else p.update(DT);
        }
        assertEquals(Fase.FIN_PARTIDA, p.fase());
    }

    private static void eliminarPorEstallido(Peonza b) {
        b.recibirGolpe(1e9, 0);
    }

    @Test
    @DisplayName("Menú → garaje → lanzamiento → combate con RPM entre 3000 y 6000")
    void flujoHastaCombate() {
        assertEquals(Fase.MENU, p.fase());
        irAlGaraje();
        pulsar(Accion.CONFIRMAR);
        assertEquals(Fase.LANZAMIENTO, p.fase());
        avanzar(Partida.DURACION_LANZAMIENTO + 0.1);
        assertEquals(Fase.COMBATE, p.fase());
        for (Peonza b : List.of(p.jugador(), p.rival())) {
            assertTrue(b.enJuego());
            assertTrue(b.rpmMax() >= Partida.RPM_MIN && b.rpmMax() <= Partida.RPM_MAX, "rpm=" + b.rpmMax());
        }
    }

    @Test
    @DisplayName("En el garaje las flechas cambian categoría y pieza")
    void navegarGaraje() {
        irAlGaraje();
        pulsar(Accion.DERECHA);
        assertEquals(1, p.seleccion(Pieza.Categoria.NUCLEO));
        pulsar(Accion.ABAJO);
        pulsar(Accion.IZQUIERDA);
        assertEquals(2, p.seleccion(Pieza.Categoria.ANILLO));
        assertEquals(Pieza.Estilo.DEFENSA, p.preview().pieza(Pieza.Categoria.NUCLEO).estilo()); // la vista previa se actualiza
    }

    @Test
    @DisplayName("Fijar la potencia detiene la barra")
    void fijarPotencia() {
        irAlGaraje();
        pulsar(Accion.CONFIRMAR);
        avanzar(0.3);
        pulsar(Accion.ACCION);
        double fijada = p.potencia();
        avanzar(0.5);
        assertTrue(p.potenciaFijada());
        assertEquals(fijada, p.potencia(), 1e-12);
    }

    @Test
    @DisplayName("ESTALLIDO vale 2 puntos")
    void estallidoDaDosPuntos() {
        empezarCombate();
        eliminarPorEstallido(p.rival());
        hastaFinDeRonda();
        assertEquals(Partida.Desenlace.ESTALLIDO, p.ultimoDesenlace());
        assertEquals(2, p.puntosJugador());
        assertEquals(Boolean.TRUE, p.ganadorRondaJugador());
    }

    @Test
    @DisplayName("DESGASTE vale 1 punto")
    void desgasteDaUnPunto() {
        empezarCombate();
        p.rival().perderRpm(1e9);
        hastaFinDeRonda();
        assertEquals(Partida.Desenlace.DESGASTE, p.ultimoDesenlace());
        assertEquals(1, p.puntosJugador());
    }

    @Test
    @DisplayName("EXPULSIÓN vale 1 punto")
    void overDaUnPunto() {
        empezarCombate();
        Peonza r = p.rival();
        r.lanzar(0, p.estadio().radio() - r.radio() - 0.5, 0, 500, 5000);
        hastaFinDeRonda();
        assertEquals(Partida.Desenlace.EXPULSION, p.ultimoDesenlace());
        assertEquals(1, p.puntosJugador());
    }

    @Test
    @DisplayName("Si cae el jugador, puntúa la IA")
    void derrotaPuntuaRival() {
        empezarCombate();
        eliminarPorEstallido(p.jugador());
        hastaFinDeRonda();
        assertEquals(2, p.puntosRival());
        assertEquals(Boolean.FALSE, p.ganadorRondaJugador());
    }

    @Test
    @DisplayName("Al llegar a 3 puntos termina la partida")
    void partidaTerminaATres() {
        empezarCombate();
        eliminarPorEstallido(p.rival());
        hastaFinDeRonda();
        avanzar(0.7);
        pulsar(Accion.CONFIRMAR);
        assertEquals(Fase.LANZAMIENTO, p.fase());
        assertEquals(2, p.ronda());
        avanzar(Partida.DURACION_LANZAMIENTO + 0.1);
        eliminarPorEstallido(p.rival());
        hastaFinDeRonda();
        hastaFinDePartida();
        assertTrue(p.jugadorGanaPartida());
        avanzar(0.7);                       // la pantalla final ignora pulsaciones los primeros 0,6 s
        pulsar(Accion.CONFIRMAR);
        assertEquals(Fase.GARAJE, p.fase());
    }

    @Test
    @DisplayName("R en combate reinicia la ronda sin sumar ronda ni puntos")
    void reiniciarRonda() {
        empezarCombate();
        pulsar(Accion.REINICIAR);
        assertEquals(Fase.LANZAMIENTO, p.fase());
        assertEquals(1, p.ronda());
        assertEquals(0, p.puntosJugador() + p.puntosRival());
    }

    @Test
    @DisplayName("ESC en combate vuelve al garaje")
    void salirAlGaraje() {
        empezarCombate();
        pulsar(Accion.SALIR);
        assertEquals(Fase.GARAJE, p.fase());
    }

    @Test
    @DisplayName("El oyente de audio recibe la cuenta atrás, el lanzamiento y el giro")
    void oyenteRecibeSonidos() {
        List<Partida.Sonido> sonidos = new ArrayList<>();
        double[] giroMax = {0};
        p.setOyente(new Partida.Oyente() {
            @Override public void sonido(Partida.Sonido s, double intensidad) { sonidos.add(s); }
            @Override public void giro(double j, double r, double t) { giroMax[0] = Math.max(giroMax[0], j); }
        });
        empezarCombate();
        avanzar(0.2);
        assertEquals(3L, sonidos.stream().filter(s -> s == Partida.Sonido.CUENTA).count());
        assertTrue(sonidos.contains(Partida.Sonido.LANZAR));
        assertTrue(giroMax[0] > 0);
    }

    // ------------------------------------------------------------------ menú, estadios y torneo

    @Test
    @DisplayName("En el menú se elige el estadio del combate rápido")
    void elegirEstadio() {
        pulsar(Accion.DERECHA);
        assertEquals(model.Estadio.Tipo.PLANO, p.estadioMenu());
        empezarCombate();
        assertEquals(model.Estadio.Tipo.PLANO, p.estadio().tipo());
        assertEquals(Partida.Modo.RAPIDO, p.modo());
    }

    private void entrarEnTorneo() {
        pulsar(Accion.ABAJO);
        pulsar(Accion.CONFIRMAR);
        assertEquals(Fase.TORNEO, p.fase());
    }

    @Test
    @DisplayName("El torneo enfrenta al rival actual en SU estadio")
    void torneoUsaRivalYEstadio() {
        entrarEnTorneo();
        ai.Rival primero = Torneo.RIVALES.get(0);
        assertEquals(primero, p.torneo().rivalActual());
        pulsar(Accion.CONFIRMAR);                    // al garaje
        assertEquals(Fase.GARAJE, p.fase());
        pulsar(Accion.CONFIRMAR);                    // al combate
        assertEquals(primero.nombre(), p.rival().nombre());
        assertEquals(primero.estadio(), p.estadio().tipo());
        assertTrue(p.nombreRival().startsWith(primero.nombre()));
    }

    /** Gana la partida actual del torneo por dos estallidos (2 + 2 puntos). */
    private void ganarPartidaDeTorneo() {
        pulsar(Accion.CONFIRMAR);                    // torneo → garaje
        pulsar(Accion.CONFIRMAR);                    // garaje → lanzamiento
        avanzar(Partida.DURACION_LANZAMIENTO + 0.1);
        eliminarPorEstallido(p.rival());
        hastaFinDeRonda();
        avanzar(0.7);
        pulsar(Accion.CONFIRMAR);
        avanzar(Partida.DURACION_LANZAMIENTO + 0.1);
        eliminarPorEstallido(p.rival());
        hastaFinDeRonda();
        hastaFinDePartida();
        avanzar(0.7);
        pulsar(Accion.CONFIRMAR);                    // fin → torneo
        assertEquals(Fase.TORNEO, p.fase());
    }

    @Test
    @DisplayName("Ganar una partida del torneo sube un escalón")
    void ganarSubeEscalon() {
        entrarEnTorneo();
        ganarPartidaDeTorneo();
        assertTrue(p.nombreRival().startsWith(Torneo.RIVALES.get(0).nombre()),
                "el marcador sigue mostrando al rival vencido, no al siguiente");
        assertEquals(1, p.torneo().rivalesVencidos());
        assertEquals(Torneo.RIVALES.get(1), p.torneo().rivalActual());
    }

    @Test
    @DisplayName("Ganar a todos: campeón y récord guardado")
    void campeonGuardaRecord() {
        Records r = Records.enMemoria();
        p.setRecords(r);
        entrarEnTorneo();
        for (int i = 0; i < Torneo.RIVALES.size(); i++) ganarPartidaDeTorneo();
        assertEquals(Torneo.Estado.CAMPEON, p.torneo().estado());
        assertEquals(Torneo.RIVALES.size(), r.mejorTorneo());
        assertEquals(1, r.torneosGanados());
        pulsar(Accion.CONFIRMAR);
        assertEquals(Fase.MENU, p.fase());
    }

    @Test
    @DisplayName("Rendirse en el torneo cuesta una vida")
    void rendirseCuestaVida() {
        entrarEnTorneo();
        pulsar(Accion.CONFIRMAR);
        pulsar(Accion.CONFIRMAR);
        avanzar(Partida.DURACION_LANZAMIENTO + 0.1);
        pulsar(Accion.SALIR);
        assertEquals(Fase.TORNEO, p.fase());
        assertEquals(Torneo.VIDAS - 1, p.torneo().vidas());
    }

    @Test
    @DisplayName("ESC desde el garaje vuelve al menú (rápido) o al torneo")
    void escDesdeGaraje() {
        irAlGaraje();
        pulsar(Accion.SALIR);
        assertEquals(Fase.MENU, p.fase());
        entrarEnTorneo();
        pulsar(Accion.CONFIRMAR);
        pulsar(Accion.SALIR);
        assertEquals(Fase.TORNEO, p.fase());
    }

    // ------------------------------------------------------------------ repetición

    @Test
    @DisplayName("Tras un ESTALLIDO llega la repetición y después vuelve el banner")
    void repeticionTrasEstallido() {
        empezarCombate();
        avanzar(1.5);                                // algo de combate grabado
        Peonza rivalReal = p.rival();
        eliminarPorEstallido(rivalReal);
        hastaFinDeRonda();
        avanzar(1.5);
        assertEquals(Fase.REPETICION, p.fase());
        assertTrue(p.rival() != rivalReal, "la vista recibe una copia, no la peonza real");
        avanzar(15);                                 // se reproduce entera sola
        assertEquals(Fase.FIN_RONDA, p.fase());
        assertTrue(p.rival() == rivalReal);
        assertEquals(2, p.puntosJugador(), "la repetición no altera la puntuación");
    }

    @Test
    @DisplayName("La repetición se puede saltar y solo se ve una vez")
    void repeticionSeSalta() {
        empezarCombate();
        eliminarPorEstallido(p.rival());
        hastaFinDeRonda();
        avanzar(1.5);
        assertEquals(Fase.REPETICION, p.fase());
        pulsar(Accion.CONFIRMAR);
        assertEquals(Fase.FIN_RONDA, p.fase());
        avanzar(3);
        assertEquals(Fase.FIN_RONDA, p.fase(), "no se repite otra vez");
    }

    @Test
    @DisplayName("Un DESGASTE no tiene repetición")
    void desgasteSinRepeticion() {
        empezarCombate();
        p.rival().perderRpm(1e9);
        hastaFinDeRonda();
        avanzar(3);
        assertEquals(Fase.FIN_RONDA, p.fase());
    }
}
