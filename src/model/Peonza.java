package model;

import java.util.EnumMap;
import java.util.Map;
import java.util.Objects;

/**
 * Estado físico de una peonza en la arena.
 * <p>
 * Las stats derivadas (masa, fricción, agilidad, impacto, defensa, radio) se calculan
 * una sola vez a partir de las 4 piezas y son inmutables.
 * <p>
 * El estado dinámico es privado y solo cambia mediante operaciones con significado
 * ({@link #recibirGolpe}, {@link #perderRpm}, {@link #aplicarImpulso}...). Así las
 * invariantes se cumplen siempre, haga lo que haga el resto del código:
 * <ul>
 *   <li>0 ≤ rpm ≤ rpmMax</li>
 *   <li>0 ≤ burstIntegrity ≤ 100 y 0 ≤ spiritCharge ≤ 100</li>
 *   <li>con el Escudo activo no se recibe daño de Burst</li>
 *   <li>fuera de juego (parada, fuera o burst) no se recibe daño ni se carga espíritu</li>
 * </ul>
 * Los métodos son diminutos: la JVM los inlinea, así que encapsular no cuesta rendimiento.
 */
public class Peonza {

    /** RPM de referencia para normalizar (máximo de lanzamiento). */
    public static final double RPM_REFERENCIA = 6000.0;
    /** Por debajo de este % de las RPM iniciales la peonza empieza a tambalearse. */
    public static final double UMBRAL_TAMBALEO = 0.25;
    public static final int LONGITUD_ESTELA = 22;
    /** Fracción de la pérdida de RPM que se sigue recibiendo con el Escudo activo. */
    public static final double RPM_CON_ESCUDO = 0.4;

    public enum Estado { GIRANDO, PARADA, FUERA, BURST }

    /** Habilidad activa: la decide el estilo de la Núcleo. */
    public enum Habilidad {
        EMBESTIDA("Embestida", 0.7, "Impulso hacia el rival con x2 de impacto"),
        ESCUDO("Escudo", 1.6, "1,6 s inmune al daño de Burst y mitad de retroceso"),
        RENACER("Renacer", 0.8, "Recupera un 25% de las RPM iniciales (1 vez por ronda)");

        public final String nombre;
        public final double duracion;
        public final String descripcion;

        Habilidad(String nombre, double duracion, String descripcion) {
            this.nombre = nombre;
            this.duracion = duracion;
            this.descripcion = descripcion;
        }
    }

    private final String nombre;
    private final Map<Pieza.Categoria, Pieza> configuracion = new EnumMap<>(Pieza.Categoria.class);

    // --- Stats derivadas (inmutables) ---
    private final double masaTotal;
    private final double friccionTotal;
    private final double agilidad;
    private final double impactoTotal;
    private final double defensa;
    private final double radio;

    // --- Estado dinámico (coordenadas relativas al centro del estadio, en px) ---
    private double x, y, vx, vy;
    private double anguloRotacion;
    private double rpm, rpmMax = 1;
    private double burstIntegrity = 100;
    private double spiritCharge;
    private double especialTimer;
    private double fasePrecesion;
    private double tiempoFuera;
    private Estado estado = Estado.GIRANDO;
    /** Renacer solo se puede usar una vez por ronda (el fénix renace una vez). */
    private boolean renacerUsado;

    // Estela en buffer circular: cero allocations por frame.
    private final double[] estelaX = new double[LONGITUD_ESTELA];
    private final double[] estelaY = new double[LONGITUD_ESTELA];
    private int estelaCabeza;
    private int estelaTam;

