package game;

import ai.ControladorIA;
import model.Peonza;
import model.Estadio;
import model.Pieza;
import physics.MotorFisico;

import java.util.Queue;
import java.util.Random;
import java.util.concurrent.ConcurrentLinkedQueue;

/**
 * Contexto del patrón <b>State</b>: Garaje → Lanzamiento → Combate → Fin de ronda → Fin de partida.
 * <p>
 * Cada fase es una clase ({@link FaseGaraje}, {@link FaseLanzamiento}, {@link FaseCombate},
 * {@link FaseFinRonda}, {@link FaseFinPartida}) que decide qué hacer con cada tecla y cada frame.
 * Partida guarda lo que comparten (peonzas, puntos, servicios) y ofrece las transiciones.
 * Añadir una fase nueva = una clase nueva, sin tocar las demás.
 * <p>
 * No depende de Swing/AWT: recibe {@link Accion}es abstractas, así la lógica es testeable
 * en headless y la vista solo lee estado. El hilo del game loop llama a {@link #update(double)};
 * el teclado (hilo EDT) solo encola entradas en una cola concurrente.
 */
public final class Partida {

    public enum Fase { MENU, TORNEO, GARAJE, LANZAMIENTO, COMBATE, FIN_RONDA, REPETICION, FIN_PARTIDA }

    public enum Modo { RAPIDO, TORNEO }

    public enum Accion { ARRIBA, ABAJO, IZQUIERDA, DERECHA, ACCION, CONFIRMAR, REINICIAR, SALIR }

    public enum Desenlace {
        DESGASTE("DESGASTE", 1), EXPULSION("EXPULSIÓN", 1), ESTALLIDO("ESTALLIDO", 2), EMPATE("EMPATE", 0);

        public final String titulo;
        public final int puntos;

        Desenlace(String titulo, int puntos) {
            this.titulo = titulo;
            this.puntos = puntos;
        }
    }

    private record Entrada(Accion accion, boolean pulsada) { }

    /** Sonidos que la partida pide reproducir; la implementación vive fuera (audio). */
    public enum Sonido { CHOQUE, CRITICO, PARED, EXPULSION, ESTALLIDO, EMBESTIDA, ESCUDO, RENACER,
        CUENTA, LANZAR, PUNTO, FALLO, VICTORIA, DERROTA, UI }

    /**
     * Observador de audio. La lógica no sabe nada de javax.sound: solo notifica.
     * Se llama desde el hilo del game loop, así que la implementación no debe bloquear.
     */
    public interface Oyente {
        Oyente NULO = new Oyente() {
            @Override public void sonido(Sonido s, double intensidad) { }
            @Override public void giro(double ratioJugador, double ratioRival, double tambaleoJugador) { }
        };

        void sonido(Sonido s, double intensidad);

        void giro(double ratioJugador, double ratioRival, double tambaleoJugador);
    }

    public static final int PUNTOS_VICTORIA = 3;
    public static final double DURACION_LANZAMIENTO = 3.0;
    public static final double RPM_MIN = 3000, RPM_MAX = 6000;
    static final double DISTANCIA_SALIDA = 0.62;

    // --- Servicios ---
    private final Random rng;
    private Estadio estadio = new Estadio();
    private MotorFisico motor;
    private final ControladorIA ia;
    private final Efectos efectos;
    private final SimulacionCombate simulacion;
    private Oyente oyente = Oyente.NULO;
    private Records records = Records.enMemoria();

    // --- Entrada ---
    private final Queue<Entrada> entradas = new ConcurrentLinkedQueue<>();
    /** Punto de la arena al que apunta el ratón/dedo (null = sin puntero). Lo escribe el EDT. */
    private volatile double[] objetivoPuntero;
    private final boolean[] mantenidas = new boolean[Accion.values().length];
    private double[] controlJugador = {0, 0};

    // --- Fases (una instancia de cada; guardan su propio estado) ---
    private final FaseMenu menu;
    private final FaseTorneo faseTorneo;
    private final FaseGaraje garaje;
    private final FaseLanzamiento lanzamiento;
    private final FaseCombate combate;
    private final FaseFinRonda finRonda;
    private final FaseFinPartida finPartida;
    private final FaseRepeticion repeticion;
    /** volatile: el EDT lo lee (ratón) mientras el game loop lo cambia. */
    private volatile EstadoFase estado;
    private double tiempoFase, tiempoGlobal;

