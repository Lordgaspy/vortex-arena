package view.render;

import java.awt.AlphaComposite;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Composite;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.RadialGradientPaint;
import java.awt.Shape;
import java.awt.geom.Ellipse2D;
import java.awt.geom.Line2D;
import java.awt.geom.Path2D;
import java.awt.geom.Point2D;
import model.Peonza;
import model.Pieza;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Peonza procedural: disco, cuchillas según el estilo del anillo, núcleo de la Núcleo, auras y estela. */
public final class PeonzaRenderer {

    public void dibujar(Graphics2D g0, Peonza b, double px, double py, double escala, double alpha, double t) {
        Graphics2D g = (Graphics2D) g0.create();
        if (alpha < 1) g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, (float) alpha));

        double r = b.radio() * escala;
        double ratio = b.ratioRpm();
        boolean caida = b.estado() == Peonza.Estado.PARADA;
        double amp = caida ? 1 : b.amplitudTambaleo();

        Color cAnillo = color(b.pieza(Pieza.Categoria.ANILLO).colorRgb());
        Color cNucleo = color(b.pieza(Pieza.Categoria.NUCLEO).colorRgb());
        Color cDisco = color(b.pieza(Pieza.Categoria.DISCO).colorRgb());

        g.translate(px, py);

        // Sombra
        g.setColor(new Color(0, 0, 0, 120));
        g.fill(new Ellipse2D.Double(-r + 5, -r + 9, r * 2, r * 2));

        // Precesión: desplazamiento circular + aplastamiento según la fase (peonza inclinada)
        if (amp > 0) {
            double fase = b.fasePrecesion();
            if (!caida) g.translate(Math.cos(fase) * amp * 7, Math.sin(fase) * amp * 7);
            g.rotate(fase);
            g.scale(1, 1 - (caida ? 0.38 : 0.2 * amp));
            g.rotate(-fase);
        }

        // Aura de la habilidad activa (cada Núcleo tiene la suya)
        if (b.especialTimer() > 0) auraHabilidad(g, b, r, t, cNucleo);

        // Disco de peso metálico
        g.setPaint(new RadialGradientPaint(new Point2D.Double(-r * 0.3, -r * 0.35), (float) (r * 1.0),
                new float[]{0f, 0.45f, 1f},
                new Color[]{new Color(0xf2f5ff), mezclar(cDisco, new Color(0x9aa3c0), 0.4), new Color(0x1d2133)}));
        g.fill(circulo(0, 0, r * 0.82));
        g.setColor(new Color(255, 255, 255, 60));
        g.setStroke(new BasicStroke(1.2f));
        g.draw(circulo(0, 0, r * 0.82));

        // Blur de giro (anillo translúcido) proporcional a las RPM
        if (ratio > 0.05) {
            g.setColor(alfa(cAnillo, (int) (110 * ratio)));
            g.setStroke(new BasicStroke((float) (r * 0.32)));
            g.draw(circulo(0, 0, r * 0.84));
        }

        // Anillo de ataque: cuchillas procedurales según su estilo
        Pieza.Estilo estiloAnillo = b.pieza(Pieza.Categoria.ANILLO).estilo();
        Shape cuchilla = formaCuchilla(estiloAnillo, r);
        int nCuchillas = switch (estiloAnillo) {
            case ATAQUE -> 3;
            case DEFENSA -> 6;
            case RESISTENCIA -> 4;
        };
        g.rotate(b.anguloRotacion());
        // Copias fantasma detrás (motion blur rotacional)
        Composite compBase = g.getComposite();
        for (int k = 2; k >= 1; k--) {
            float a = (float) (0.22 / k * ratio * alpha);
            if (a < 0.02) continue;
            g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, a));
            Graphics2D gk = (Graphics2D) g.create();
            gk.rotate(-0.16 * k * ratio);
            gk.setColor(cAnillo);
            for (int i = 0; i < nCuchillas; i++) {
                gk.fill(cuchilla);
                gk.rotate(Math.PI * 2 / nCuchillas);
            }
            gk.dispose();
        }
        g.setComposite(compBase);
        for (int i = 0; i < nCuchillas; i++) {
            g.setPaint(new GradientPaint(0, (float) -r, cAnillo.brighter(), 0, (float) r, oscurecer(cAnillo, 0.45)));
            g.fill(cuchilla);
            g.setColor(new Color(255, 255, 255, 140));
            g.setStroke(new BasicStroke(1.3f));
            g.draw(cuchilla);
            g.rotate(Math.PI * 2 / nCuchillas);
        }

        // Núcleo de la Núcleo con brillo pulsante
        double pulso = 0.85 + 0.15 * Math.sin(t * 6 + r);
        g.setPaint(new RadialGradientPaint(new Point2D.Double(0, 0), (float) (r * 0.75 * pulso),
                new float[]{0f, 1f}, new Color[]{alfa(cNucleo, 170), alfa(cNucleo, 0)}));
        g.fill(circulo(0, 0, r * 0.75 * pulso));
        g.setPaint(new RadialGradientPaint(new Point2D.Double(-r * 0.08, -r * 0.1), (float) (r * 0.4),
                new float[]{0f, 0.35f, 1f},
                new Color[]{Color.WHITE, cNucleo, oscurecer(cNucleo, 0.6)}));
        g.fill(circulo(0, 0, r * 0.36));
        g.setColor(new Color(255, 255, 255, 180));
        g.setStroke(new BasicStroke(1.4f));
        g.draw(circulo(0, 0, r * 0.36));
        g.setColor(new Color(10, 10, 25, 200));
        g.fill(emblema(b.pieza(Pieza.Categoria.NUCLEO).estilo(), r * 0.22));

        g.dispose();
    }

    public void estela(Graphics2D g0, Peonza b) {
        int n = b.estelaTam();
        if (n < 2 || b.estado() == Peonza.Estado.ESTALLADA) return;
        Graphics2D g = (Graphics2D) g0.create();
        Color c = color(b.pieza(Pieza.Categoria.ANILLO).colorRgb());
        double base = b.estado() == Peonza.Estado.FUERA ? Math.max(0, 1 - b.tiempoFuera()) : 1;
        for (int i = 1; i < n; i++) {
            double t = i / (double) n;
            float alpha = (float) (t * 0.32 * base);
            if (alpha <= 0.01) continue;
            g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, alpha));
            g.setColor(c);
            g.setStroke(new BasicStroke((float) (b.radio() * 1.7 * t), BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
            g.draw(new Line2D.Double(CX + b.estelaX(i - 1), CY + b.estelaY(i - 1), CX + b.estelaX(i), CY + b.estelaY(i)));
        }
        g.dispose();
    }

    private void auraHabilidad(Graphics2D g0, Peonza b, double r, double t, Color cNucleo) {
        Graphics2D g = (Graphics2D) g0.create();
        double resto = b.especialTimer() / b.habilidad().duracion; // 1 → recién activada, 0 → se acaba
        switch (b.habilidad()) {
            case EMBESTIDA -> {
                for (int i = 0; i < 3; i++) {
                    double rr = r * (1.35 + i * 0.22 + 0.12 * Math.sin(t * 30 + i));
                    g.setColor(alfa(cNucleo, 90 - i * 25));
                    g.setStroke(new BasicStroke(4 - i));
                    g.draw(circulo(0, 0, rr));
                }
                g.setPaint(new RadialGradientPaint(new Point2D.Double(0, 0), (float) (r * 1.6),
                        new float[]{0f, 1f}, new Color[]{alfa(cNucleo, 110), alfa(cNucleo, 0)}));
                g.fill(circulo(0, 0, r * 1.6));
            }
            case ESCUDO -> {
                // Hexágono de energía que gira despacio y parpadea al final
                double rr = r * 1.45;
                boolean visible = resto > 0.25 || Math.sin(t * 40) > 0;
                if (visible) {
                    Path2D hex = new Path2D.Double();
                    for (int i = 0; i < 6; i++) {
                        double a = t * 1.5 + i * Math.PI / 3;
                        if (i == 0) hex.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
                        else hex.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
                    }
                    hex.closePath();
                    Color c = new Color(0x2ee6a8);
                    g.setColor(alfa(c, 45));
                    g.fill(hex);
                    g.setColor(alfa(c, 60));
                    g.setStroke(new BasicStroke(8, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
                    g.draw(hex);
                    g.setColor(alfa(Color.WHITE, 220));
                    g.setStroke(new BasicStroke(2, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
                    g.draw(hex);
                }
            }
            case RENACER -> {
                // Rayos dorados girando + anillo que se expande
                Color oro = new Color(0xffb627);
                g.setPaint(new RadialGradientPaint(new Point2D.Double(0, 0), (float) (r * 2.2),
                        new float[]{0f, 1f}, new Color[]{alfa(oro, (int) (150 * resto)), alfa(oro, 0)}));
                g.fill(circulo(0, 0, r * 2.2));
                g.setColor(alfa(new Color(0xfff3b0), (int) (200 * resto)));
                g.setStroke(new BasicStroke(3, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
                for (int i = 0; i < 10; i++) {
                    double a = -t * 3 + i * Math.PI / 5;
                    double r0 = r * 1.1, r1 = r * (1.6 + 0.4 * Math.sin(t * 20 + i));
                    g.draw(new Line2D.Double(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1));
                }
                g.setColor(alfa(oro, (int) (230 * resto)));
                g.setStroke(new BasicStroke(2.5f));
                g.draw(circulo(0, 0, r * (1.2 + (1 - resto) * 1.6)));
            }
        }
        g.dispose();
    }

    /** Una cuchilla en coordenadas locales apuntando a +X. */
    private static Shape formaCuchilla(Pieza.Estilo estilo, double r) {
        Path2D p = new Path2D.Double();
        switch (estilo) {
            case ATAQUE -> { // garra en gancho, agresiva
                double ri = r * 0.48;
                p.moveTo(polarX(ri, -0.55), polarY(ri, -0.55));
                p.lineTo(polarX(r * 1.08, -0.18), polarY(r * 1.08, -0.18));
                p.quadTo(r * 1.18, r * 0.22, polarX(r * 0.86, 0.6), polarY(r * 0.86, 0.6));
                p.quadTo(ri * 1.15, ri * 0.75, polarX(ri, 0.75), polarY(ri, 0.75));
                p.closePath();
            }
            case DEFENSA -> { // bloque ancho, casi un muro continuo
                double ri = r * 0.5;
                p.moveTo(polarX(ri, -0.46), polarY(ri, -0.46));
                for (int i = 0; i <= 6; i++) {
                    double a = -0.44 + 0.88 * i / 6.0;
                    p.lineTo(polarX(r, a), polarY(r, a));
                }
                p.lineTo(polarX(ri, 0.46), polarY(ri, 0.46));
                p.closePath();
            }
            case RESISTENCIA -> { // lóbulo redondeado, aerodinámico
                p.append(new Ellipse2D.Double(r * 0.28, -r * 0.33, r * 0.72, r * 0.66), false);
            }
        }
        return p;
    }

    private static Shape emblema(Pieza.Estilo estilo, double s) {
        Path2D p = new Path2D.Double();
        int puntas = switch (estilo) {
            case ATAQUE -> 3;
            case DEFENSA -> 6;
            case RESISTENCIA -> 4;
        };
        double interior = estilo == Pieza.Estilo.DEFENSA ? 0.87 : 0.4;
        for (int i = 0; i < puntas * 2; i++) {
            double a = -Math.PI / 2 + i * Math.PI / puntas;
            double rr = i % 2 == 0 ? s : s * interior;
            if (i == 0) p.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
            else p.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        p.closePath();
        return p;
    }

    private static double polarX(double r, double a) { return Math.cos(a) * r; }
    private static double polarY(double r, double a) { return Math.sin(a) * r; }
}