    public Peonza(String nombre, Pieza nucleo, Pieza anillo, Pieza disco, Pieza punta) {
        this.nombre = Objects.requireNonNull(nombre);
        colocarPieza(nucleo, Pieza.Categoria.NUCLEO);
        colocarPieza(anillo, Pieza.Categoria.ANILLO);
        colocarPieza(disco, Pieza.Categoria.DISCO);
        colocarPieza(punta, Pieza.Categoria.PUNTA);

        masaTotal = nucleo.pesoGramos() + anillo.pesoGramos() + disco.pesoGramos() + punta.pesoGramos();
        friccionTotal = nucleo.friccionPunta() + anillo.friccionPunta() + disco.friccionPunta() + punta.friccionPunta();
        // La punta manda en el movimiento; el anillo aporta algo de "mordida".
        agilidad = clamp(punta.agresividad() + anillo.agresividad() * 0.3, 0, 1);
        // Producto de multiplicadores suavizado con una potencia para no disparar los extremos.
        impactoTotal = Math.pow(nucleo.impacto() * anillo.impacto() * disco.impacto() * punta.impacto(), 0.6);
        defensa = (masaTotal / 55.0) * (1 + 0.35 * (1 - anillo.agresividad()) + 0.25 * (1 - nucleo.agresividad()));
        radio = 20 + (anillo.pesoGramos() + disco.pesoGramos()) * 0.13;
    }

    private void colocarPieza(Pieza p, Pieza.Categoria esperada) {
        Objects.requireNonNull(p, esperada.etiqueta);
        if (p.tipo() != esperada) {
            throw new IllegalArgumentException(p.nombre() + " no es una pieza de tipo " + esperada.etiqueta);
        }
        configuracion.put(esperada, p);
    }

    /** Reinicia el estado dinámico para un nuevo lanzamiento. */
    public void lanzar(double x, double y, double vx, double vy, double rpmInicial) {
        if (rpmInicial < 0 || Double.isNaN(rpmInicial)) {
            throw new IllegalArgumentException("RPM de lanzamiento inválidas: " + rpmInicial);
        }
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.rpm = rpmInicial;
        this.rpmMax = Math.max(1, rpmInicial);
        this.burstIntegrity = 100;
        this.spiritCharge = 0;
        this.especialTimer = 0;
        this.tiempoFuera = 0;
        this.fasePrecesion = 0;
        this.estado = Estado.GIRANDO;
        this.renacerUsado = false;
        this.estelaTam = 0;
    }

    // =====================================================================================
    // Movimiento (lo usa el motor físico)
    // =====================================================================================

    /** v += a·dt */
    public void acelerar(double ax, double ay, double dt) {
        vx += ax * dt;
        vy += ay * dt;
    }

    /** Cambio de velocidad directo (independiente de la masa). */
    public void sumarVelocidad(double dvx, double dvy) {
        vx += dvx;
        vy += dvy;
    }

    /** Impulso J: v += J / m (la masa decide cuánto se mueve). */
    public void aplicarImpulso(double jx, double jy) {
        vx += jx / masaTotal;
        vy += jy / masaTotal;
    }

    /** Multiplica la velocidad (rozamiento): factor en [0, 1]. */
    public void amortiguar(double factor) {
        vx *= factor;
        vy *= factor;
    }

    /** x += v·dt */
    public void avanzar(double dt) {
        x += vx * dt;
        y += vy * dt;
    }

    public void desplazar(double dx, double dy) {
        x += dx;
        y += dy;
    }

    public void situar(double nx, double ny) {
        x = nx;
        y = ny;
    }

    // =====================================================================================
    // Giro
    // =====================================================================================

    public void perderRpm(double cantidad) {
        if (cantidad > 0) rpm = Math.max(0, rpm - cantidad);
    }

    public void ganarRpm(double cantidad) {
        if (cantidad > 0) rpm = Math.min(rpmMax, rpm + cantidad);
    }

    /** Ángulo de dibujo (no afecta a la física). */
    public void girar(double radianes) {
        anguloRotacion += radianes;
    }

    public void avanzarPrecesion(double radianes) {
        fasePrecesion += radianes;
    }

    // =====================================================================================
    // Combate
    // =====================================================================================

    /** Aplica un golpe. Aquí vive la regla del Escudo: nadie puede saltársela. */
    public void recibirGolpe(double danoBurst, double perdidaRpm) {
        if (!enJuego()) return;
        if (habilidadActiva(Habilidad.ESCUDO)) {
            perderRpm(perdidaRpm * RPM_CON_ESCUDO);
            return;
        }
        burstIntegrity = Math.max(0, burstIntegrity - Math.max(0, danoBurst));
        perderRpm(perdidaRpm);
    }