    // --- Datos compartidos de la partida ---
    private Modo modo = Modo.RAPIDO;
    private Torneo torneo;
    private Peonza previewRival;
    /** Se fija al empezar cada partida: el torneo avanza al terminar y no debe cambiar el marcador. */
    private String nombreRivalPartida = "";
    private Peonza jugador, rival;
    private int puntosJugador, puntosRival, ronda;
    private double banner;
    private Desenlace ultimoDesenlace;
    private Boolean ganadorRondaJugador; // null = empate
    private boolean repeticionVista;

    public Partida() {
        this(new Random());
    }

    /** Con semilla fija la partida es reproducible: imprescindible para tests y repeticiones. */
    public Partida(Random rng) {
        this.rng = rng;
        this.motor = new MotorFisico(estadio, rng);
        this.ia = new ControladorIA(estadio, rng);
        this.efectos = new Efectos(rng);
        this.simulacion = new SimulacionCombate(this);
        this.menu = new FaseMenu(this);
        this.faseTorneo = new FaseTorneo(this);
        this.garaje = new FaseGaraje(this);
        this.lanzamiento = new FaseLanzamiento(this);
        this.combate = new FaseCombate(this);
        this.finRonda = new FaseFinRonda(this);
        this.finPartida = new FaseFinPartida(this);
        this.repeticion = new FaseRepeticion(this);
        this.estado = menu;
    }

    public void setOyente(Oyente oyente) {
        this.oyente = oyente == null ? Oyente.NULO : oyente;
    }

    /** Dónde se guardan los récords (por defecto, en memoria). */
    public void setRecords(Records records) {
        this.records = records == null ? Records.enMemoria() : records;
    }

    // =====================================================================================
    // Entrada (llamable desde cualquier hilo)
    // =====================================================================================

    public void entrada(Accion accion, boolean pulsada) {
        entradas.add(new Entrada(accion, pulsada));
    }

    /** Coordenadas relativas al centro del estadio. Clic/arrastre: guiar en combate o fijar potencia. */
    public void apuntar(double x, double y, boolean pulsacionInicial) {
        objetivoPuntero = new double[]{x, y};
        if (pulsacionInicial && estado.fase() == Fase.LANZAMIENTO) entrada(Accion.ACCION, true);
    }

    public void soltarPuntero() {
        objetivoPuntero = null;
    }

    private void procesarEntradas() {
        Entrada e;
        while ((e = entradas.poll()) != null) {
            mantenidas[e.accion().ordinal()] = e.pulsada();
            if (e.pulsada()) estado.alPulsar(e.accion());   // la fase actual decide
        }
    }

    boolean mantenida(Accion a) {
        return mantenidas[a.ordinal()];
    }

    // =====================================================================================
    // Bucle principal
    // =====================================================================================

    public void update(double dt) {
        procesarEntradas();
        tiempoGlobal += dt;
        tiempoFase += dt;
        banner = Math.max(0, banner - dt);
        efectos.update(dt);

        estado.actualizar(dt);                               // la fase actual decide

        Fase f = estado.fase();
        boolean hayCombate = f == Fase.COMBATE || f == Fase.FIN_RONDA || f == Fase.REPETICION;
        oyente.giro(hayCombate && jugador().enJuego() ? jugador().ratioRpm() : 0,
                hayCombate && rival().enJuego() ? rival().ratioRpm() : 0,
                hayCombate ? jugador().amplitudTambaleo() : 0);
    }

    // =====================================================================================
    // Transiciones (las llaman las fases; ninguna fase crea a otra)
    // =====================================================================================

    private void cambiarA(EstadoFase nuevo) {
        controlJugador = new double[]{0, 0};
        estado = nuevo;
        tiempoFase = 0;
    }

    void irAlMenu() {
        efectos.limpiar();
        torneo = null;
        cambiarA(menu);
    }

    void empezarRapido(Estadio.Tipo tipoEstadio) {
        modo = Modo.RAPIDO;
        torneo = null;
        configurarEstadio(tipoEstadio);
        irAlGaraje();
    }

