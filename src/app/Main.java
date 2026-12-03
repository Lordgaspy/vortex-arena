package app;

import audio.MotorAudio;
import game.Partida;
import game.Partida.Accion;
import view.ArenaPanel;

import javax.swing.JFrame;
import javax.swing.SwingUtilities;
import java.awt.KeyboardFocusManager;
import java.awt.Toolkit;
import java.awt.event.KeyEvent;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;

/**
 * Vortex Arena — punto de entrada.
 * <ul>
 *   <li>Ventana JFrame + {@link ArenaPanel}.</li>
 *   <li>Teclado → {@link Accion} abstracta (la lógica no conoce AWT).</li>
 *   <li>Game loop con paso fijo de 1/60 s (acumulador) en un hilo dedicado.</li>
 * </ul>
 */
public final class Main {

    private static final double DT = 1.0 / 60.0;

    private Main() { }

    public static void main(String[] args) {
        // Aceleración Java2D en Linux (XRender suele ir mejor que OpenGL según el driver)
        System.setProperty("sun.java2d.xrender", "true");
        System.setProperty("awt.useSystemAAFontSettings", "on");

        Partida partida = new Partida();
        MotorAudio audio = MotorAudio.iniciar();   // null si no hay tarjeta de sonido: el juego sigue
        partida.setOyente(audio);
        partida.setRecords(new RecordsPreferencias());
        SwingUtilities.invokeLater(() -> {
            JFrame ventana = new JFrame("Vortex Arena");
            ArenaPanel panel = new ArenaPanel(partida);
            ventana.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
            ventana.add(panel);
            ventana.pack();
            ventana.setLocationRelativeTo(null);
            ventana.setVisible(true);
            panel.requestFocusInWindow();

            instalarTeclado(partida, audio);
            instalarRaton(partida, panel);

            Thread loop = new Thread(() -> gameLoop(partida, panel), "game-loop");
            loop.setDaemon(true);
            loop.start();
        });
    }

    /** Dispatcher global: funciona aunque el foco no esté exactamente en el panel. */
    private static void instalarTeclado(Partida partida, MotorAudio audio) {
        KeyboardFocusManager.getCurrentKeyboardFocusManager().addKeyEventDispatcher(e -> {
            // M: silenciar. Es cosa de la app, no de la lógica del juego.
            if (e.getID() == KeyEvent.KEY_PRESSED && e.getKeyCode() == KeyEvent.VK_M && audio != null) {
                audio.alternarSilencio();
                return true;
            }
            Accion a = mapear(e.getKeyCode());
            if (a == null) return false;
            if (e.getID() == KeyEvent.KEY_PRESSED) partida.entrada(a, true);
            else if (e.getID() == KeyEvent.KEY_RELEASED) partida.entrada(a, false);
            return false;
        });
    }

    /** Mantener pulsado y arrastrar guía la peonza hacia el cursor; clic en el lanzamiento fija la potencia. */
    private static void instalarRaton(Partida partida, ArenaPanel panel) {
        MouseAdapter raton = new MouseAdapter() {
            @Override
            public void mousePressed(MouseEvent e) {
                if (!SwingUtilities.isLeftMouseButton(e)) return;
                double[] p = panel.pantallaAArena(e.getX(), e.getY());
                partida.apuntar(p[0], p[1], true);
                panel.requestFocusInWindow();
            }

            @Override
            public void mouseDragged(MouseEvent e) {
                if (!SwingUtilities.isLeftMouseButton(e)) return;
                double[] p = panel.pantallaAArena(e.getX(), e.getY());
                partida.apuntar(p[0], p[1], false);
            }

            @Override
            public void mouseReleased(MouseEvent e) {
                if (SwingUtilities.isLeftMouseButton(e)) partida.soltarPuntero();
            }
        };
        panel.addMouseListener(raton);
        panel.addMouseMotionListener(raton);
    }

    private static Accion mapear(int tecla) {
        return switch (tecla) {
            case KeyEvent.VK_UP, KeyEvent.VK_W -> Accion.ARRIBA;
            case KeyEvent.VK_DOWN, KeyEvent.VK_S -> Accion.ABAJO;
            case KeyEvent.VK_LEFT, KeyEvent.VK_A -> Accion.IZQUIERDA;
            case KeyEvent.VK_RIGHT, KeyEvent.VK_D -> Accion.DERECHA;
            case KeyEvent.VK_SPACE -> Accion.ACCION;
            case KeyEvent.VK_ENTER -> Accion.CONFIRMAR;
            case KeyEvent.VK_R -> Accion.REINICIAR;
            case KeyEvent.VK_ESCAPE -> Accion.SALIR;
            default -> null;
        };
    }

    /**
     * Paso fijo: la física siempre avanza en bloques de 1/60 s, independientemente de lo que tarde
     * el render. Así el juego es determinista y no "acelera" en máquinas rápidas.
     */
    private static void gameLoop(Partida partida, ArenaPanel panel) {
        long anterior = System.nanoTime();
        double acumulador = 0;
        while (!Thread.currentThread().isInterrupted()) {
            long ahora = System.nanoTime();
            acumulador += (ahora - anterior) / 1e9;
            anterior = ahora;
            if (acumulador > 0.25) acumulador = 0.25; // evita la "espiral de la muerte" tras un parón

            while (acumulador >= DT) {
                synchronized (partida) {
                    partida.update(DT);
                }
                acumulador -= DT;
            }
            panel.repaint();
            Toolkit.getDefaultToolkit().sync(); // en X11 evita tirones al vaciar el buffer

            long dormirNs = (long) ((DT - acumulador) * 1e9) - 500_000;
            if (dormirNs > 0) {
                try {
                    Thread.sleep(dormirNs / 1_000_000, (int) (dormirNs % 1_000_000));
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                }
            }
        }
    }
}
