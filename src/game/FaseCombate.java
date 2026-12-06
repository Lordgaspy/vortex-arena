package game;

import game.Partida.Accion;
import game.Partida.Desenlace;
import model.Peonza;

/** Combate: control del jugador, IA, habilidades y detección del desenlace. */
final class FaseCombate implements EstadoFase {

    private static final double[] SIN_CONTROL = {0, 0};

    private final Partida p;

    FaseCombate(Partida p) {
        this.p = p;
    }

    @Override
    public Partida.Fase fase() {
        return Partida.Fase.COMBATE;
    }

    @Override
    public void alPulsar(Accion a) {
        switch (a) {
            case ACCION -> {
                if (p.motor().activarEspecial(p.jugador(), p.rival())) p.simulacion().efectoEspecial(p.jugador());
            }
            case REINICIAR -> p.prepararLanzamiento(false);
            case SALIR -> p.abandonar();
            default -> { }
        }
    }

    @Override
    public void actualizar(double dt) {
        if (p.simulacion().congelada(dt)) return;            // hit-stop
        Peonza jugador = p.jugador(), rival = p.rival();

        double[] incJ = controlJugador(jugador);
        p.setControlJugador(incJ);
        double[] incR = p.ia().inclinacion(rival, jugador, dt);
        if (p.ia().quiereEspecial(rival, jugador, dt) && p.motor().activarEspecial(rival, jugador)) {
            p.simulacion().efectoEspecial(rival);
        }

        p.simulacion().paso(dt, incJ, incR);
        comprobarFinRonda(jugador, rival);
    }

    /** Puntero (ratón/dedo) si lo hay; si no, teclado. */
    private double[] controlJugador(Peonza jugador) {
        double[] obj = p.objetivoPunteroInterno();
        if (obj != null && jugador.enJuego()) {
            // Dirección hacia el objetivo, intensidad según la distancia
            double dx = obj[0] - jugador.x(), dy = obj[1] - jugador.y();
            double d = Math.hypot(dx, dy);
            if (d < 8) return SIN_CONTROL.clone();
            double m = Math.min(1, d / 90);
            return new double[]{dx / d * m, dy / d * m};
        }
        double x = (p.mantenida(Accion.DERECHA) ? 1 : 0) - (p.mantenida(Accion.IZQUIERDA) ? 1 : 0);
        double y = (p.mantenida(Accion.ABAJO) ? 1 : 0) - (p.mantenida(Accion.ARRIBA) ? 1 : 0);
        double n = Math.hypot(x, y);
        return n > 0 ? new double[]{x / n, y / n} : SIN_CONTROL.clone();
    }

    private void comprobarFinRonda(Peonza jugador, Peonza rival) {
        boolean caeJugador = !jugador.enJuego();
        boolean caeRival = !rival.enJuego();
        if (!caeJugador && !caeRival) return;
        if (caeJugador && caeRival) p.terminarRonda(Desenlace.EMPATE, null);
        else if (caeRival) p.terminarRonda(desenlaceDe(rival), true);
        else p.terminarRonda(desenlaceDe(jugador), false);
    }

    private static Desenlace desenlaceDe(Peonza perdedor) {
        return switch (perdedor.estado()) {
            case ESTALLADA -> Desenlace.ESTALLIDO;
            case FUERA -> Desenlace.EXPULSION;
            default -> Desenlace.DESGASTE;
        };
    }
}
