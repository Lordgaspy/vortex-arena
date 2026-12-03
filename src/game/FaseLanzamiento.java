package game;

import game.Partida.Accion;
import model.Peonza;

/** Lanzamiento: 3 s con barra de potencia oscilante (ESPACIO la fija) y ángulo con ← →. */
final class FaseLanzamiento implements EstadoFase {

    private final Partida p;
    private double potencia;
    private boolean fijada;
    private double angulo;
    private double[] lanzamientoIA = {0.7, 0};
    private int ultimaCuenta;

    FaseLanzamiento(Partida p) {
        this.p = p;
    }

    void alEntrar() {
        fijada = false;
        potencia = 0;
        angulo = 0;
        ultimaCuenta = 0;
        lanzamientoIA = p.ia().decidirLanzamiento();
    }

    @Override
    public Partida.Fase fase() {
        return Partida.Fase.LANZAMIENTO;
    }

    @Override
    public void alPulsar(Accion a) {
        if (a == Accion.ACCION && !fijada) {
            fijada = true;
            p.oyente().sonido(Partida.Sonido.UI, 1);
        }
        if (a == Accion.SALIR) p.irAlGaraje();
    }

    @Override
    public void actualizar(double dt) {
        if (!fijada) potencia = 0.5 + 0.5 * Math.sin(p.tiempoFase() * 4.4 - Math.PI / 2);
        double dir = (p.mantenida(Accion.DERECHA) ? 1 : 0) - (p.mantenida(Accion.IZQUIERDA) ? 1 : 0);
        angulo = Math.max(-1, Math.min(1, angulo + dir * 1.4 * dt));

        int cuenta = (int) Math.ceil(Partida.DURACION_LANZAMIENTO - p.tiempoFase());
        if (cuenta != ultimaCuenta && cuenta > 0) {
            ultimaCuenta = cuenta;
            p.oyente().sonido(Partida.Sonido.CUENTA, 1);
        }
        if (p.tiempoFase() >= Partida.DURACION_LANZAMIENTO) {
            lanzarBey(p.jugador(), -1, angulo, potencia);
            lanzarBey(p.rival(), 1, lanzamientoIA[1], lanzamientoIA[0]);
            p.empezarCombate();
        }
    }

    /**
     * El ángulo -1..1 rota la dirección "hacia el centro" hasta ±70º.
     * Negativo = a favor del giro → órbita por el borde (flower pattern). 0 = recto al centro.
     */
    private void lanzarBey(Peonza b, int lado, double ang, double pot) {
        double d = p.estadio().radio() * Partida.DISTANCIA_SALIDA;
        double x = lado * d;
        double y = (p.rng().nextDouble() - 0.5) * 20;
        double theta = ang * Math.toRadians(70);
        double dirX = -lado * Math.cos(theta);
        double dirY = -lado * Math.sin(theta);
        double velocidad = 180 + pot * 240;
        double rpm = Partida.RPM_MIN + pot * (Partida.RPM_MAX - Partida.RPM_MIN);
        b.lanzar(x, y, dirX * velocidad, dirY * velocidad, rpm);
    }

    double potencia() { return potencia; }
    boolean potenciaFijada() { return fijada; }
    double angulo() { return angulo; }
}
