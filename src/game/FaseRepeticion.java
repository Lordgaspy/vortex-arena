package game;

import game.Partida.Accion;
import model.Peonza;
import physics.MotorFisico;

import java.util.List;
import java.util.Random;

/**
 * Repetición a cámara lenta de los últimos segundos antes de un ESTALLIDO o una EXPULSIÓN.
 * Reproduce las fotos grabadas sobre copias de las peonzas y re-lanza los efectos de cada evento.
 */
final class FaseRepeticion implements EstadoFase {

    static final double VELOCIDAD = 0.35;

    private final Partida p;
    private List<SimulacionCombate.Fotograma> fotos = List.of();
    private Peonza jugador, rival;
    private Efectos efectos;
    private double t, total;
    private int siguienteEvento;   // índice del primer fotograma cuyos eventos aún no se han lanzado

    FaseRepeticion(Partida p) {
        this.p = p;
    }

    void alEntrar(List<SimulacionCombate.Fotograma> grabacion, Peonza jugadorReal, Peonza rivalReal) {
        fotos = grabacion;
        jugador = jugadorReal.copiaPiezas();
        rival = rivalReal.copiaPiezas();
        efectos = new Efectos(new Random(7));
        t = 0;
        siguienteEvento = 0;
        total = fotos.stream().mapToDouble(SimulacionCombate.Fotograma::dt).sum();
        if (!fotos.isEmpty()) {
            jugador.restaurar(fotos.get(0).jugador());
            rival.restaurar(fotos.get(0).rival());
        }
    }

    @Override
    public Partida.Fase fase() {
        return Partida.Fase.REPETICION;
    }

    @Override
    public void alPulsar(Accion a) {
        if (a == Accion.CONFIRMAR || a == Accion.ACCION || a == Accion.REINICIAR) p.terminarRepeticion();
    }

    @Override
    public void actualizar(double dt) {
        double dtLento = dt * VELOCIDAD;
        t += dtLento;
        efectos.update(dtLento);
        if (fotos.isEmpty() || t >= total) {
            p.terminarRepeticion();
            return;
        }
        // Localiza el fotograma de este instante e interpola con el siguiente
        double acumulado = 0;
        int i = 0;
        while (i < fotos.size() - 1 && acumulado + fotos.get(i).dt() < t) {
            acumulado += fotos.get(i).dt();
            i++;
        }
        SimulacionCombate.Fotograma a = fotos.get(i);
        SimulacionCombate.Fotograma b = fotos.get(Math.min(i + 1, fotos.size() - 1));
        double frac = a.dt() > 0 ? Math.min(1, (t - acumulado) / a.dt()) : 0;
        jugador.restaurar(Peonza.Instantanea.interpolar(a.jugador(), b.jugador(), frac));
        rival.restaurar(Peonza.Instantanea.interpolar(a.rival(), b.rival(), frac));
        jugador.registrarEstela();
        rival.registrarEstela();

        // Lanza los efectos de los fotogramas ya alcanzados
        for (; siguienteEvento <= i; siguienteEvento++) {
            for (MotorFisico.Evento ev : fotos.get(siguienteEvento).eventos()) {
                p.simulacion().procesarEvento(ev, efectos, false);
            }
        }
    }

    /** Progreso 0..1 (para la barra de la vista). */
    double progreso() {
        return total <= 0 ? 1 : Math.min(1, t / total);
    }

    Peonza jugador() { return jugador; }
    Peonza rival() { return rival; }
    Efectos efectos() { return efectos; }
}
