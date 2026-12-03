package audio;

import game.Partida;

import javax.sound.sampled.AudioFormat;
import javax.sound.sampled.AudioSystem;
import javax.sound.sampled.LineUnavailableException;
import javax.sound.sampled.SourceDataLine;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.Random;
import java.util.concurrent.ConcurrentLinkedQueue;

/**
 * Sintetizador y mezclador por software: TODO el audio se genera con código, sin archivos.
 * <p>
 * Un hilo propio mezcla las voces activas + el zumbido continuo de las dos peonzas y escribe
 * bloques PCM de 16 bits en una {@link SourceDataLine}. Escribir en la línea bloquea cuando
 * su buffer está lleno, y eso es justo lo que marca el ritmo del hilo (sin sleeps).
 * <p>
 * El game loop solo encola peticiones ({@link #sonido}) y actualiza 3 valores volátiles
 * ({@link #giro}); nunca toca la línea de audio ni espera por ella.
 */
public final class MotorAudio implements Partida.Oyente {

    private static final float FS = 44_100f;
    private static final int BLOQUE = 512;          // ~11,6 ms por bloque
    private static final int MAX_VOCES = 24;
    private static final double DOS_PI = Math.PI * 2;

    /** Voz = una muestra precalculada sonando a cierta velocidad y volumen. */
    private static final class Voz {
        final float[] datos;
        final double paso;
        final float volumen;
        double pos;

        Voz(float[] datos, double paso, float volumen) {
            this.datos = datos;
            this.paso = paso;
            this.volumen = volumen;
        }
    }

    private final Map<Partida.Sonido, float[]> banco = new EnumMap<>(Partida.Sonido.class);
    private final Queue<Voz> pendientes = new ConcurrentLinkedQueue<>();
    private final List<Voz> activas = new ArrayList<>();
    private final Random rng = new Random();

    private volatile double giroJugador, giroRival, tambaleoJugador;
    private volatile boolean silencio;
    private volatile boolean activo = true;

    private final SourceDataLine linea;

    private MotorAudio() throws LineUnavailableException {
        AudioFormat formato = new AudioFormat(FS, 16, 1, true, false);
        linea = AudioSystem.getSourceDataLine(formato);
        linea.open(formato, BLOQUE * 2 * 6); // ~70 ms de latencia
        banco.putAll(Sintetizador.banco(rng));
        linea.start();
        Thread hilo = new Thread(this::mezclar, "audio-mixer");
        hilo.setDaemon(true);
        hilo.setPriority(Thread.MAX_PRIORITY);
        hilo.start();
    }

    /** @return el motor, o {@code null} si no hay dispositivo de audio (el juego sigue sin sonido). */
    public static MotorAudio iniciar() {
        try {
            return new MotorAudio();
        } catch (LineUnavailableException | IllegalArgumentException | SecurityException e) {
            System.err.println("[audio] desactivado: " + e.getMessage());
            return null;
        }
    }

    public void alternarSilencio() {
        silencio = !silencio;
    }

    public boolean silenciado() {
        return silencio;
    }

    public void cerrar() {
        activo = false;
    }

    // =====================================================================================
    // Partida.Oyente (hilo del game loop: solo encolar, nunca bloquear)
    // =====================================================================================

    @Override
    public void sonido(Partida.Sonido s, double intensidad) {
        float[] datos = banco.get(s);
        if (datos == null || silencio) return;
        double paso = 1;
        float vol = 0.8f;
        switch (s) {
            case CHOQUE -> {
                vol = (float) Math.min(1, 0.25 + intensidad / 22);
                paso = 0.85 + rng.nextDouble() * 0.3;   // variación para que no suene repetitivo
            }
            case CRITICO -> vol = 1f;
            case PARED -> {
                vol = (float) Math.min(0.6, 0.15 + intensidad / 10);
                paso = 0.9 + rng.nextDouble() * 0.25;
            }
            case UI, CUENTA -> vol = 0.45f;
            default -> { }
        }
        pendientes.add(new Voz(datos, paso, vol));
    }

    @Override
    public void giro(double ratioJugador, double ratioRival, double tambaleo) {
        giroJugador = ratioJugador;
        giroRival = ratioRival;
        tambaleoJugador = tambaleo;
    }

    // =====================================================================================
    // Hilo mezclador
    // =====================================================================================

    private void mezclar() {
        float[] mezcla = new float[BLOQUE];
        byte[] salida = new byte[BLOQUE * 2];
        // Estado de los osciladores del zumbido (suavizado para evitar clics)
        double faseJ = 0, faseR = 0, faseTrem = 0;
        double fJ = 0, aJ = 0, fR = 0, aR = 0;

        while (activo) {
            Voz nueva;
            while ((nueva = pendientes.poll()) != null) {
                if (activas.size() < MAX_VOCES) activas.add(nueva);
            }

            double objFJ = 70 + 230 * giroJugador, objAJ = giroJugador > 0 ? 0.07 * Math.sqrt(giroJugador) : 0;
            double objFR = 64 + 210 * giroRival, objAR = giroRival > 0 ? 0.045 * Math.sqrt(giroRival) : 0;
            double tamb = tambaleoJugador;

            for (int i = 0; i < BLOQUE; i++) {
                fJ += (objFJ - fJ) * 0.0015;
                aJ += (objAJ - aJ) * 0.0015;
                fR += (objFR - fR) * 0.0015;
                aR += (objAR - aR) * 0.0015;
                faseJ += DOS_PI * fJ / FS;
                faseR += DOS_PI * fR / FS;
                faseTrem += DOS_PI * (7 + 6 * tamb) / FS;
                if (faseJ > DOS_PI) faseJ -= DOS_PI;
                if (faseR > DOS_PI) faseR -= DOS_PI;
                if (faseTrem > DOS_PI) faseTrem -= DOS_PI;

                // Timbre "metálico zumbón": fundamental + armónicos
                double sj = Math.sin(faseJ) + 0.35 * Math.sin(2 * faseJ) + 0.18 * Math.sin(3.01 * faseJ);
                double sr = Math.sin(faseR) + 0.30 * Math.sin(2 * faseR) + 0.12 * Math.sin(3.02 * faseR);
                double trem = 1 - tamb * 0.7 * (0.5 + 0.5 * Math.sin(faseTrem)); // tambaleo = trémolo
                mezcla[i] = (float) (sj * aJ * trem + sr * aR);
            }

            for (int v = activas.size() - 1; v >= 0; v--) {
                Voz voz = activas.get(v);
                for (int i = 0; i < BLOQUE; i++) {
                    int idx = (int) voz.pos;
                    if (idx >= voz.datos.length) break;
                    mezcla[i] += voz.datos[idx] * voz.volumen;
                    voz.pos += voz.paso;
                }
                if ((int) voz.pos >= voz.datos.length) activas.remove(v);
            }

            boolean mudo = silencio;
            for (int i = 0; i < BLOQUE; i++) {
                double x = mudo ? 0 : mezcla[i] * 0.8;
                x = x / (1 + Math.abs(x));                    // saturación suave: nunca clipea
                int muestra = (int) (x * 32_000);
                salida[i * 2] = (byte) muestra;
                salida[i * 2 + 1] = (byte) (muestra >> 8);
            }
            linea.write(salida, 0, salida.length);        // bloquea → marca el ritmo
        }
        linea.drain();
        linea.close();
    }
}
