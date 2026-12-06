package game;

import game.Partida.Accion;

/** Fin de ronda: cámara lenta inicial, la física sigue (piezas volando) y se espera confirmación. */
final class FaseFinRonda implements EstadoFase {

    private static final double[] SIN_CONTROL = {0, 0};
    private static final double ESPERA_ENTRADA = 0.6;
    private static final double DURACION_CAMARA_LENTA = 0.9;
    private static final double AUTO_FIN_PARTIDA = 2.6;
    /** Tras ver cómo cae, se lanza la repetición (si el desenlace la merece). */
    private static final double INICIO_REPETICION = 1.3;
    /** Al volver de la repetición, el banner sigue visible y sin cámara lenta. */
    static final double TRAS_REPETICION = 1.0;

    private final Partida p;

    FaseFinRonda(Partida p) {
        this.p = p;
    }

    @Override
    public Partida.Fase fase() {
        return Partida.Fase.FIN_RONDA;
    }

    @Override
    public void alPulsar(Accion a) {
        if (p.tiempoFase() < ESPERA_ENTRADA) return;     // evita saltarse el banner sin querer
        if (a == Accion.SALIR) {
            p.irAlGaraje();
        } else if (a == Accion.REINICIAR || a == Accion.CONFIRMAR) {
            if (p.partidaTerminada()) p.irAFinPartida();
            else p.prepararLanzamiento(true);
        }
    }

    @Override
    public void actualizar(double dt) {
        if (p.tocaRepeticion() && p.tiempoFase() > INICIO_REPETICION) {
            p.iniciarRepeticion();
            return;
        }
        if (p.simulacion().congelada(dt)) return;
        double escala = p.tiempoFase() < DURACION_CAMARA_LENTA ? 0.35 : 1;
        p.simulacion().paso(dt * escala, SIN_CONTROL, SIN_CONTROL);
        if (!p.tocaRepeticion() && p.partidaTerminada() && p.tiempoFase() > AUTO_FIN_PARTIDA) p.irAFinPartida();
    }
}
