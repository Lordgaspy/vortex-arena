package view.pantalla;

import game.Partida;
import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import view.Renderer;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Banner del desenlace (desgaste / expulsión / estallido) con los puntos ganados. */
public final class PantallaFinRonda implements Renderer {
    private final Partida partida;

    public PantallaFinRonda(Partida partida) {
        this.partida = partida;
    }

    @Override
    public void dibujar(Graphics2D g) {
        Partida.Desenlace f = partida.ultimoDesenlace();
        if (f == null) return;
        double t = partida.tiempoFase();
        float alpha = (float) Math.min(1, t / 0.35);
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, alpha));
        g2.setPaint(new GradientPaint(0, (float) (CY - 110), new Color(0, 0, 0, 0), 0, (float) CY, new Color(5, 5, 15, 215), true));
        g2.fillRect(0, (int) (CY - 110), ANCHO, 220);

        Color c = switch (f) {
            case ESTALLIDO -> MAGENTA;
            case EXPULSION -> NARANJA;
            case DESGASTE -> CIAN;
            case EMPATE -> TEXTO_SUAVE;
        };
        double esc = 1 + Math.max(0, 0.3 - t) * 1.5;
        Graphics2D g3 = (Graphics2D) g2.create();
        g3.translate(CX, CY - 10);
        g3.scale(esc, esc);
        textoNeon(g3, f.titulo + "!", 0, 0, F_TITULO, c);
        g3.dispose();

        Boolean gano = partida.ganadorRondaJugador();
        String sub = gano == null ? "Ambas peonzas caen a la vez · sin puntos"
                : (gano ? "+" + f.puntos + (f.puntos == 1 ? " PUNTO PARA TI" : " PUNTOS PARA TI")
                : "+" + f.puntos + (f.puntos == 1 ? " PUNTO PARA LA IA" : " PUNTOS PARA LA IA"));
        texto(g2, sub, CX, CY + 42, F_MEDIA, gano == null ? TEXTO : (gano ? VERDE : ROJO), 0);
        if (t > 0.6) {
            String ayuda = partida.partidaTerminada() ? "R / ENTER: ver resultado" : "R / ENTER: siguiente ronda";
            texto(g2, ayuda, CX, CY + 80, F_PEQ_B, TEXTO_SUAVE, 0);
        }
        g2.dispose();
    }
}
