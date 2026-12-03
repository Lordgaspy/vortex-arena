package view.pantalla;

import game.Partida;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.geom.Line2D;
import java.awt.geom.Path2D;
import java.awt.geom.RoundRectangle2D;
import model.Peonza;
import view.Lienzo;
import view.Renderer;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Lanzamiento: cuenta atrás, barra de potencia y flecha de ángulo. */
public final class PantallaLanzamiento implements Renderer {
    private final Partida partida;

    public PantallaLanzamiento(Partida partida) {
        this.partida = partida;
    }

    @Override
    public void dibujar(Graphics2D g) {
        Peonza j = partida.jugador();
        double t = partida.tiempoFase();
        double restante = Math.max(0, Partida.DURACION_LANZAMIENTO - t);

        // Cuenta atrás
        int n = (int) Math.ceil(restante);
        double fr = restante - Math.floor(restante);
        Font fc = new Font(FUENTE, Font.BOLD, (int) (90 + 40 * fr));
        textoNeon(g, n > 0 ? String.valueOf(n) : "¡YA!", CX, CY + 30, fc, AMARILLO);
        texto(g, "PREPARA EL LANZAMIENTO", CX, CY - 70, F_NORMAL, TEXTO, 0);

        // Flecha de ángulo y peonzas: mismo espacio de coordenadas que la arena
        Graphics2D ga = (Graphics2D) g.create();
        Lienzo.transformarArena(ga);
        double ang = partida.anguloLanzamiento() * Math.toRadians(70);
        double px = CX + j.x(), py = CY + j.y();
        double len = 70 + partida.potencia() * 80;
        double ex = px + Math.cos(ang) * len, ey = py + Math.sin(ang) * len;
        ga.setColor(alfa(CIAN, 70));
        ga.setStroke(new BasicStroke(10, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
        ga.draw(new Line2D.Double(px, py, ex, ey));
        ga.setColor(CIAN);
        ga.setStroke(new BasicStroke(3, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
        ga.draw(new Line2D.Double(px, py, ex, ey));
        Path2D punta = new Path2D.Double();
        punta.moveTo(ex + Math.cos(ang) * 14, ey + Math.sin(ang) * 14);
        punta.lineTo(ex + Math.cos(ang + 2.4) * 12, ey + Math.sin(ang + 2.4) * 12);
        punta.lineTo(ex + Math.cos(ang - 2.4) * 12, ey + Math.sin(ang - 2.4) * 12);
        punta.closePath();
        ga.fill(punta);
        ga.dispose();

        // Barra de potencia vertical
        double bx = 120, by = 230, bw = 46, bh = 400;
        tarjeta(g, bx - 30, by - 60, bw + 60, bh + 130, CIAN, 0.5);
        texto(g, "POTENCIA", bx + bw / 2, by - 30, F_PEQ_B, TEXTO, 0);
        g.setPaint(new GradientPaint((float) bx, (float) (by + bh), VERDE, (float) bx, (float) by, ROJO));
        g.fill(new RoundRectangle2D.Double(bx, by, bw, bh, 12, 12));
        g.setColor(new Color(0, 0, 0, 120));
        double pot = partida.potencia();
        g.fill(new RoundRectangle2D.Double(bx, by, bw, bh * (1 - pot), 12, 12));
        double my = by + bh * (1 - pot);
        g.setColor(Color.WHITE);
        g.setStroke(new BasicStroke(3));
        g.draw(new Line2D.Double(bx - 10, my, bx + bw + 10, my));
        Color cRpm = partida.potenciaFijada() ? VERDE : TEXTO;
        texto(g, String.format("%,d", Math.round(partida.rpmLanzamientoActual())), bx + bw / 2, by + bh + 30, F_NORMAL, cRpm, 0);
        texto(g, partida.potenciaFijada() ? "FIJADO" : "rpm", bx + bw / 2, by + bh + 50, F_MINI, cRpm, 0);

        // Panel de ángulo / instrucciones
        double a = partida.anguloLanzamiento();
        String tipo = Math.abs(a) < 0.15 ? "Recto al centro"
                : a < 0 ? "Inclinado · a favor del giro (flower)" : "Inclinado · contra el giro";
        double ix = ANCHO - 370, iy = 560;
        tarjeta(g, ix, iy, 340, 150, AMARILLO, 0.45);
        texto(g, "LANZAMIENTO", ix + 20, iy + 30, F_PEQ_B, AMARILLO, -1);
        texto(g, "Ángulo: " + Math.round(a * 70) + "º", ix + 20, iy + 58, F_NORMAL, TEXTO, -1);
        texto(g, tipo, ix + 20, iy + 80, F_PEQ, TEXTO_SUAVE, -1);
        texto(g, "ESPACIO / clic  fijar potencia", ix + 20, iy + 110, F_PEQ_B, TEXTO, -1);
        texto(g, "← / →    ajustar ángulo", ix + 20, iy + 132, F_PEQ_B, TEXTO, -1);
    }
}
