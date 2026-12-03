package game;

import game.Partida.Accion;

/** Escalera del torneo: ves al próximo rival (sus piezas y su estadio) antes de ir al garaje. */
final class FaseTorneo implements EstadoFase {

    private final Partida p;

    FaseTorneo(Partida p) {
        this.p = p;
    }

    @Override
    public Partida.Fase fase() {
        return Partida.Fase.TORNEO;
    }

    @Override
    public void alPulsar(Accion a) {
        switch (a) {
            case CONFIRMAR, ACCION -> {
                p.oyente().sonido(Partida.Sonido.UI, 1);
                if (p.torneo().terminado()) p.irAlMenu();
                else p.irAlGaraje();
            }
            case SALIR -> p.irAlMenu();
            default -> { }
        }
    }

    @Override
    public void actualizar(double dt) {
        p.previewRival().girar(dt * 30);
    }
}
