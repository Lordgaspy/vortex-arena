package game;

import game.Partida.Accion;
import model.Estadio;

/** Menú principal: combate rápido (eligiendo estadio) o torneo. */
final class FaseMenu implements EstadoFase {

    static final int RAPIDO = 0, TORNEO = 1;

    private final Partida p;
    private int opcion = RAPIDO;
    private int estadioSel;

    FaseMenu(Partida p) {
        this.p = p;
    }

    @Override
    public Partida.Fase fase() {
        return Partida.Fase.MENU;
    }

    @Override
    public void alPulsar(Accion a) {
        int nEst = Estadio.Tipo.values().length;
        switch (a) {
            case ARRIBA, ABAJO -> {
                opcion = 1 - opcion;
                p.oyente().sonido(Partida.Sonido.UI, 1);
            }
            case IZQUIERDA, DERECHA -> {
                if (opcion == RAPIDO) {
                    estadioSel = (estadioSel + (a == Accion.DERECHA ? 1 : nEst - 1)) % nEst;
                    p.oyente().sonido(Partida.Sonido.UI, 1);
                }
            }
            case CONFIRMAR, ACCION -> {
                p.oyente().sonido(Partida.Sonido.UI, 1);
                if (opcion == RAPIDO) p.empezarRapido(estadioElegido());
                else p.empezarTorneo();
            }
            default -> { }
        }
    }

    @Override
    public void actualizar(double dt) {
        // estático
    }

    int opcion() { return opcion; }
    Estadio.Tipo estadioElegido() { return Estadio.Tipo.values()[estadioSel]; }
}