    /** Solo carga en juego y con la habilidad inactiva (no se encadenan habilidades). */
    public void cargarEspiritu(double cantidad) {
        if (!enJuego() || especialTimer > 0) return;
        spiritCharge = Math.max(0, Math.min(100, spiritCharge + cantidad));
    }

    /**
     * Gasta el espíritu y arranca la habilidad. Los efectos físicos (impulso, RPM)
     * los aplica el motor, que es quien conoce al rival y las constantes.
     * @return false si no estaba disponible
     */
    public boolean consumirHabilidad() {
        if (!habilidadDisponible()) return false;
        Habilidad h = habilidad();
        especialTimer = h.duracion;
        spiritCharge = 0;
        if (h == Habilidad.RENACER) renacerUsado = true;
        return true;
    }

    public void avanzarTemporizadores(double dt) {
        especialTimer = Math.max(0, especialTimer - dt);
        if (estado == Estado.FUERA || estado == Estado.BURST) tiempoFuera += dt;
    }

    /** OVER FINISH: sale por una tronera. */
    public void expulsar() {
        if (estado != Estado.GIRANDO) return;
        estado = Estado.FUERA;
        tiempoFuera = 0;
    }

    /**
     * Aplica las transiciones de fin (BURST si la integridad llegó a 0, PARADA si no quedan RPM).
     * @return el estado resultante
     */
    public Estado evaluarEstado() {
        if (estado == Estado.GIRANDO) {
            if (burstIntegrity <= 0) {
                estado = Estado.BURST;
                tiempoFuera = 0;
            } else if (rpm <= 0) {
                estado = Estado.PARADA;
            }
        }
        return estado;
    }

    // =====================================================================================
    // Memento (repeticiones)
    // =====================================================================================

    /**
     * Foto inmutable del estado dinámico (patrón Memento). Permite grabar y reproducir
     * sin exponer los campos ni romper las invariantes.
     */
    public record Instantanea(double x, double y, double anguloRotacion, double rpm, double rpmMax,
                              double burstIntegrity, double spiritCharge, double especialTimer,
                              double fasePrecesion, double tiempoFuera, Estado estado, boolean renacerUsado) {

        /** Interpolación lineal entre dos fotos (t en 0..1); lo discreto se toma de la más cercana. */
        public static Instantanea interpolar(Instantanea a, Instantanea b, double t) {
            Instantanea discreta = t < 0.5 ? a : b;
            return new Instantanea(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.anguloRotacion, b.anguloRotacion, t),
                    lerp(a.rpm, b.rpm, t), b.rpmMax, lerp(a.burstIntegrity, b.burstIntegrity, t),
                    lerp(a.spiritCharge, b.spiritCharge, t), lerp(a.especialTimer, b.especialTimer, t),
                    lerp(a.fasePrecesion, b.fasePrecesion, t), lerp(a.tiempoFuera, b.tiempoFuera, t),
                    discreta.estado, discreta.renacerUsado);
        }

