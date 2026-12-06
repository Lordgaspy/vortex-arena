package physics;

import model.Peonza;
import model.Peonza.Estado;
import model.Estadio;
import model.Pieza;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Motor físico 2D "arcade-realista" para peonzas.
 * <ul>
 *   <li>Gravedad radial del cuenco: a = -k·r (oscilador armónico hacia el centro).</li>
 *   <li>Tracción de la punta: las puntas agresivas (planas) empujan tangencialmente y hacia fuera
 *       → órbita exterior rápida / patrón en flor. Las afiladas apenas traccionan y caen al centro.</li>
 *   <li>Pérdida de RPM exponencial (proporcional a RPM·fricción) + término fijo; x2.4 al tambalearse.</li>
 *   <li>Colisiones con impulso elástico ponderado por masa + "choque de giro" por el giro de los anillos.</li>
 * </ul>
 * Integración semi-implícita de Euler con dt fijo (1/60 s): estable y determinista para este caso.
 */
public final class MotorFisico {

    public enum TipoEvento { CHOQUE, PARED, EXPULSION, ESTALLIDO }

    /** Evento físico para que la capa de juego genere feedback (chispas, shake, hit-stop...). */
    public record Evento(TipoEvento tipo, double x, double y, double nx, double ny,
                         double intensidad, Peonza origen, Peonza objetivo, boolean critico) { }

    // --- Movimiento ---
    // --- Manejo (control directo de la peonza) ---
    private static final double MANIOBRA_BASE = 300;         // px/s² con punta poco agresiva
    private static final double MANIOBRA_AGI = 220;          // px/s² extra con agilidad 1 (las planas giran mejor)
    private static final double CESION_TRACCION = 0.6;       // al guiar, la punta deja de imponer su órbita
    private static final double COSTE_RPM_CONTROL = 50;      // rpm/s a pleno control: moverse tiene precio
    private static final double EMPUJE_CENTRIFUGO = 0.55;    // fracción de la pendiente que compensa una punta plana
    private static final double VEL_ORBITA_BASE = 100;       // px/s
    private static final double VEL_ORBITA_AGI = 220;        // px/s extra con agilidad 1
    private static final double TRACCION = 1.6;              // 1/s
    private static final double AMORT_BASE = 0.25;           // 1/s
    private static final double AMORT_PUNTA = 1.4;           // 1/s extra para puntas no agresivas
    private static final double TAMBALEO_FUERZA = 220;       // px/s² de ruido al tambalearse
    private static final double VEL_VISUAL = Math.PI * 2 * 7; // rad/s a RPM de referencia (evita aliasing a 60 FPS)

    // --- RPM ---
    private static final double DECAIMIENTO = 0.05;
    private static final double DECAIMIENTO_FIJO = 25;
    private static final double MULT_TAMBALEO = 2.4;

    // --- Colisiones ---
    static final double RESTITUCION = 0.75;             // visible en el paquete para los tests
    private static final double FACTOR_CLASH = 11500;
    private static final double TANGENCIAL = 0.35;
    private static final double ESCALA_INTENSIDAD = 1000;
    private static final double FACTOR_DANO_INTEGRIDAD = 0.74;
    private static final double FACTOR_PERDIDA_RPM = 22;
    private static final double COOLDOWN_CHOQUE = 0.09;
    private static final double UMBRAL_CRITICO = 14;
    private static final double PROB_CRITICO = 0.18;
    private static final double MULT_CRITICO = 1.8;
    private static final double CARGA_ESPIRITU = 1.9;
    private static final double REBOTE_PARED = 0.55;
    private static final double PERDIDA_RPM_PARED = 0.5;

    // --- Habilidades ---
    private static final double IMPULSO_EMBESTIDA = 620;
    private static final double COSTE_RPM_EMBESTIDA = 0.06;
    private static final double COSTE_RPM_ESCUDO = 0.03;
    private static final double RECUPERACION_RENACER = 0.25;
    private static final double RETROCESO_ESCUDO = 0.5;

    private final Estadio estadio;
    private final Random rng;
    private final List<Evento> eventos = new ArrayList<>();
    private double cooldownChoque;

