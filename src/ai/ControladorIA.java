package ai;

import model.Peonza;
import model.Estadio;
import model.Pieza;

import java.util.List;
import java.util.Random;

/**
 * IA rival basada en estrategias simples (máquina de estados implícita).
 * Decide cada 120-220 ms para simular tiempo de reacción humano y no ser perfecta.
 * <p>
 * La {@link #dificultad() dificultad} (0..1) escala el tiempo de reacción, la agresividad
 * persiguiendo y la potencia de lanzamiento. 0.6 es la IA "normal" del combate rápido.
 */
public final class ControladorIA {

    public enum Estrategia {
        ATAQUE("Agresiva"), DEFENSA("Defensiva"), RESISTENCIA("Resistencia"), EQUILIBRADA("Equilibrada");

        public final String etiqueta;

        Estrategia(String etiqueta) {
            this.etiqueta = etiqueta;
        }
    }

    public static final double DIFICULTAD_NORMAL = 0.6;

    private Estadio estadio;
    private final Random rng;
    private double dificultad = DIFICULTAD_NORMAL;
    private Estrategia estrategia = Estrategia.EQUILIBRADA;
    private double tDecision;
    private double objX, objY;
    private double retardoEspecial = -1;

    public ControladorIA(Estadio estadio, Random rng) {
        this.estadio = estadio;
        this.rng = rng;
    }

    /** El estadio puede cambiar entre partidas (torneo, combate rápido). */
    public void setEstadio(Estadio estadio) {
        this.estadio = estadio;
    }

    /** Rival del torneo: piezas, estrategia y dificultad fijas. */
    public Peonza generarPeonza(Rival rival) {
        estrategia = rival.estrategia();
        dificultad = rival.dificultad();
        return new Peonza(rival.nombre(),
                rival.pieza(Pieza.Categoria.NUCLEO), rival.pieza(Pieza.Categoria.ANILLO),
                rival.pieza(Pieza.Categoria.DISCO), rival.pieza(Pieza.Categoria.PUNTA));
    }

    /** Elige estrategia y monta una peonza coherente con ella (75%) o con algo de azar. */
    public Peonza generarPeonza() {
        dificultad = DIFICULTAD_NORMAL;
        Estrategia[] todas = Estrategia.values();
        estrategia = todas[rng.nextInt(todas.length)];
        Pieza[] sel = new Pieza[Pieza.Categoria.values().length];
        for (Pieza.Categoria c : Pieza.Categoria.values()) {
            List<Pieza> opciones = Pieza.catalogo(c);
            Pieza elegida;
            if (estrategia != Estrategia.EQUILIBRADA && rng.nextDouble() < 0.75) {
                Pieza.Estilo buscado = estiloPara(estrategia);
                elegida = opciones.stream().filter(p -> p.estilo() == buscado).findFirst().orElse(opciones.get(0));
            } else {
                elegida = opciones.get(rng.nextInt(opciones.size()));
            }
            sel[c.ordinal()] = elegida;
        }
        String nombre = sel[0].nombre().split(" ")[0] + " " + sel[1].nombre().split(" ")[0];
        return new Peonza(nombre, sel[0], sel[1], sel[2], sel[3]);
    }

    /** @return {potencia 0..1, ángulo -1..1} */
    public double[] decidirLanzamiento() {
        double potencia = Math.min(1, (0.55 + rng.nextDouble() * 0.4) * (0.85 + 0.25 * dificultad));
        double angulo = switch (estrategia) {
            case ATAQUE -> -(0.5 + rng.nextDouble() * 0.4);         // inclinado a favor del giro: flower
            case RESISTENCIA, DEFENSA -> (rng.nextDouble() - 0.5) * 0.3; // casi recto al centro
            case EQUILIBRADA -> (rng.nextDouble() * 2 - 1) * 0.7;
        };
        retardoEspecial = -1;
        tDecision = 0;
        return new double[]{potencia, angulo};
    }

