package view;

import game.Partida;
import game.Partida.Fase;
import view.pantalla.PantallaCombate;
import view.pantalla.PantallaFinPartida;
import view.pantalla.PantallaFinRonda;
import view.pantalla.PantallaGaraje;
import view.pantalla.PantallaLanzamiento;
import view.pantalla.PantallaMenu;
import view.pantalla.PantallaRepeticion;
import view.pantalla.PantallaTorneo;
import view.render.ArenaRenderer;
import view.render.PeonzaRenderer;
import view.render.FondoRenderer;
import view.render.HudRenderer;

import javax.swing.JPanel;
import java.awt.Dimension;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

import static view.Lienzo.ALTO;
import static view.Lienzo.ANCHO;

/**
 * Panel Swing del juego. Ya no dibuja nada por sí mismo: escala el lienzo lógico a la ventana y
 * pinta, en orden, las capas ({@link Renderer}) que tocan según la fase de la partida.
 * Solo LEE el estado de {@link Partida} (sincronizado sobre ella).
 */
public final class ArenaPanel extends JPanel {

    private static final long serialVersionUID = 1L;

    private final transient Partida partida;
    private final transient Renderer fondo;
    private final transient Map<Fase, List<Renderer>> capas = new EnumMap<>(Fase.class);

    public ArenaPanel(Partida partida) {
        this.partida = partida;
        setPreferredSize(new Dimension(ANCHO, ALTO));
        setBackground(Paleta.FONDO);
        setDoubleBuffered(true);
        setFocusable(true);

        PeonzaRenderer beys = new PeonzaRenderer();           // compartido: arena y garaje
        Renderer arena = new ArenaRenderer(partida, beys);
        Renderer hud = new HudRenderer(partida);
        fondo = new FondoRenderer();
        capas.put(Fase.MENU, List.of(new PantallaMenu(partida)));
        capas.put(Fase.TORNEO, List.of(new PantallaTorneo(partida, beys)));
        capas.put(Fase.GARAJE, List.of(new PantallaGaraje(partida, beys)));
        capas.put(Fase.LANZAMIENTO, List.of(arena, hud, new PantallaLanzamiento(partida)));
        capas.put(Fase.COMBATE, List.of(arena, hud, new PantallaCombate(partida)));
        capas.put(Fase.FIN_RONDA, List.of(arena, hud, new PantallaFinRonda(partida)));
        capas.put(Fase.REPETICION, List.of(arena, new PantallaRepeticion(partida)));
        capas.put(Fase.FIN_PARTIDA, List.of(arena, hud, new PantallaFinPartida(partida)));
    }

    @Override
    protected void paintComponent(Graphics g0) {
        super.paintComponent(g0);
        Graphics2D g = (Graphics2D) g0.create();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);

            double s = Lienzo.escala(getWidth(), getHeight());
            g.translate((getWidth() - ANCHO * s) / 2, (getHeight() - ALTO * s) / 2);
            g.scale(s, s);
            g.clipRect(0, 0, ANCHO, ALTO);

            synchronized (partida) {
                render(g);
            }
        } finally {
            g.dispose();
        }
    }

    /** Punto de entrada reutilizable (también para capturas headless). */
    public void render(Graphics2D g) {
        fondo.dibujar(g);
        for (Renderer capa : capas.get(partida.fase())) capa.dibujar(g);
    }

    /** Punto de la ventana → coordenadas de la arena (para el ratón). */
    public double[] pantallaAArena(int px, int py) {
        return Lienzo.ventanaAArena(px, py, getWidth(), getHeight());
    }
}
