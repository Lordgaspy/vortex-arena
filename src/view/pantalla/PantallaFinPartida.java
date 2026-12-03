package view.pantalla;

import game.Partida;
import game.Torneo;
import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import view.Renderer;

import static view.Dibujo.*;
import static view.Lienzo.*;
import static view.Paleta.*;

/** Pantalla de victoria o derrota. */
public final class PantallaFinPartida implements Renderer {
    private final Partida partida;

    public PantallaFinPartida(Partida partida) {
        this.partida = partida;
    }

    @Override
    public void dibujar(Graphics2D g) {
        double t = partida.tiempoFase();
        float alpha = (float) Math.min(1, t / 0.5);
        Graphics2D g2 = (Graphics2D) g.create();
        g2.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, alpha));
        g2.setColor(new Color(4, 4, 12, 210));
        g2.fillRect(0, 0, ANCHO, ALTO);

        boolean gano = partida.jugadorGanaPartida();
        Color c = gano ? VERDE : ROJO;
        textoNeon(g2, gano ? "VICTORIA" : "DERROTA", CX, CY - 60, new Font(FUENTE, Font.BOLD, 110), c);
        texto(g2, partida.puntosJugador() + "  —  " + partida.puntosRival(), CX, CY + 30, F_GRANDE, TEXTO, 0);
        Torneo torneo = partida.torneo();
        String linea;
        String siguiente;
        if (torneo == null) {
            linea = gano ? "Tu " + partida.jugador().nombre() + " domina la arena."
                    : "La IA (" + partida.estrategiaIA().etiqueta + ") se lleva la partida. Ajusta tu combo en el garaje.";
            siguiente = "R / ENTER: volver al garaje";
        } else {
            linea = switch (torneo.estado()) {
                case CAMPEON -> "¡Has ganado el torneo! Eres el nuevo campeón.";
                case ELIMINADO -> "Sin vidas: quedas eliminado tras vencer a " + torneo.rivalesVencidos() + " rivales.";
                case EN_CURSO -> gano ? "Siguiente rival: " + torneo.rivalActual().nombre() + " · " + torneo.rivalActual().titulo()
                        : "Pierdes una vida. Te quedan " + torneo.vidas() + ". Prueba otro combo.";
            };
            siguiente = "R / ENTER: volver al torneo";
        }
        texto(g2, linea, CX, CY + 80, F_NORMAL, TEXTO_SUAVE, 0);
        if (t > 0.6) {
            double p = 0.6 + 0.4 * Math.sin(partida.tiempoGlobal() * 4);
            texto(g2, siguiente, CX, CY + 150, F_MEDIA, alfa(CIAN, (int) (255 * p)), 0);
        }
        g2.dispose();
    }
}
