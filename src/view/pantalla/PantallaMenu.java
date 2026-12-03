package view.pantalla;

import game.Partida;
import model.Estadio;
import view.Renderer;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RadialGradientPaint;
import java.awt.geom.Arc2D;
import java.awt.geom.Point2D;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Menú principal: combate rápido (con selector de estadio) o torneo, y récords. */
public final class PantallaMenu implements Renderer {

    private final Partida partida;

    public PantallaMenu(Partida partida) {
        this.partida = partida;
    }

    @Override
    public void dibujar(Graphics2D g) {
        textoNeon(g, "VORTEX ARENA", CX, 120, F_TITULO, CIAN);
        texto(g, "Elige cómo quieres jugar", CX, 156, F_NORMAL, TEXTO_SUAVE, 0);

        boolean rapido = partida.opcionMenu() == 0;
        double x = 290, w = 700;

        // --- Combate rápido ---
        double y1 = 200, h1 = 230;
        tarjeta(g, x, y1, w, h1, rapido ? CIAN : new Color(0x2a2f55), rapido ? 1 : 0.4);
        texto(g, "COMBATE RÁPIDO", x + 32, y1 + 46, F_MEDIA, rapido ? CIAN : TEXTO, -1);
        texto(g, "Una partida a 3 puntos contra una IA al azar", x + 32, y1 + 76, F_PEQ, TEXTO_SUAVE, -1);
        Estadio.Tipo tipo = partida.estadioMenu();
        Color ce = color(tipo.colorRgb);
        iconoEstadio(g, x + 100, y1 + 150, 52, ce);
        texto(g, (rapido ? "◀  " : "") + "Estadio " + tipo.nombre + (rapido ? "  ▶" : ""), x + 180, y1 + 146, F_MEDIA, TEXTO, -1);
        texto(g, tipo.descripcion, x + 180, y1 + 176, F_PEQ, ce, -1);

        // --- Torneo ---
        double y2 = 460, h2 = 190;
        tarjeta(g, x, y2, w, h2, !rapido ? AMARILLO : new Color(0x2a2f55), !rapido ? 1 : 0.4);
        texto(g, "TORNEO", x + 32, y2 + 46, F_MEDIA, !rapido ? AMARILLO : TEXTO, -1);
        texto(g, "4 rivales cada vez más duros, cada uno en su estadio. Tienes 3 vidas.", x + 32, y2 + 76, F_PEQ, TEXTO_SUAVE, -1);
        texto(g, "Antes de cada combate ves su peonza: elige tus piezas para contrarrestarla.", x + 32, y2 + 98, F_PEQ, TEXTO_SUAVE, -1);
        int mejor = partida.records().mejorTorneo();
        int titulos = partida.records().torneosGanados();
        String record = mejor == 0 && titulos == 0 ? "Aún no has jugado ningún torneo"
                : "Récord: " + mejor + " / 4 rivales   ·   Torneos ganados: " + titulos;
        texto(g, record, x + 32, y2 + 150, F_PEQ_B, titulos > 0 ? VERDE : TEXTO, -1);

        texto(g, "↑ ↓  Modo      ← →  Estadio      ENTER  Jugar", CX, ALTO - 40, F_NORMAL, TEXTO, 0);
    }

    /** Miniatura: cuenco con el color del estadio y sus 3 troneras. */
    private static void iconoEstadio(Graphics2D g0, double cx, double cy, double r, Color c) {
        Graphics2D g = (Graphics2D) g0.create();
        g.setPaint(new RadialGradientPaint(new Point2D.Double(cx, cy), (float) r,
                new float[]{0f, 1f}, new Color[]{new Color(0x232c5e), new Color(0x05060f)}));
        g.fill(circulo(cx, cy, r));
        g.setColor(alfa(c, 60));
        g.setStroke(new BasicStroke(8));
        g.draw(circulo(cx, cy, r + 3));
        g.setColor(c);
        g.setStroke(new BasicStroke(2));
        g.draw(circulo(cx, cy, r + 1));
        g.setColor(ROJO);
        g.setStroke(new BasicStroke(4, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
        for (int a : new int[]{90, 210, 330}) {
            g.draw(new Arc2D.Double(cx - r - 1, cy - r - 1, (r + 1) * 2, (r + 1) * 2, -a - 15, 30, Arc2D.OPEN));
        }
        g.dispose();
    }
}
