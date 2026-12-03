package view.render;

import game.Partida;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RadialGradientPaint;
import java.awt.RenderingHints;
import java.awt.geom.Arc2D;
import java.awt.geom.Ellipse2D;
import java.awt.geom.Line2D;
import java.awt.geom.Path2D;
import java.awt.geom.Point2D;
import java.awt.image.BufferedImage;
import model.Estadio;
import view.Renderer;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Cuenco con relieve, borde neón y troneras. Se dibuja una vez en una imagen y se reutiliza (caché). */
public final class EstadioRenderer implements Renderer {
    private final Partida partida;
    private BufferedImage cacheEstadio;
    /** Estadio para el que se generó la caché: si la partida cambia de estadio, se regenera. */
    private Estadio estadioCacheado;

    public EstadioRenderer(Partida partida) {
        this.partida = partida;
    }

    @Override
    public void dibujar(Graphics2D g) {
        BufferedImage est = estadio();
        g.drawImage(est, (int) (CX - est.getWidth() / 2.0), (int) (CY - est.getHeight() / 2.0), null);
    }

    private BufferedImage estadio() {
        if (cacheEstadio != null && estadioCacheado == partida.estadio()) return cacheEstadio;
        estadioCacheado = partida.estadio();
        Color neon = new Color(estadioCacheado.tipo().colorRgb);
        Estadio e = partida.estadio();
        double R = e.radio();
        int pad = 60;
        int tam = (int) (R * 2 + pad * 2);
        BufferedImage img = new BufferedImage(tam, tam, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = img.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
        double c = tam / 2.0;

        // Halo exterior
        g.setPaint(new RadialGradientPaint(new Point2D.Double(c, c), (float) (R + pad),
                new float[]{0.80f, 0.9f, 1f},
                new Color[]{alfa(neon, 40), alfa(neon, 12), new Color(0, 0, 0, 0)}));
        g.fill(new Ellipse2D.Double(c - R - pad, c - R - pad, (R + pad) * 2, (R + pad) * 2));

        // Cuenco con relieve radial
        g.setPaint(new RadialGradientPaint(new Point2D.Double(c, c), (float) R,
                new float[]{0f, 0.35f, 0.75f, 1f},
                new Color[]{new Color(0x232c5e), new Color(0x171d42), new Color(0x0d1029), new Color(0x05060f)}));
        g.fill(circulo(c, c, R));

        // Brillo especular (luz cenital desde arriba-izquierda)
        g.setPaint(new RadialGradientPaint(new Point2D.Double(c - R * 0.35, c - R * 0.4), (float) (R * 0.9),
                new float[]{0f, 1f}, new Color[]{new Color(120, 160, 255, 34), new Color(0, 0, 0, 0)}));
        g.fill(circulo(c, c, R));

        // Anillos de nivel (curvas de relieve)
        for (int i = 1; i <= 7; i++) {
            double r = R * i / 8.0;
            g.setColor(alfa(neon, 10 + i * 4));
            g.setStroke(new BasicStroke(i == 7 ? 1.6f : 1f));
            g.draw(circulo(c, c, r));
        }
        // Radios
        g.setStroke(new BasicStroke(1f));
        for (int i = 0; i < 24; i++) {
            double a = i * Math.PI * 2 / 24;
            g.setColor(new Color(138, 92, 255, i % 2 == 0 ? 22 : 10));
            g.draw(new Line2D.Double(c + Math.cos(a) * R * 0.16, c + Math.sin(a) * R * 0.16,
                    c + Math.cos(a) * R, c + Math.sin(a) * R));
        }
        // Centro
        g.setColor(alfa(neon, 70));
        g.setStroke(new BasicStroke(2f));
        g.draw(circulo(c, c, 18));
        g.setColor(alfa(neon, 30));
        g.fill(circulo(c, c, 6));

        // Borde con glow neón
        double rb = R + 7;
        int[] anchos = {26, 16, 9};
        int[] alfas = {14, 30, 60};
        for (int i = 0; i < anchos.length; i++) {
            g.setColor(alfa(neon, alfas[i]));
            g.setStroke(new BasicStroke(anchos[i]));
            g.draw(circulo(c, c, rb));
        }
        g.setColor(new Color(0x0d1230));
        g.setStroke(new BasicStroke(10));
        g.draw(circulo(c, c, rb));
        g.setColor(neon);
        g.setStroke(new BasicStroke(2.2f));
        g.draw(circulo(c, c, R + 2));
        g.setColor(alfa(neon, 120));
        g.setStroke(new BasicStroke(1.2f));
        g.draw(circulo(c, c, R + 12));

        // Troneras: cortamos el borde y las marcamos en rojo
        double semi = Math.toDegrees(e.semiAnchoSalida());
        for (double a : e.angulosSalida()) {
            double deg = Math.toDegrees(a);
            Arc2D corte = new Arc2D.Double(c - rb, c - rb, rb * 2, rb * 2, -(deg + semi), semi * 2, Arc2D.OPEN);
            g.setColor(FONDO);
            g.setStroke(new BasicStroke(34, BasicStroke.CAP_BUTT, BasicStroke.JOIN_MITER));
            g.draw(corte);
            for (int k = 0; k < 3; k++) {
                g.setColor(new Color(255, 59, 92, 40 + k * 60));
                g.setStroke(new BasicStroke(10 - k * 3.5f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
                g.draw(new Arc2D.Double(c - R + 3, c - R + 3, (R - 3) * 2, (R - 3) * 2,
                        -(deg + semi), semi * 2, Arc2D.OPEN));
            }
            // Flechas de peligro hacia fuera
            g.setColor(new Color(255, 59, 92, 170));
            for (int k = 0; k < 2; k++) {
                double r0 = R + 18 + k * 14;
                Path2D flecha = new Path2D.Double();
                double ux = Math.cos(a), uy = Math.sin(a), tx = -uy, ty = ux;
                flecha.moveTo(c + ux * (r0 + 9), c + uy * (r0 + 9));
                flecha.lineTo(c + ux * r0 + tx * 8, c + uy * r0 + ty * 8);
                flecha.lineTo(c + ux * r0 - tx * 8, c + uy * r0 - ty * 8);
                flecha.closePath();
                g.fill(flecha);
            }
        }
        g.dispose();
        cacheEstadio = img;
        return img;
    }
}
