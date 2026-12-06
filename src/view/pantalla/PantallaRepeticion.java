package view.pantalla;

import game.Partida;
import view.Renderer;

import java.awt.Color;
import java.awt.Graphics2D;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Capa de la repetición: bandas de cine, indicador REC y barra de progreso. */
public final class PantallaRepeticion implements Renderer {

    private final Partida partida;

    public PantallaRepeticion(Partida partida) {
        this.partida = partida;
    }

    @Override
    public void dibujar(Graphics2D g) {
        g.setColor(new Color(0, 0, 0, 170));
        g.fillRect(0, 0, ANCHO, 54);
        g.fillRect(0, ALTO - 54, ANCHO, 54);
        boolean parpadeo = Math.sin(partida.tiempoGlobal() * 6) > 0;
        if (parpadeo) {
            g.setColor(ROJO);
            g.fill(circulo(44, 28, 8));
        }
        texto(g, "REPETICIÓN  ·  " + partida.ultimoDesenlace().titulo, 62, 35, F_NORMAL, TEXTO, -1);
        texto(g, "x0,35", ANCHO - 30, 35, F_PEQ_B, TEXTO_SUAVE, 1);
        double prog = partida.progresoRepeticion();
        g.setColor(alfa(TEXTO, 40));
        g.fillRect(60, ALTO - 30, ANCHO - 120, 4);
        g.setColor(ROJO);
        g.fillRect(60, ALTO - 30, (int) ((ANCHO - 120) * prog), 4);
        texto(g, "ENTER: saltar", CX, ALTO - 38, F_PEQ_B, TEXTO_SUAVE, 0);
    }
}