    /** Vector de inclinación normalizado [-1, 1] para este frame. */
    public double[] inclinacion(Peonza yo, Peonza rival, double dt) {
        tDecision -= dt;
        if (tDecision > 0) return new double[]{objX, objY};
        tDecision = (0.12 + rng.nextDouble() * 0.1) * factorReaccion();

        double r = Math.hypot(yo.x(), yo.y());
        double dx = rival.x() - yo.x(), dy = rival.y() - yo.y();
        double d = Math.max(1e-6, Math.hypot(dx, dy));
        double cx = r > 1e-6 ? -yo.x() / r : 0, cy = r > 1e-6 ? -yo.y() / r : 0; // hacia el centro

        Estrategia e = estrategia;
        if (e == Estrategia.EQUILIBRADA) {
            e = yo.ratioRpm() >= rival.ratioRpm() ? Estrategia.ATAQUE : Estrategia.RESISTENCIA;
        }

        double ix = 0, iy = 0;
        switch (e) {
            case ATAQUE -> {
                if (rival.enJuego()) {
                    // Apunta a la posición predicha del rival (0.25 s por delante)
                    double px = rival.x() + rival.vx() * 0.25 - yo.x();
                    double py = rival.y() + rival.vy() * 0.25 - yo.y();
                    double pd = Math.max(1e-6, Math.hypot(px, py));
                    // Con el manejo costando RPM, solo persigue a fondo si le sobra giro
                    double ganas = (yo.ratioRpm() > 0.45 ? 0.75 : 0.4) * (0.7 + 0.5 * dificultad);
                    ix = px / pd * ganas;
                    iy = py / pd * ganas;
                }
            }
            case DEFENSA -> {
                double fuerza = r > 70 ? Math.min(1, r / 200) * 0.6 : 0;
                ix = cx * fuerza;
                iy = cy * fuerza;
                if (d < 140) { // esquiva lateral
                    ix += -dy / d * 0.6;
                    iy += dx / d * 0.6;
                }
            }
            case RESISTENCIA -> {
                double fuerza = r > 60 ? Math.min(1, r / 200) * 0.7 : 0;
                ix = cx * fuerza;
                iy = cy * fuerza;
                if (d < 120) {
                    ix -= dx / d * 0.7;
                    iy -= dy / d * 0.7;
                }
            }
            default -> { }
        }

        // Instinto de supervivencia: lejos del borde
        if (r > estadio.radio() * 0.78) {
            ix += cx * 0.9;
            iy += cy * 0.9;
        }

        double n = Math.hypot(ix, iy);
        if (n > 1) {
            ix /= n;
            iy /= n;
        }
        objX = ix;
        objY = iy;
        return new double[]{objX, objY};
    }

    /** Decide si usar la habilidad este frame (con retardo de reacción). */
    public boolean quiereEspecial(Peonza yo, Peonza rival, double dt) {
        if (!yo.habilidadDisponible() || !rival.enJuego()) {
            retardoEspecial = -1;
            return false;
        }
        if (retardoEspecial < 0) retardoEspecial = (0.3 + rng.nextDouble() * 0.6) * factorReaccion();
        retardoEspecial -= dt;
        if (retardoEspecial > 0) return false;

        double dx = rival.x() - yo.x(), dy = rival.y() - yo.y();
        double d = Math.hypot(dx, dy);
        boolean oportunidad = switch (yo.habilidad()) {
            case EMBESTIDA -> d < 260 && (estrategia == Estrategia.ATAQUE
                    || rival.tambaleando()
                    || rival.burstIntegrity() < 35
                    || rng.nextDouble() < 0.03);
            case ESCUDO -> {
                // Se acerca rápido, viene con Embestida o tengo poca integridad
                double dd = Math.max(1e-6, d);
                double acercamiento = -((rival.vx() - yo.vx()) * dx + (rival.vy() - yo.vy()) * dy) / dd;
                yield d < 150 && (acercamiento > 160
                        || rival.habilidadActiva(Peonza.Habilidad.EMBESTIDA)
                        || yo.burstIntegrity() < 45);
            }
            case RENACER -> yo.tambaleando() || yo.rpm() < yo.rpmMax() * 0.35;
        };
        if (oportunidad) retardoEspecial = -1;
        return oportunidad;
    }

    public Estrategia estrategia() {
        return estrategia;
    }

    public double dificultad() {
        return dificultad;
    }

    /** 1.0 con dificultad normal; más lento con dificultad baja, más rápido con alta. */
    private double factorReaccion() {
        return 1.6 - dificultad;
    }

    private static Pieza.Estilo estiloPara(Estrategia e) {
        return switch (e) {
            case ATAQUE -> Pieza.Estilo.ATAQUE;
            case DEFENSA -> Pieza.Estilo.DEFENSA;
            case RESISTENCIA, EQUILIBRADA -> Pieza.Estilo.RESISTENCIA;
        };
    }
}