    public MotorFisico(Estadio estadio, Random rng) {
        this.estadio = estadio;
        this.rng = rng;
    }

    /** Avanza la simulación dt segundos. El control (ix, iy) es un vector de módulo ≤ 1. */
    public List<Evento> paso(double dt, Peonza a, double incAx, double incAy,
                             Peonza b, double incBx, double incBy) {
        eventos.clear();
        cooldownChoque = Math.max(0, cooldownChoque - dt);
        mover(a, incAx, incAy, dt);
        mover(b, incBx, incBy, dt);
        colisionar(a, b);
        contenerEnEstadio(a);
        contenerEnEstadio(b);
        actualizarEstado(a);
        actualizarEstado(b);
        return List.copyOf(eventos);
    }

    /**
     * Activa la habilidad de la Núcleo (requiere espíritu al 100%).
     * <ul>
     *   <li>EMBESTIDA: impulso hacia el rival, x2 de impacto.</li>
     *   <li>ESCUDO: sin daño a la integridad (regla en {@link Peonza#recibirGolpe}) y mitad de retroceso.</li>
     *   <li>RENACER: recupera RPM, una vez por ronda.</li>
     * </ul>
     * @return true si se activó.
     */
    public boolean activarEspecial(Peonza b, Peonza rival) {
        if (!b.consumirHabilidad()) return false;
        switch (b.habilidad()) {
            case EMBESTIDA -> {
                double dx = rival.x() - b.x();
                double dy = rival.y() - b.y();
                double d = Math.hypot(dx, dy);
                if (d < 1e-6) {           // caso degenerado: apunta al centro
                    dx = -b.x();
                    dy = -b.y();
                    d = Math.max(1e-6, Math.hypot(dx, dy));
                }
                b.sumarVelocidad(dx / d * IMPULSO_EMBESTIDA, dy / d * IMPULSO_EMBESTIDA);
                gastarRpmSinParar(b, b.rpmMax() * COSTE_RPM_EMBESTIDA);
            }
            case ESCUDO -> gastarRpmSinParar(b, b.rpmMax() * COSTE_RPM_ESCUDO);
            case RENACER -> b.ganarRpm(b.rpmMax() * RECUPERACION_RENACER);
        }
        return true;
    }

    /** Una habilidad cuesta RPM pero nunca te deja parada por sí sola. */
    private static void gastarRpmSinParar(Peonza b, double coste) {
        b.perderRpm(Math.min(coste, b.rpm() - 1));
    }

    // ------------------------------------------------------------------------------------

    private void mover(Peonza b, double ix, double iy, double dt) {
        switch (b.estado()) {
            case GIRANDO -> integrarGiro(b, ix, iy, dt);
            case PARADA -> {
                // Peonza caída: resbala hacia el centro y se frena rápido.
                double k = estadio.pendiente() * 0.35;
                b.acelerar(-k * b.x(), -k * b.y(), dt);
                b.amortiguar(Math.exp(-3.5 * dt));
                b.avanzar(dt);
            }
            case FUERA -> {
                b.avanzar(dt);
                b.amortiguar(Math.exp(-0.6 * dt));
                b.girar(b.ratioRpm() * VEL_VISUAL * dt);
            }
            case ESTALLADA -> { }
        }
        b.avanzarTemporizadores(dt);
        if (b.estado() == Estado.GIRANDO || b.estado() == Estado.FUERA) b.registrarEstela();
    }

