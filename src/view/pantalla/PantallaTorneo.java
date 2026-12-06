package view.pantalla;

import ai.Rival;
import game.Partida;
import game.Torneo;
import model.Peonza;
import model.Estadio;
import model.Pieza;
import view.Renderer;
import view.render.PeonzaRenderer;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RadialGradientPaint;
import java.awt.geom.Path2D;
import java.awt.geom.Point2D;
import java.util.List;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Escalera del torneo: rivales, vidas y ficha del próximo rival con su peonza girando. */
public final class PantallaTorneo implements Renderer {

    private final Partida partida;
    private final PeonzaRenderer beys;

    public PantallaTorneo(Partida partida, PeonzaRenderer beys) {
        this.partida = partida;
        this.beys = beys;
    }

    @Override
    public void dibujar(Graphics2D g) {
        Torneo t = partida.torneo();
        textoNeon(g, "TORNEO", CX, 84, F_TITULO, AMARILLO);
        vidas(g, t.vidas());

        // --- Escalera (izquierda) ---
        List<Rival> rivales = t.rivales();
        double x = 60, w = 520, h = 104, gap = 16;
        for (int i = 0; i < rivales.size(); i++) {
            Rival r = rivales.get(i);
            double y = 140 + i * (h + gap);
            boolean vencido = i < t.indiceActual();
            boolean actual = i == t.indiceActual() && !t.terminado();
            Color borde = actual ? AMARILLO : vencido ? VERDE : new Color(0x2a2f55);
            tarjeta(g, x, y, w, h, borde, actual ? 1 : 0.45);
            texto(g, (i + 1) + "", x + 30, y + 62, F_GRANDE, alfa(borde, 200), 0);
            Color cn = vencido || actual ? TEXTO : TEXTO_SUAVE;
            texto(g, r.nombre(), x + 70, y + 42, F_MEDIA, cn, -1);
            texto(g, r.titulo() + "  ·  " + r.estrategia().etiqueta, x + 70, y + 68, F_PEQ, TEXTO_SUAVE, -1);
            texto(g, "Estadio " + r.estadio().nombre, x + 70, y + 90, F_PEQ_B, color(r.estadio().colorRgb), -1);
            barra(g, x + w - 170, y + 40, 140, 14, r.dificultad(), mezclar(VERDE, ROJO, r.dificultad()), "DIFICULTAD", "");
            if (vencido) texto(g, "VENCIDO", x + w - 30, y + 88, F_MINI, VERDE, 1);
        }

        // --- Ficha del rival (derecha) o resultado final ---
        double fx = 620, fy = 140, fw = 600, fh = 464;
        if (t.terminado()) {
            boolean campeon = t.estado() == Torneo.Estado.CAMPEON;
            tarjeta(g, fx, fy, fw, fh, campeon ? VERDE : ROJO, 1);
            textoNeon(g, campeon ? "¡CAMPEÓN!" : "ELIMINADO", fx + fw / 2, fy + 190, F_GRANDE, campeon ? VERDE : ROJO);
            texto(g, "Rivales vencidos: " + t.rivalesVencidos() + " / " + rivales.size(), fx + fw / 2, fy + 250, F_MEDIA, TEXTO, 0);
            texto(g, "Récord: " + partida.records().mejorTorneo() + "   ·   Torneos ganados: " + partida.records().torneosGanados(),
                    fx + fw / 2, fy + 290, F_NORMAL, TEXTO_SUAVE, 0);
            texto(g, "ENTER: volver al menú", CX, ALTO - 40, F_NORMAL, TEXTO, 0);
            return;
        }
        Rival r = t.rivalActual();
        tarjeta(g, fx, fy, fw, fh, AMARILLO, 0.6);
        texto(g, "PRÓXIMO RIVAL", fx + 28, fy + 38, F_PEQ_B, AMARILLO, -1);
        texto(g, r.nombre() + "  ·  " + r.titulo(), fx + 28, fy + 74, F_MEDIA, TEXTO, -1);

        Peonza pv = partida.previewRival();
        double px = fx + 160, py = fy + 230;
        Estadio.Tipo est = r.estadio();
        g.setPaint(new RadialGradientPaint(new Point2D.Double(px, py), 130,
                new float[]{0f, 1f}, new Color[]{alfa(color(est.colorRgb), 50), new Color(0, 0, 0, 0)}));
        g.fill(circulo(px, py, 130));
        beys.dibujar(g, pv, px, py, 2.6, 1, partida.tiempoGlobal());

        double lx = fx + 320, ly = fy + 130;
        for (Pieza.Categoria c : Pieza.Categoria.values()) {
            Pieza p = r.pieza(c);
            texto(g, c.etiqueta.toUpperCase(), lx, ly, F_MINI, TEXTO_SUAVE, -1);
            g.setColor(color(p.colorRgb()));
            g.fill(circulo(lx + 7, ly + 17, 6));
            texto(g, p.nombre(), lx + 20, ly + 23, F_NORMAL, TEXTO, -1);
            ly += 52;
        }
        texto(g, "Habilidad: " + pv.habilidad().nombre, lx, ly + 6, F_PEQ_B, colorHabilidad(pv.habilidad()), -1);
        texto(g, "Estadio " + est.nombre + ": " + est.descripcion, fx + 28, fy + fh - 52, F_PEQ, color(est.colorRgb), -1);
        texto(g, consejo(r), fx + 28, fy + fh - 26, F_PEQ_B, TEXTO, -1);

        texto(g, "ENTER  Preparar tu peonza      ESC  Abandonar torneo", CX, ALTO - 40, F_NORMAL, TEXTO, 0);
    }

    /** Pista de contraataque: es la decisión interesante del torneo. */
    private static String consejo(Rival r) {
        return switch (r.estrategia()) {
            case ATAQUE -> "Consejo: aguanta en el centro con resistencia y deja que gaste sus RPM.";
            case DEFENSA -> "Consejo: una defensa no sale fácil; gánale por resistencia o búscale el estallido.";
            case RESISTENCIA -> "Consejo: el ataque rompe a la resistencia; no le dejes girar tranquilo.";
            case EQUILIBRADA -> "Consejo: rival flexible; cualquier combo sólido sirve.";
        };
    }

    private static void vidas(Graphics2D g0, int vidas) {
        Graphics2D g = (Graphics2D) g0.create();
        double x0 = CX - (Torneo.VIDAS * 34) / 2.0 + 17;
        for (int i = 0; i < Torneo.VIDAS; i++) {
            Path2D c = corazon(x0 + i * 34, 112, 11);
            if (i < vidas) {
                g.setColor(ROJO);
                g.fill(c);
            } else {
                g.setColor(alfa(ROJO, 90));
                g.setStroke(new BasicStroke(1.5f));
                g.draw(c);
            }
        }
        g.dispose();
    }

    private static Path2D corazon(double cx, double cy, double s) {
        Path2D p = new Path2D.Double();
        p.moveTo(cx, cy + s);
        p.curveTo(cx - s * 1.6, cy - s * 0.1, cx - s * 0.7, cy - s * 1.3, cx, cy - s * 0.45);
        p.curveTo(cx + s * 0.7, cy - s * 1.3, cx + s * 1.6, cy - s * 0.1, cx, cy + s);
        p.closePath();
        return p;
    }
}
