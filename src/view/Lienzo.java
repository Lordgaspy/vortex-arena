package view;

import java.awt.Graphics2D;

/**
 * Sistema de coordenadas: el juego se dibuja en un lienzo lógico de 1280x800 que se escala a la
 * ventana, y la arena se dibuja ligeramente reducida respecto a la física.
 */
public final class Lienzo {

    private Lienzo() { }

    public static final int ANCHO = 1280, ALTO = 800;
    /** Centro del estadio en el lienzo. */
    public static final double CX = 640, CY = 448;
    /** Escala visual de la arena (la física trabaja en px lógicos; aquí solo encajamos en pantalla). */
    public static final double ESCALA_ARENA = 0.92;

    /** Escala para encajar el lienzo en una ventana (letterbox). */
    public static double escala(int anchoVentana, int altoVentana) {
        return Math.min(anchoVentana / (double) ANCHO, altoVentana / (double) ALTO);
    }

    /**
     * Convierte un punto de la ventana a coordenadas de la arena (relativas al centro del estadio),
     * deshaciendo letterbox, escala de ventana y escala visual de la arena.
     */
    public static double[] ventanaAArena(int px, int py, int anchoVentana, int altoVentana) {
        double s = escala(anchoVentana, altoVentana);
        double lx = (px - (anchoVentana - ANCHO * s) / 2) / s;
        double ly = (py - (altoVentana - ALTO * s) / 2) / s;
        return new double[]{(lx - CX) / ESCALA_ARENA, (ly - CY) / ESCALA_ARENA};
    }

    public static void transformarArena(Graphics2D g) {
        g.translate(CX, CY);
        g.scale(ESCALA_ARENA, ESCALA_ARENA);
        g.translate(-CX, -CY);
    }
}