    private void integrarGiro(Peonza b, double ix, double iy, double dt) {
        double x = b.x(), y = b.y();
        double r = Math.hypot(x, y);
        double ratio = b.ratioRpm();
        double control = Math.min(1, Math.hypot(ix, iy));
        double agi = b.agilidad();
        double k = estadio.pendiente();

        // 1) Gravedad del cuenco
        double ax = -k * x;
        double ay = -k * y;

        if (r > 1e-3) {
            double ux = x / r, uy = y / r;   // radial hacia fuera
            double tx = -uy, ty = ux;        // tangente (sentido del giro)

            // 2) Fuerza "centrífuga" de la punta: compensa parte de la pendiente
            double empuje = k * r * EMPUJE_CENTRIFUGO * agi * ratio;
            ax += ux * empuje;
            ay += uy * empuje;

            // 3) Tracción tangencial hacia una velocidad de órbita objetivo
            double vt = b.vx() * tx + b.vy() * ty;
            double objetivo = (VEL_ORBITA_BASE + VEL_ORBITA_AGI * agi) * Math.sqrt(ratio);
            double traccion = (objetivo - vt) * TRACCION * agi * (1 - CESION_TRACCION * control);
            ax += tx * traccion;
            ay += ty * traccion;
        }

        // 4) Manejo del jugador / IA: fuerte, pero escala con las RPM (una peonza lenta no responde)
        double maniobra = (MANIOBRA_BASE + MANIOBRA_AGI * agi) * (0.35 + 0.65 * ratio);
        ax += ix * maniobra;
        ay += iy * maniobra;

        // 5) Tambaleo (precesión): ruido creciente a bajas RPM
        double amp = b.amplitudTambaleo();
        if (amp > 0) {
            ax += rng.nextGaussian() * TAMBALEO_FUERZA * amp;
            ay += rng.nextGaussian() * TAMBALEO_FUERZA * amp;
        }

        // Euler semi-implícito + amortiguación exponencial (independiente del framerate)
        b.acelerar(ax, ay, dt);
        b.amortiguar(Math.exp(-(AMORT_BASE + (1 - agi) * AMORT_PUNTA) * dt));
        b.avanzar(dt);

        // 6) Pérdida de RPM: exponencial con la fricción + término fijo + coste del manejo
        double perdida = b.rpm() * b.friccionTotal() * DECAIMIENTO + DECAIMIENTO_FIJO;
        if (amp > 0) perdida *= MULT_TAMBALEO;
        perdida += COSTE_RPM_CONTROL * control;
        b.perderRpm(perdida * dt);

        b.girar(ratio * VEL_VISUAL * dt);
        b.avanzarPrecesion(dt * (5 + 9 * amp));
    }

    private static boolean colisionable(Peonza b) {
        return b.estado() == Estado.GIRANDO || b.estado() == Estado.PARADA;
    }

    private void colisionar(Peonza a, Peonza b) {
        if (!colisionable(a) || !colisionable(b)) return;
        if (a.estado() == Estado.PARADA && b.estado() == Estado.PARADA) return;

        double dx = b.x() - a.x(), dy = b.y() - a.y();
        double d = Math.hypot(dx, dy);
        double minD = a.radio() + b.radio();
        if (d >= minD) return;

        double nx, ny;
        if (d < 1e-6) {
            nx = 1;
            ny = 0;
            d = 1e-6;
        } else {
            nx = dx / d;
            ny = dy / d;
        }

        double ima = 1 / a.masaTotal(), imb = 1 / b.masaTotal();

        // Corrección posicional ponderada por masa (el ligero se mueve más)
        double corr = (minD - d) / (ima + imb);
        a.desplazar(-nx * corr * ima, -ny * corr * ima);
        b.desplazar(nx * corr * imb, ny * corr * imb);

        double vrel = (b.vx() - a.vx()) * nx + (b.vy() - a.vy()) * ny; // < 0 → se acercan

        if (cooldownChoque > 0) {
            // Dentro del cooldown solo evitamos que se hundan una en otra (sin rebote).
            if (vrel < 0) {
                double j = -vrel / (ima + imb);
                a.aplicarImpulso(-nx * j, -ny * j);
                b.aplicarImpulso(nx * j, ny * j);
            }
            return;
        }

        double jn = vrel < 0 ? -(1 + RESTITUCION) * vrel / (ima + imb) : 0;
        double clash = FACTOR_CLASH * (fuerzaGiro(a) + fuerzaGiro(b));
        double jBase = jn + clash;

        // Embestida duplica el empuje que inflige; Escudo reduce a la mitad el que recibe
        double multA = a.habilidadActiva(Peonza.Habilidad.EMBESTIDA) ? 2 : 1;
        double multB = b.habilidadActiva(Peonza.Habilidad.EMBESTIDA) ? 2 : 1;
        double jSobreB = jBase * multA * (b.habilidadActiva(Peonza.Habilidad.ESCUDO) ? RETROCESO_ESCUDO : 1);
        double jSobreA = jBase * multB * (a.habilidadActiva(Peonza.Habilidad.ESCUDO) ? RETROCESO_ESCUDO : 1);

        a.aplicarImpulso(-nx * jSobreA, -ny * jSobreA);
        b.aplicarImpulso(nx * jSobreB, ny * jSobreB);

        // Mismo sentido de giro → las superficies en contacto se oponen → desvío lateral
        double tx = -ny, ty = nx;
        double jt = clash * TANGENCIAL;
        a.aplicarImpulso(tx * jt, ty * jt);
        b.aplicarImpulso(-tx * jt, -ty * jt);

        cooldownChoque = COOLDOWN_CHOQUE;

        double intensidad = Math.max(jSobreA, jSobreB) / ESCALA_INTENSIDAD;
        boolean critico = intensidad > UMBRAL_CRITICO && rng.nextDouble() < PROB_CRITICO;
        double mCrit = critico ? MULT_CRITICO : 1;

        aplicarDano(b, a, jSobreB / ESCALA_INTENSIDAD, mCrit);
        aplicarDano(a, b, jSobreA / ESCALA_INTENSIDAD, mCrit);

        a.cargarEspiritu(intensidad * CARGA_ESPIRITU);
        b.cargarEspiritu(intensidad * CARGA_ESPIRITU);

        double cx = a.x() + nx * a.radio();
        double cy = a.y() + ny * a.radio();
        eventos.add(new Evento(TipoEvento.CHOQUE, cx, cy, nx, ny, intensidad, a, b, critico));
    }

