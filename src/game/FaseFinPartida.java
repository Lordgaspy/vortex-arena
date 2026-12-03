package game;

import game.Partida.Accion;

/** Victoria o derrota: la arena sigue animándose de fondo hasta volver al garaje. */
final class FaseFinPartida implements EstadoFase {

    private static final double[] SIN_CONTROL = {0, 0};
    private static final double ESPERA_ENTRADA = 0.6;

    private final Partida p;

    FaseFinPartida(Partida p) {
        this.p = p;
    }

    @Override
    public Partida.Fase fase() {
        return Partida.Fase.FIN_PARTIDA;
    }

    @Override
    public void alPulsar(Accion a) {
        if (p.tiempoFase() > ESPERA_ENTRADA
                && (a == Accion.REINICIAR || a == Accion.CONFIRMAR || a == Accion.SALIR)) {
            p.salirDeFinPartida();
        }
    }

    @Override
    public void actualizar(double dt) {
        if (p.simulacion().congelada(dt)) return;
        p.simulacion().paso(dt, SIN_CONTROL, SIN_CONTROL);
    }
}
