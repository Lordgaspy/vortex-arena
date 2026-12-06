package view.render;

import game.Partida;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import model.Peonza;
import view.Renderer;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Marcador central y paneles de RPM / Integridad / Espíritu de cada peonza. */
public final class HudRenderer implements Renderer {
    private final Partida partida;

    public HudRenderer(Partida partida) {
        this.partida = partida;
    }

    @Override
    public void dibujar(Graphics2D g) {
        Peonza j = partida.jugador(), r = partida.rival();
        if (j == null || r == null) return;
        panelBey(g, j, 24, 18, "TÚ", CIAN, false);
        panelBey(g, r, ANCHO - 24 - 380, 18, partida.nombreRival(), MAGENTA, true);

        // Marcador central
        texto(g, "RONDA " + partida.ronda() + "  ·  a " + Partida.PUNTOS_VICTORIA + " pts", CX, 30, F_PEQ_B, TEXTO_SUAVE, 0);
        texto(g, partida.puntosJugador() + "  —  " + partida.puntosRival(), CX, 84, F_GRANDE, TEXTO, 0);
        for (int i = 0; i < Partida.PUNTOS_VICTORIA; i++) {
            pip(g, CX - 128 - i * 18, 64, i < partida.puntosJugador(), CIAN);
            pip(g, CX + 128 + i * 18, 64, i < partida.puntosRival(), MAGENTA);
        }
    }

    private void pip(Graphics2D g, double x, double y, boolean lleno, Color c) {
        if (lleno) {
            g.setColor(alfa(c, 60));
            g.fill(circulo(x, y, 10));
            g.setColor(c);
            g.fill(circulo(x, y, 6));
        } else {
            g.setColor(alfa(c, 90));
            g.setStroke(new BasicStroke(1.5f));
            g.draw(circulo(x, y, 6));
        }
    }

    private void panelBey(Graphics2D g, Peonza b, double x, double y, String titulo, Color acento, boolean derecha) {
        double w = 380, h = 122;
        tarjeta(g, x, y, w, h, acento, 0.55);
        texto(g, titulo, x + 16, y + 24, F_PEQ_B, acento, -1);
        texto(g, b.nombre(), x + w - 16, y + 24, F_PEQ_B, TEXTO, 1);

        double bx = x + 16, bw = w - 32;
        String estado = switch (b.estado()) {
            case GIRANDO -> b.rpm() <= 0 ? "EN POSICIÓN"
                    : b.tambaleando() ? "¡TAMBALEO!" : String.format("%,d rpm", Math.round(b.rpm()));
            case PARADA -> "PARADA";
            case FUERA -> "FUERA";
            case ESTALLADA -> "ESTALLADA";
        };
        Color cRpm = b.tambaleando() ? AMARILLO : CIAN;
        barra(g, bx, y + 38, bw, 14, b.ratioRpm(), cRpm, "RPM", estado);
        double integ = b.integridad() / 100.0;
        barra(g, bx, y + 66, bw, 14, integ, mezclar(ROJO, VERDE, integ), "INTEGRIDAD", Math.round(b.integridad()) + "%");
        Peonza.Habilidad hab = b.habilidad();
        boolean lleno = b.habilidadDisponible();
        double parpadeo = lleno ? 0.5 + 0.5 * Math.sin(partida.tiempoGlobal() * 10) : 0;
        String etiquetaEsp;
        double frac = b.spiritCharge() / 100;
        if (b.especialTimer() > 0) {
            etiquetaEsp = hab.nombre.toUpperCase() + " ACTIVO";
            frac = b.especialTimer() / hab.duracion;
        } else if (hab == Peonza.Habilidad.RENACER && b.renacerUsado()) {
            etiquetaEsp = "RENACER USADO";
            frac = 0;
        } else {
            etiquetaEsp = lleno ? (derecha ? "¡LISTO!" : "¡ESPACIO!") : Math.round(b.spiritCharge()) + "%";
        }
        Color cEsp = b.especialTimer() > 0 ? colorHabilidad(hab) : mezclar(VIOLETA, MAGENTA, parpadeo);
        barra(g, bx, y + 94, bw, 14, frac, cEsp, "ESPÍRITU · " + hab.nombre, etiquetaEsp);
    }
}
