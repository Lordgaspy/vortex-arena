package view.render;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RadialGradientPaint;
import java.awt.geom.Point2D;
import view.Renderer;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Degradado de fondo y rejilla sutil. */
public final class FondoRenderer implements Renderer {

    @Override
    public void dibujar(Graphics2D g) {
        g.setPaint(new RadialGradientPaint(new Point2D.Double(CX, CY), 820,
                new float[]{0f, 1f}, new Color[]{new Color(0x12142a), FONDO}));
        g.fillRect(0, 0, ANCHO, ALTO);
        // Rejilla sutil
        g.setColor(new Color(255, 255, 255, 8));
        g.setStroke(new BasicStroke(1));
        for (int x = 0; x < ANCHO; x += 40) g.drawLine(x, 0, x, ALTO);
        for (int y = 0; y < ALTO; y += 40) g.drawLine(0, y, ANCHO, y);
    }
}