    private static double fuerzaGiro(Peonza b) {
        if (b.estado() != Estado.GIRANDO) return 0;
        return b.ratioRpm() * (0.3 + b.pieza(Pieza.Categoria.ANILLO).agresividad());
    }

    private static void aplicarDano(Peonza victima, Peonza atacante, double intensidad, double mult) {
        double factor = intensidad * atacante.impactoTotal() / victima.defensa() * mult;
        victima.recibirGolpe(factor * FACTOR_DANO_INTEGRIDAD, factor * FACTOR_PERDIDA_RPM);
    }

    private void contenerEnEstadio(Peonza b) {
        if (!colisionable(b)) return;
        double r = Math.hypot(b.x(), b.y());
        double lim = estadio.radio() - b.radio();
        if (r <= lim || r < 1e-6) return;

        double ux = b.x() / r, uy = b.y() / r;
        double vr = b.vx() * ux + b.vy() * uy;
        double ang = Math.atan2(b.y(), b.x());

        // EXPULSIÓN: llega rápido a una tronera
        if (b.estado() == Estado.GIRANDO && estadio.enSalida(ang) && vr > estadio.velocidadExpulsion()) {
            b.expulsar();
            b.sumarVelocidad(ux * 80, uy * 80);
            eventos.add(new Evento(TipoEvento.EXPULSION, b.x() + ux * b.radio(), b.y() + uy * b.radio(),
                    ux, uy, vr / 50, b, null, false));
            return;
        }

        // Rebote contra el muro (o el labio de la tronera si va lenta)
        b.situar(ux * lim, uy * lim);
        if (vr > 0) {
            b.sumarVelocidad(-(1 + REBOTE_PARED) * vr * ux, -(1 + REBOTE_PARED) * vr * uy);
            if (b.estado() == Estado.GIRANDO) b.perderRpm(vr * PERDIDA_RPM_PARED);
            if (vr > 60) {
                eventos.add(new Evento(TipoEvento.PARED, b.x() + ux * b.radio(), b.y() + uy * b.radio(),
                        ux, uy, vr / 100, b, null, false));
            }
        }
    }

    private void actualizarEstado(Peonza b) {
        if (b.estado() != Estado.GIRANDO) return;
        if (b.evaluarEstado() == Estado.ESTALLADA) {
            eventos.add(new Evento(TipoEvento.ESTALLIDO, b.x(), b.y(), 0, 0, 20, b, null, true));
        }
    }
}
