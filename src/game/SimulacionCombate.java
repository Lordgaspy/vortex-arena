package game;

import model.Peonza;
import model.Pieza;
import physics.MotorFisico;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

/**
 * Paso de física compartido por Combate, Fin de ronda y Fin de partida, y traducción de los
 * eventos físicos a feedback (chispas, temblor, hit-stop y sonidos).
 */
final class SimulacionCombate {

    private static final double HIT_STOP = 0.035;
    private static final double HIT_STOP_ESTALLIDO = 0.09;

    /** Segundos de simulación que se guardan para la repetición. */
    static final double SEGUNDOS_GRABADOS = 3.0;

    /** Un paso grabado: fotos de ambas peonzas y lo que ocurrió en ese paso. */
    record Fotograma(double dt, Peonza.Instantanea jugador, Peonza.Instantanea rival,
                     List<MotorFisico.Evento> eventos) { }

    private final Partida p;
    private final Deque<Fotograma> grabacion = new ArrayDeque<>();
    private double segundosEnGrabacion;
    private double hitStop;

    SimulacionCombate(Partida p) {
        this.p = p;
    }

    void reiniciar() {
        hitStop = 0;
        grabacion.clear();
        segundosEnGrabacion = 0;
    }

    /** Copia de los últimos segundos grabados (la grabación sigue intacta). */
    List<Fotograma> grabacion() {
        return new ArrayList<>(grabacion);
    }

    /** Hit-stop: congela la física unos ms tras un golpe fuerte para darle peso. */
    boolean congelada(double dt) {
        if (hitStop <= 0) return false;
        hitStop -= dt;
        return true;
    }

    void paso(double dt, double[] controlJugador, double[] controlRival) {
        List<MotorFisico.Evento> eventos = p.motor().paso(dt, p.jugador(), controlJugador[0], controlJugador[1],
                p.rival(), controlRival[0], controlRival[1]);
        for (MotorFisico.Evento ev : eventos) procesarEvento(ev, p.efectos(), true);
        grabar(dt, eventos);
    }

    private void grabar(double dt, List<MotorFisico.Evento> eventos) {
        grabacion.addLast(new Fotograma(dt, p.jugador().instantanea(), p.rival().instantanea(), eventos));
        segundosEnGrabacion += dt;
        while (segundosEnGrabacion - grabacion.peekFirst().dt() > SEGUNDOS_GRABADOS) {
            segundosEnGrabacion -= grabacion.removeFirst().dt();
        }
    }

    /**
     * Traduce un evento físico a feedback. Se usa en directo (con hit-stop) y al reproducir
     * la repetición sobre otro {@link Efectos} (sin hit-stop).
     */
    void procesarEvento(MotorFisico.Evento ev, Efectos efectos, boolean conHitStop) {
        Partida.Oyente oyente = p.oyente();
        double hitStopAntes = hitStop;
        switch (ev.tipo()) {
            case CHOQUE -> {
                oyente.sonido(ev.critico() ? Partida.Sonido.CRITICO : Partida.Sonido.CHOQUE, ev.intensidad());
                int color = ev.critico() ? 0xff2e88 : ev.origen().pieza(Pieza.Categoria.ANILLO).colorRgb();
                efectos.chispas(ev.x(), ev.y(), ev.nx(), ev.ny(), ev.intensidad(), color);
                efectos.temblor(Math.min(18, ev.intensidad() * 0.75));
                if (ev.intensidad() > 5) hitStop = HIT_STOP;
                if (ev.critico()) {
                    efectos.onda(ev.x(), ev.y(), 110, 0.45, 0xff2e88);
                    hitStop = HIT_STOP * 2;
                }
            }
            case PARED -> {
                oyente.sonido(Partida.Sonido.PARED, ev.intensidad());
                efectos.chispas(ev.x(), ev.y(), ev.nx(), ev.ny(), ev.intensidad() * 2, 0x00f0ff);
                efectos.temblor(Math.min(6, ev.intensidad() * 1.5));
            }
            case EXPULSION -> {
                oyente.sonido(Partida.Sonido.EXPULSION, 1);
                efectos.onda(ev.x(), ev.y(), 160, 0.6, 0xff7a3d);
                efectos.chispas(ev.x(), ev.y(), ev.nx(), ev.ny(), 20, 0xff7a3d);
                efectos.temblor(14);
            }
            case ESTALLIDO -> {
                oyente.sonido(Partida.Sonido.ESTALLIDO, 1);
                Peonza b = ev.origen();
                int[] colores = new int[Pieza.Categoria.values().length];
                for (Pieza.Categoria c : Pieza.Categoria.values()) colores[c.ordinal()] = b.pieza(c).colorRgb();
                efectos.fragmentos(ev.x(), ev.y(), colores);
                efectos.onda(ev.x(), ev.y(), 220, 0.7, 0xffffff);
                efectos.onda(ev.x(), ev.y(), 150, 0.5, 0xff2e88);
                efectos.temblor(22);
                hitStop = HIT_STOP_ESTALLIDO;
            }
        }
        if (!conHitStop) hitStop = hitStopAntes;
    }

    void efectoEspecial(Peonza b) {
        Efectos efectos = p.efectos();
        int color = b.pieza(Pieza.Categoria.NUCLEO).colorRgb();
        switch (b.habilidad()) {
            case EMBESTIDA -> {
                efectos.onda(b.x(), b.y(), 120, 0.4, color);
                efectos.temblor(6);
                p.oyente().sonido(Partida.Sonido.EMBESTIDA, 1);
            }
            case ESCUDO -> {
                efectos.onda(b.x(), b.y(), 90, 0.5, 0x2ee6a8);
                efectos.onda(b.x(), b.y(), 60, 0.35, 0xffffff);
                p.oyente().sonido(Partida.Sonido.ESCUDO, 1);
            }
            case RENACER -> {
                efectos.onda(b.x(), b.y(), 160, 0.8, 0xffb627);
                efectos.onda(b.x(), b.y(), 100, 0.6, 0xfff3b0);
                p.oyente().sonido(Partida.Sonido.RENACER, 1);
            }
        }
    }
}
