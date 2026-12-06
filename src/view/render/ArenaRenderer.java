package view.render;

import game.Efectos;
import game.Partida;
import java.awt.BasicStroke;
import java.awt.Graphics2D;
import java.awt.geom.Arc2D;
import java.awt.geom.Line2D;
import java.awt.geom.Path2D;
import model.Peonza;
import view.Lienzo;
import view.Renderer;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** La arena completa: estadio, estelas, peonzas, indicador de control y partículas, con temblor de cámara. */
public final class ArenaRenderer implements Renderer {
    private final Partida partida;
    private final EstadioRenderer estadio;
    private final PeonzaRenderer beys;
    private final ParticulasRenderer particulas = new ParticulasRenderer();

    public ArenaRenderer(Partida partida, PeonzaRenderer beys) {
        this.partida = partida;
        this.estadio = new EstadioRenderer(partida);
        this.beys = beys;
    }

    @Override
    public void dibujar(Graphics2D g0) {
        Graphics2D g = (Graphics2D) g0.create();
        Efectos fx = partida.efectos();
        g.translate(fx.shakeX(), fx.shakeY());
        Lienzo.transformarArena(g);

        estadio.dibujar(g);

        Peonza j = partida.jugador(), r = partida.rival();
        if (j != null && r != null) {
            beys.estela(g, j);
            beys.estela(g, r);
            beyEnArena(g, r);
            beyEnArena(g, j);
            indicadorControl(g, j);
            marcadorJugador(g, j);
        }
        particulas.dibujar(g, fx);
        g.dispose();
    }

    /** Flecha de manejo sobre tu peonza + retícula del puntero. */
    private void indicadorControl(Graphics2D g0, Peonza j) {
        if (!j.enJuego()) return;
        Graphics2D g = (Graphics2D) g0.create();
        double[] obj = partida.objetivoPuntero();
        if (obj != null && partida.fase() == Partida.Fase.COMBATE) {
            double ox = CX + obj[0], oy = CY + obj[1];
            g.setColor(alfa(CIAN, 70));
            g.setStroke(new BasicStroke(1.2f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND, 1, new float[]{6, 6}, 0));
            g.draw(new Line2D.Double(CX + j.x(), CY + j.y(), ox, oy));
            g.setStroke(new BasicStroke(2));
            g.setColor(alfa(CIAN, 200));
            g.draw(circulo(ox, oy, 12));
            g.draw(new Line2D.Double(ox - 18, oy, ox - 7, oy));
            g.draw(new Line2D.Double(ox + 7, oy, ox + 18, oy));
            g.draw(new Line2D.Double(ox, oy - 18, ox, oy - 7));
            g.draw(new Line2D.Double(ox, oy + 7, ox, oy + 18));
        }
        double[] c = partida.controlJugador();
        double m = Math.hypot(c[0], c[1]);
        if (m > 0.05) {
            double a = Math.atan2(c[1], c[0]);
            double r0 = j.radio() + 8, r1 = r0 + 14 + 22 * m;
            double x = CX + j.x(), y = CY + j.y();
            g.setColor(alfa(CIAN, (int) (90 + 140 * m)));
            g.setStroke(new BasicStroke(3, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
            g.draw(new Arc2D.Double(x - r0, y - r0, r0 * 2, r0 * 2, -Math.toDegrees(a) - 35, 70, Arc2D.OPEN));
            Path2D flecha = new Path2D.Double();
            flecha.moveTo(x + Math.cos(a) * (r1 + 8), y + Math.sin(a) * (r1 + 8));
            flecha.lineTo(x + Math.cos(a + 0.22) * r1, y + Math.sin(a + 0.22) * r1);
            flecha.lineTo(x + Math.cos(a - 0.22) * r1, y + Math.sin(a - 0.22) * r1);
            flecha.closePath();
            g.fill(flecha);
        }
        g.dispose();
    }

    private void marcadorJugador(Graphics2D g, Peonza j) {
        if (j.estado() == Peonza.Estado.ESTALLADA) return;
        if (j.estado() == Peonza.Estado.FUERA && j.tiempoFuera() > 1) return;
        double x = CX + j.x(), y = CY + j.y() - j.radio() - 16;
        Path2D tri = new Path2D.Double();
        tri.moveTo(x - 7, y - 8);
        tri.lineTo(x + 7, y - 8);
        tri.lineTo(x, y);
        tri.closePath();
        g.setColor(CIAN);
        g.fill(tri);
        texto(g, "TÚ", x, y - 12, F_MINI, CIAN, 0);
    }

    private void beyEnArena(Graphics2D g, Peonza b) {
        switch (b.estado()) {
            case ESTALLADA -> { /* se dibujan sus fragmentos como partículas */ }
            case FUERA -> {
                double alpha = Math.max(0, 1 - b.tiempoFuera() / 1.1);
                if (alpha > 0) beys.dibujar(g, b, CX + b.x(), CY + b.y(), 1 + b.tiempoFuera() * 0.5, alpha, partida.tiempoGlobal());
            }
            default -> beys.dibujar(g, b, CX + b.x(), CY + b.y(), 1, 1, partida.tiempoGlobal());
        }
    }
}