        private static double lerp(double a, double b, double t) {
            return a + (b - a) * t;
        }
    }

    public Instantanea instantanea() {
        return new Instantanea(x, y, anguloRotacion, rpm, rpmMax, burstIntegrity, spiritCharge,
                especialTimer, fasePrecesion, tiempoFuera, estado, renacerUsado);
    }

    /** Restaura una foto. Re-aplica los límites: ni una foto puede romper las invariantes. */
    public void restaurar(Instantanea f) {
        x = f.x();
        y = f.y();
        vx = 0;
        vy = 0;
        anguloRotacion = f.anguloRotacion();
        rpmMax = Math.max(1, f.rpmMax());
        rpm = clamp(f.rpm(), 0, rpmMax);
        burstIntegrity = clamp(f.burstIntegrity(), 0, 100);
        spiritCharge = clamp(f.spiritCharge(), 0, 100);
        especialTimer = Math.max(0, f.especialTimer());
        fasePrecesion = f.fasePrecesion();
        tiempoFuera = Math.max(0, f.tiempoFuera());
        estado = f.estado();
        renacerUsado = f.renacerUsado();
    }

    /** Peonza con las mismas piezas (para repeticiones o vistas previas). */
    public Peonza copiaPiezas() {
        return new Peonza(nombre, pieza(Pieza.Categoria.NUCLEO), pieza(Pieza.Categoria.ANILLO),
                pieza(Pieza.Categoria.DISCO), pieza(Pieza.Categoria.PUNTA));
    }

    // =====================================================================================
    // Consultas
    // =====================================================================================

    public Habilidad habilidad() {
        return switch (pieza(Pieza.Categoria.NUCLEO).estilo()) {
            case ATAQUE -> Habilidad.EMBESTIDA;
            case DEFENSA -> Habilidad.ESCUDO;
            case RESISTENCIA -> Habilidad.RENACER;
        };
    }

    /** ¿Puede usar la habilidad ahora mismo? */
    public boolean habilidadDisponible() {
        return estado == Estado.GIRANDO && spiritCharge >= 100
                && !(habilidad() == Habilidad.RENACER && renacerUsado);
    }

    public boolean habilidadActiva(Habilidad h) {
        return especialTimer > 0 && habilidad() == h;
    }

    public boolean enJuego() {
        return estado == Estado.GIRANDO;
    }

    /** RPM normalizadas 0..1 respecto a la referencia. */
    public double ratioRpm() {
        return clamp(rpm / RPM_REFERENCIA, 0, 1);
    }

    public boolean tambaleando() {
        // rpm > 0: antes del lanzamiento (rpm = 0) no hay tambaleo
        return estado == Estado.GIRANDO && rpm > 0 && rpm < rpmMax * UMBRAL_TAMBALEO;
    }

    /** 0 cuando gira estable, 1 justo antes de pararse. */
    public double amplitudTambaleo() {
        if (!tambaleando()) return 0;
        return clamp(1 - rpm / (rpmMax * UMBRAL_TAMBALEO), 0, 1);
    }

    public void registrarEstela() {
        estelaX[estelaCabeza] = x;
        estelaY[estelaCabeza] = y;
        estelaCabeza = (estelaCabeza + 1) % LONGITUD_ESTELA;
        estelaTam = Math.min(estelaTam + 1, LONGITUD_ESTELA);
    }

    public int estelaTam() {
        return estelaTam;
    }

    /** i = 0 es el punto más antiguo. */
    public double estelaX(int i) {
        return estelaX[indiceEstela(i)];
    }

    public double estelaY(int i) {
        return estelaY[indiceEstela(i)];
    }

    private int indiceEstela(int i) {
        return Math.floorMod(estelaCabeza - estelaTam + i, LONGITUD_ESTELA);
    }

    // --- Stats normalizadas 0..1 para la UI del garaje ---
    public double statAtaque() {
        return clamp(impactoTotal / 1.8, 0, 1);
    }

    public double statDefensa() {
        return clamp(defensa / 2.1, 0, 1);
    }

    public double statResistencia() {
        return clamp((1.45 - friccionTotal) / 1.2, 0, 1);
    }

    public double statAgilidad() {
        return agilidad;
    }

    public Pieza pieza(Pieza.Categoria categoria) {
        return configuracion.get(categoria);
    }

    public double x() { return x; }
    public double y() { return y; }
    public double vx() { return vx; }
    public double vy() { return vy; }
    public double anguloRotacion() { return anguloRotacion; }
    public double rpm() { return rpm; }
    public double rpmMax() { return rpmMax; }
    public double burstIntegrity() { return burstIntegrity; }
    public double spiritCharge() { return spiritCharge; }
    public double especialTimer() { return especialTimer; }
    public double fasePrecesion() { return fasePrecesion; }
    public double tiempoFuera() { return tiempoFuera; }
    public Estado estado() { return estado; }
    public boolean renacerUsado() { return renacerUsado; }
    public String nombre() { return nombre; }
    public double masaTotal() { return masaTotal; }
    public double friccionTotal() { return friccionTotal; }
    public double agilidad() { return agilidad; }
    public double impactoTotal() { return impactoTotal; }
    public double defensa() { return defensa; }
    public double radio() { return radio; }

    private static double clamp(double v, double min, double max) {
        return Math.max(min, Math.min(max, v));
    }
}
