package view.pantalla;

import game.Partida;
import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.Graphics2D;
import view.Renderer;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Capa del combate: ayuda de controles y banner de inicio. */
public final class PantallaCombate implements Renderer {
    private final Partida partida;

    public PantallaCombate(Partida partida) {
        this.partida = partida;
    }

    @Override
    public void dibujar(Graphics2D g) {
        ayudaCombate(g);
        if (partida.banner() > 0) bannerLetItRip(g);
    }

    private void ayudaCombate(Graphics2D g) {
        String[] lineas = {"WASD / Flechas   mover tu peonza", "Ratón: mantén y arrastra para guiarla",
                "ESPACIO   habilidad (espíritu 100%)", partida.modo() == Partida.Modo.TORNEO ? "R  reiniciar   ESC  rendirse   M  sonido"
                        : "R  reiniciar   ESC  garaje   M  sonido"};
        double x = 24, y = ALTO - 24 - 116;
        tarjeta(g, x, y, 290, 116, new Color(0x2a2f55), 0.6);
        for (int i = 0; i < lineas.length; i++) texto(g, lineas[i], x + 16, y + 26 + i * 24, F_PEQ, TEXTO_SUAVE, -1);
    }

    private void bannerLetItRip(Graphics2D g) {
        double b = partida.banner();
        double t = 1.3 - b;
        float alpha = (float) Math.min(1, b / 0.4);
        double esc = 1 + Math.max(0, 0.25 - t) * 2;
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, alpha));
        g2.translate(CX, CY);
        g2.scale(esc, esc);
        textoNeon(g2, "¡A GIRAR!", 0, 20, F_TITULO, MAGENTA);
        g2.dispose();
    }
}
