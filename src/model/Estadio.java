package model;

/**
 * Geometría del estadio: un cuenco cóncavo con 3 troneras (salidas) en el borde.
 * Ángulos en radianes con eje Y hacia abajo (coordenadas de pantalla).
 */
public final class Estadio {

    /** Variantes de estadio: misma geometría, distinta pendiente y troneras. */
    public enum Tipo {
        CLASICO("Clásico", "El equilibrado de siempre", 2.6, 15, 90, 0x00f0ff),
        PLANO("Plano", "Poca pendiente y troneras anchas: más expulsiones", 1.7, 19, 75, 0xff7a3d),
        PROFUNDO("Profundo", "Mucha pendiente: todo cae al centro, premia la resistencia", 3.6, 11, 125, 0x8a5cff);

        public final String nombre;
        public final String descripcion;
        final double pendiente;
        final double semiAnchoGrados;
        final double velocidadExpulsion;
        /** Color del neón del borde (RGB). */
        public final int colorRgb;

        Tipo(String nombre, String descripcion, double pendiente, double semiAnchoGrados,
             double velocidadExpulsion, int colorRgb) {
            this.nombre = nombre;
            this.descripcion = descripcion;
            this.pendiente = pendiente;
            this.semiAnchoGrados = semiAnchoGrados;
            this.velocidadExpulsion = velocidadExpulsion;
            this.colorRgb = colorRgb;
        }
    }

    public static final double RADIO = 330;

    private final Tipo tipo;
    private final double radio;
    private final double pendiente;
    private final double semiAnchoSalida;
    private final double velocidadExpulsion;
    private final double[] angulosSalida;

    public Estadio() {
        this(Tipo.CLASICO);
    }

    /**
     * 330 px de radio; pendiente k (aceleración = -k * r); semiancho de las troneras;
     * velocidad radial mínima para salir despedido por una tronera.
     */
    public Estadio(Tipo tipo) {
        this(tipo, RADIO, tipo.pendiente, Math.toRadians(tipo.semiAnchoGrados), tipo.velocidadExpulsion);
    }

    private Estadio(Tipo tipo, double radio, double pendiente, double semiAnchoSalida, double velocidadExpulsion) {
        if (radio <= 0 || pendiente <= 0) throw new IllegalArgumentException("Estadio inválido");
        this.tipo = tipo;
        this.radio = radio;
        this.pendiente = pendiente;
        this.semiAnchoSalida = semiAnchoSalida;
        this.velocidadExpulsion = velocidadExpulsion;
        // Abajo, arriba-izquierda y arriba-derecha: lejos de las posiciones de lanzamiento.
        this.angulosSalida = new double[]{Math.toRadians(90), Math.toRadians(210), Math.toRadians(330)};
    }

    /** ¿El ángulo dado cae dentro de alguna tronera? */
    public boolean enSalida(double angulo) {
        for (double a : angulosSalida) {
            double diff = Math.atan2(Math.sin(angulo - a), Math.cos(angulo - a));
            if (Math.abs(diff) < semiAnchoSalida) return true;
        }
        return false;
    }

    public Tipo tipo() { return tipo; }
    public double radio() { return radio; }
    public double pendiente() { return pendiente; }
    public double semiAnchoSalida() { return semiAnchoSalida; }
    public double velocidadExpulsion() { return velocidadExpulsion; }

    public double[] angulosSalida() {
        return angulosSalida.clone();
    }
}
