package view.pantalla;

import view.render.PeonzaRenderer;

import game.Partida;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RadialGradientPaint;
import java.awt.geom.Point2D;
import java.awt.geom.RoundRectangle2D;
import model.Peonza;
import model.Pieza;
import view.Renderer;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Garaje: selección de piezas, vista previa girando y stats animadas. */
public final class PantallaGaraje implements Renderer {
    private final Partida partida;
    private final PeonzaRenderer beys;
    private final double[] barrasGaraje = new double[5];

    public PantallaGaraje(Partida partida, PeonzaRenderer beys) {
        this.partida = partida;
        this.beys = beys;
    }

    @Override
    public void dibujar(Graphics2D g) {
        textoNeon(g, "VORTEX ARENA", CX, 88, F_TITULO, CIAN);
        String sub;
        Color cSub = TEXTO_SUAVE;
        if (partida.torneo() != null) {
            ai.Rival r = partida.torneo().rivalActual();
            sub = "GARAJE  ·  Contra " + r.nombre() + " (" + r.estrategia().etiqueta + ")  ·  Estadio " + r.estadio().nombre;
            cSub = AMARILLO;
        } else {
            sub = "GARAJE  ·  Combate rápido  ·  Estadio " + partida.estadio().tipo().nombre;
        }
        texto(g, sub, CX, 122, F_NORMAL, cSub, 0);

        Pieza.Categoria[] cats = Pieza.Categoria.values();
        double x = 60, y0 = 160, w = 600, h = 118, gap = 22;
        for (int i = 0; i < cats.length; i++) {
            Pieza.Categoria c = cats[i];
            boolean sel = partida.categoriaSeleccionada() == i;
            double y = y0 + i * (h + gap);
            Pieza p = Pieza.catalogo(c).get(partida.seleccion(c));
            Color cp = color(p.colorRgb());
            tarjeta(g, x, y, w, h, sel ? CIAN : new Color(0x2a2f55), sel ? 1 : 0.35);

            texto(g, c.etiqueta.toUpperCase(), x + 22, y + 28, F_PEQ_B, sel ? CIAN : TEXTO_SUAVE, -1);
            int total = Pieza.catalogo(c).size();
            texto(g, (partida.seleccion(c) + 1) + " / " + total, x + w - 22, y + 28, F_MINI, TEXTO_SUAVE, 1);

            // Muestra de color + nombre con flechas
            g.setColor(cp);
            g.fill(circulo(x + 34, y + 62, 10));
            g.setColor(alfa(cp, 70));
            g.setStroke(new BasicStroke(6));
            g.draw(circulo(x + 34, y + 62, 12));
            String nombre = (sel ? "◀  " : "") + p.nombre() + (sel ? "  ▶" : "");
            texto(g, nombre, x + 58, y + 71, F_MEDIA, TEXTO, -1);

            // Chip de estilo
            Color ce = colorEstilo(p.estilo());
            double chipW = 110;
            g.setColor(alfa(ce, 40));
            g.fill(new RoundRectangle2D.Double(x + w - 22 - chipW, y + 52, chipW, 24, 24, 24));
            g.setColor(ce);
            g.setStroke(new BasicStroke(1.2f));
            g.draw(new RoundRectangle2D.Double(x + w - 22 - chipW, y + 52, chipW, 24, 24, 24));
            texto(g, p.estilo().etiqueta.toUpperCase(), x + w - 22 - chipW / 2, y + 69, F_MINI, ce, 0);

            String stats = String.format("Peso %.1f g   ·   Fricción %.2f   ·   Agresividad %.2f   ·   Impacto %.2f",
                    p.pesoGramos(), p.friccionPunta(), p.agresividad(), p.impacto());
            texto(g, stats, x + 22, y + 101, F_PEQ, TEXTO_SUAVE, -1);
        }

        // Vista previa
        Peonza pv = partida.preview();
        double px = 960, py = 310;
        g.setPaint(new RadialGradientPaint(new Point2D.Double(px, py), 190,
                new float[]{0f, 1f}, new Color[]{new Color(0, 240, 255, 40), new Color(0, 0, 0, 0)}));
        g.fill(circulo(px, py, 190));
        g.setColor(new Color(0, 240, 255, 60));
        g.setStroke(new BasicStroke(1.5f));
        g.draw(circulo(px, py, 150));
        beys.dibujar(g, pv, px, py, 3.8, 1, partida.tiempoGlobal());
        texto(g, pv.nombre().toUpperCase(), px, 494, F_MEDIA, TEXTO, 0);
        Peonza.Habilidad hab = pv.habilidad();
        texto(g, "Habilidad: " + hab.nombre + "  ·  " + hab.descripcion, px, 522, F_PEQ_B, colorHabilidad(hab), 0);

        // Barras de stats animadas (interpolación suave hacia el objetivo)
        double[] objetivo = {pv.statAtaque(), pv.statDefensa(), pv.statResistencia(), pv.statAgilidad(),
                Math.min(1, (pv.masaTotal() - 45) / 30)};
        String[] nombres = {"ATAQUE", "DEFENSA", "RESISTENCIA", "AGILIDAD", "PESO"};
        Color[] colores = {ROJO, VERDE, AMARILLO, CIAN, VIOLETA};
        double sx = 740, sy = 556, sw = 440;
        for (int i = 0; i < nombres.length; i++) {
            barrasGaraje[i] += (objetivo[i] - barrasGaraje[i]) * 0.18;
            String valor = i == 4 ? String.format("%.1f g", pv.masaTotal()) : String.valueOf(Math.round(barrasGaraje[i] * 100));
            barra(g, sx, sy + i * 36, sw, 16, barrasGaraje[i], colores[i], nombres[i], valor);
        }

        texto(g, "↑ ↓  Categoría     ← →  Pieza     ENTER  ¡Al combate!     ESC  Volver", CX, ALTO - 34, F_NORMAL, TEXTO, 0);
        texto(g, "Plana = órbita agresiva y gasta RPM  ·  Aguja = centro y aguanta  ·  Bola = equilibrio", CX, ALTO - 12, F_PEQ, TEXTO_SUAVE, 0);
    }
}