    void empezarTorneo() {
        modo = Modo.TORNEO;
        torneo = new Torneo();
        irAlTorneo();
    }

    void irAlTorneo() {
        efectos.limpiar();
        ai.Rival r = torneo.rivalActual();
        previewRival = new Peonza(r.nombre(), r.pieza(Pieza.Categoria.NUCLEO), r.pieza(Pieza.Categoria.ANILLO),
                r.pieza(Pieza.Categoria.DISCO), r.pieza(Pieza.Categoria.PUNTA));
        previewRival.lanzar(0, 0, 0, 0, 5200);
        cambiarA(faseTorneo);
    }

    void irAlGaraje() {
        efectos.limpiar();
        garaje.alEntrar();
        cambiarA(garaje);
    }

    /** Vuelve atrás desde el garaje: al torneo si estás en uno, si no al menú. */
    void volverDesdeGaraje() {
        if (modo == Modo.TORNEO && torneo != null) irAlTorneo();
        else irAlMenu();
    }

    /** ESC en combate: en torneo es rendirse (cuesta una vida); en combate rápido, volver al garaje. */
    void abandonar() {
        if (modo == Modo.TORNEO && torneo != null && !torneo.terminado()) {
            torneo.registrarResultado(false);
            guardarRecordSiTermina();
            irAlTorneo();
        } else {
            irAlGaraje();
        }
    }

    /** Cambia de estadio: el motor y la IA pasan a trabajar sobre el nuevo. */
    private void configurarEstadio(Estadio.Tipo tipo) {
        if (estadio.tipo() == tipo) return;
        estadio = new Estadio(tipo);
        motor = new MotorFisico(estadio, rng);
        ia.setEstadio(estadio);
    }

    void empezarPartida(Peonza nuevoJugador) {
        jugador = nuevoJugador;
        if (modo == Modo.TORNEO) {
            ai.Rival r = torneo.rivalActual();
            configurarEstadio(r.estadio());
            rival = ia.generarPeonza(r);
            nombreRivalPartida = r.nombre() + " · " + r.titulo();
        } else {
            rival = ia.generarPeonza();
            nombreRivalPartida = "IA · " + ia.estrategia().etiqueta;
        }
        puntosJugador = 0;
        puntosRival = 0;
        ronda = 0;
        prepararLanzamiento(true);
    }

    /** @param nuevaRonda false = reinicio de la ronda actual sin sumar contador */
    void prepararLanzamiento(boolean nuevaRonda) {
        if (nuevaRonda) ronda++;
        efectos.limpiar();
        simulacion.reiniciar();
        lanzamiento.alEntrar();
        double d = estadio.radio() * DISTANCIA_SALIDA;
        jugador.lanzar(-d, 0, 0, 0, 0);
        rival.lanzar(d, 0, 0, 0, 0);
        cambiarA(lanzamiento);
    }

    void empezarCombate() {
        banner = 1.3;
        oyente.sonido(Sonido.LANZAR, 1);
        cambiarA(combate);
    }

    void terminarRonda(Desenlace desenlace, Boolean ganoJugador) {
        repeticionVista = false;
        ultimoDesenlace = desenlace;
        ganadorRondaJugador = ganoJugador;
        if (Boolean.TRUE.equals(ganoJugador)) {
            puntosJugador += desenlace.puntos;
            oyente.sonido(Sonido.PUNTO, 1);
        } else if (Boolean.FALSE.equals(ganoJugador)) {
            puntosRival += desenlace.puntos;
            oyente.sonido(Sonido.FALLO, 1);
        }
        cambiarA(finRonda);
    }

    /** Los finales espectaculares (ESTALLIDO y EXPULSIÓN) merecen repetición, una vez por ronda. */
    boolean tocaRepeticion() {
        return !repeticionVista && (ultimoDesenlace == Desenlace.ESTALLIDO || ultimoDesenlace == Desenlace.EXPULSION);
    }

    void iniciarRepeticion() {
        repeticionVista = true;
        repeticion.alEntrar(simulacion.grabacion(), jugador, rival);
        cambiarA(repeticion);
    }

    /** Vuelve al banner del fin de ronda, ya pasada la cámara lenta. */
    void terminarRepeticion() {
        cambiarA(finRonda);
        tiempoFase = FaseFinRonda.TRAS_REPETICION;
    }

