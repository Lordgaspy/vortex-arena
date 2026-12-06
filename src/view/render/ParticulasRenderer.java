package view.render;

import game.Efectos;
import java.awt.AlphaComposite;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RadialGradientPaint;
import java.awt.geom.Line2D;
import java.awt.geom.Path2D;
import java.awt.geom.Point2D;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Chispas, destellos, fragmentos de estallido y ondas expansivas. */
public final class ParticulasRenderer {

    public void dibujar(Graphics2D g0, Efectos fx) {
        Graphics2D g = (Graphics2D) g0.create();
        for (Efectos.Onda o : fx.ondas()) {
            double t = 1 - o.vida / o.vidaMax;
            double rr = o.radioMax * (0.2 + 0.8 * Math.sqrt(t));
            g.setColor(alfa(color(o.rgb), (int) (220 * (1 - t))));
            g.setStroke(new BasicStroke((float) (6 * (1 - t) + 1)));
            g.draw(circulo(CX + o.x, CY + o.y, rr));
        }
        for (Efectos.Particula p : fx.particulas()) {
            double vida = p.vida / p.vidaMax;
            Color c = color(p.rgb);
            double x = CX + p.x, y = CY + p.y;
            switch (p.tipo) {
                case CHISPA -> {
                    double lx = x - p.vx * 0.03, ly = y - p.vy * 0.03;
                    g.setColor(alfa(c, (int) (70 * vida)));
                    g.setStroke(new BasicStroke((float) (p.tam * 2.6), BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
                    g.draw(new Line2D.Double(lx, ly, x, y));
                    g.setColor(alfa(c, (int) (255 * vida)));
                    g.setStroke(new BasicStroke((float) p.tam, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
                    g.draw(new Line2D.Double(lx, ly, x, y));
                }
                case BRILLO -> {
                    double rr = p.tam * (1.6 - vida);
                    g.setPaint(new RadialGradientPaint(new Point2D.Double(x, y), (float) Math.max(1, rr),
                            new float[]{0f, 1f}, new Color[]{alfa(Color.WHITE, (int) (230 * vida)), alfa(Color.WHITE, 0)}));
                    g.fill(circulo(x, y, rr));
                }
                case FRAGMENTO -> {
                    Graphics2D gf = (Graphics2D) g.create();
                    gf.translate(x, y);
                    gf.rotate(p.ang);
                    Path2D tri = new Path2D.Double();
                    tri.moveTo(-p.tam, -p.tam * 0.5);
                    tri.lineTo(p.tam, -p.tam * 0.2);
                    tri.lineTo(-p.tam * 0.3, p.tam * 0.7);
                    tri.closePath();
                    gf.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, (float) Math.min(1, vida * 1.5)));
                    gf.setColor(c);
                    gf.fill(tri);
                    gf.setColor(Color.WHITE);
                    gf.setStroke(new BasicStroke(1));
                    gf.draw(tri);
                    gf.dispose();
                }
            }
        }
        g.dispose();
    }
}
