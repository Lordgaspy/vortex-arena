package view;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.Shape;
import java.awt.font.GlyphVector;
import java.awt.geom.Ellipse2D;
import java.awt.geom.RoundRectangle2D;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Utilidades de dibujo sin estado (texto neón, tarjetas, barras, colores). */
public final class Dibujo {

    private Dibujo() { }

    public static void tarjeta(Graphics2D g, double x, double y, double w, double h, Color borde, double intensidad) {
        RoundRectangle2D rr = new RoundRectangle2D.Double(x, y, w, h, 18, 18);
        g.setColor(PANEL);
        g.fill(rr);
        if (intensidad > 0.6) {
            g.setColor(alfa(borde, 50));
            g.setStroke(new BasicStroke(7));
            g.draw(rr);
        }
        g.setColor(alfa(borde, (int) (255 * Math.min(1, intensidad))));
        g.setStroke(new BasicStroke(1.6f));
        g.draw(rr);
    }

    public static void texto(Graphics2D g, String s, double x, double y, Font f, Color c, int alineacion) {
        g.setFont(f);
        FontMetrics fm = g.getFontMetrics();
        double w = fm.stringWidth(s);
        double tx = alineacion == 0 ? x - w / 2 : (alineacion > 0 ? x - w : x);
        g.setColor(c);
        g.drawString(s, (float) tx, (float) y);
    }

    /** Texto con halo neón usando el contorno de los glifos. */
    public static void textoNeon(Graphics2D g0, String s, double x, double y, Font f, Color c) {
        Graphics2D g = (Graphics2D) g0.create();
        GlyphVector gv = f.createGlyphVector(g.getFontRenderContext(), s);
        double w = gv.getVisualBounds().getWidth();
        Shape forma = gv.getOutline((float) (x - w / 2), (float) y);
        float[] anchos = {14, 8, 4};
        int[] alfas = {30, 55, 110};
        for (int i = 0; i < anchos.length; i++) {
            g.setColor(alfa(c, alfas[i]));
            g.setStroke(new BasicStroke(anchos[i], BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
            g.draw(forma);
        }
        g.setColor(mezclar(c, Color.WHITE, 0.55));
        g.fill(forma);
        g.dispose();
    }

    public static Ellipse2D circulo(double cx, double cy, double r) {
        return new Ellipse2D.Double(cx - r, cy - r, r * 2, r * 2);
    }

    private static double polarX(double r, double a) { return Math.cos(a) * r; }
    private static double polarY(double r, double a) { return Math.sin(a) * r; }

    public static Color color(int rgb) {
        return new Color(rgb);
    }

    public static Color alfa(Color c, int a) {
        return new Color(c.getRed(), c.getGreen(), c.getBlue(), Math.max(0, Math.min(255, a)));
    }

    public static Color mezclar(Color a, Color b, double t) {
        t = Math.max(0, Math.min(1, t));
        return new Color(
                (int) (a.getRed() + (b.getRed() - a.getRed()) * t),
                (int) (a.getGreen() + (b.getGreen() - a.getGreen()) * t),
                (int) (a.getBlue() + (b.getBlue() - a.getBlue()) * t),
                (int) (a.getAlpha() + (b.getAlpha() - a.getAlpha()) * t));
    }

    public static Color oscurecer(Color c, double f) {
        return new Color((int) (c.getRed() * f), (int) (c.getGreen() * f), (int) (c.getBlue() * f), c.getAlpha());
    }

    public static void barra(Graphics2D g, double x, double y, double w, double h, double frac, Color c, String etiqueta, String valor) {
        frac = Math.max(0, Math.min(1, frac));
        texto(g, etiqueta, x, y - 3, F_MINI, TEXTO_SUAVE, -1);
        texto(g, valor, x + w, y - 3, F_MINI, TEXTO, 1);
        RoundRectangle2D fondo = new RoundRectangle2D.Double(x, y + 1, w, h - 4, h - 4, h - 4);
        g.setColor(new Color(255, 255, 255, 18));
        g.fill(fondo);
        if (frac > 0) {
            RoundRectangle2D lleno = new RoundRectangle2D.Double(x, y + 1, w * frac, h - 4, h - 4, h - 4);
            g.setColor(alfa(c, 60));
            g.setStroke(new BasicStroke(5));
            g.draw(lleno);
            g.setPaint(new GradientPaint((float) x, 0, oscurecer(c, 0.7), (float) (x + w), 0, c));
            g.fill(lleno);
        }
    }
}