    void irAFinPartida() {
        cambiarA(finPartida);
        oyente.sonido(jugadorGanaPartida() ? Sonido.VICTORIA : Sonido.DERROTA, 1);
        if (modo == Modo.TORNEO && torneo != null && !torneo.terminado()) {
            torneo.registrarResultado(jugadorGanaPartida());
            guardarRecordSiTermina();
        }
    }

    /** Tras ver el resultado: al torneo o al garaje según el modo. */
    void salirDeFinPartida() {
        if (modo == Modo.TORNEO && torneo != null) irAlTorneo();
        else irAlGaraje();
    }

    private void guardarRecordSiTermina() {
        if (torneo.terminado()) {
            records.registrarTorneo(torneo.rivalesVencidos(), torneo.estado() == Torneo.Estado.CAMPEON);
        }
    }

    // =====================================================================================
    // Acceso para las fases (paquete)
    // =====================================================================================

    Random rng() { return rng; }
    MotorFisico motor() { return motor; }
    ControladorIA ia() { return ia; }
    Oyente oyente() { return oyente; }
    SimulacionCombate simulacion() { return simulacion; }

    void setControlJugador(double[] control) {
        controlJugador = control;
    }

    double[] objetivoPunteroInterno() {
        return objetivoPuntero;
    }

    // =====================================================================================
    // Lectura de estado para la vista
    // =====================================================================================

    public boolean partidaTerminada() {
        return puntosJugador >= PUNTOS_VICTORIA || puntosRival >= PUNTOS_VICTORIA;
    }

    public boolean jugadorGanaPartida() {
        return puntosJugador >= PUNTOS_VICTORIA && puntosJugador > puntosRival;
    }

    public Fase fase() { return estado.fase(); }
    public double tiempoFase() { return tiempoFase; }
    public double tiempoGlobal() { return tiempoGlobal; }
    public Estadio estadio() { return estadio; }
    // Durante la repetición la vista ve las copias que se están reproduciendo
    public Efectos efectos() { return enRepeticion() ? repeticion.efectos() : efectos; }
    public Peonza jugador() { return enRepeticion() ? repeticion.jugador() : jugador; }
    public Peonza rival() { return enRepeticion() ? repeticion.rival() : rival; }
    public double progresoRepeticion() { return enRepeticion() ? repeticion.progreso() : 0; }

    private boolean enRepeticion() {
        return estado == repeticion;
    }
    public int puntosJugador() { return puntosJugador; }
    public int puntosRival() { return puntosRival; }
    public int ronda() { return ronda; }
    public double banner() { return banner; }
    public Desenlace ultimoDesenlace() { return ultimoDesenlace; }
    public Boolean ganadorRondaJugador() { return ganadorRondaJugador; }
    public ControladorIA.Estrategia estrategiaIA() { return ia.estrategia(); }
    public Modo modo() { return modo; }
    /** null fuera del modo torneo. */
    public Torneo torneo() { return torneo; }
    public Records records() { return records; }
    public Peonza previewRival() { return previewRival; }
    public int opcionMenu() { return menu.opcion(); }
    public Estadio.Tipo estadioMenu() { return menu.estadioElegido(); }

    /** Cómo se presenta al rival en el marcador. */
    public String nombreRival() {
        return nombreRivalPartida;
    }

    // Delegan en la fase que guarda ese estado
    public Peonza preview() { return garaje.preview(); }
    public int categoriaSeleccionada() { return garaje.categoriaSeleccionada(); }
    public int seleccion(Pieza.Categoria c) { return garaje.seleccion(c); }
    public double potencia() { return lanzamiento.potencia(); }
    public boolean potenciaFijada() { return lanzamiento.potenciaFijada(); }
    public double anguloLanzamiento() { return lanzamiento.angulo(); }

    public double rpmLanzamientoActual() {
        return RPM_MIN + lanzamiento.potencia() * (RPM_MAX - RPM_MIN);
    }

    /** Vector de control aplicado en el último paso (para el indicador visual). */
    public double[] controlJugador() {
        return estado.fase() == Fase.COMBATE ? controlJugador.clone() : new double[]{0, 0};
    }

    public double[] objetivoPuntero() {
        double[] o = objetivoPuntero;
        return o == null ? null : o.clone();
    }
}
