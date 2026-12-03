import audio.Sintetizador;
import game.Partida;

import javax.sound.sampled.AudioFileFormat;
import javax.sound.sampled.AudioFormat;
import javax.sound.sampled.AudioInputStream;
import javax.sound.sampled.AudioSystem;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.util.Map;
import java.util.Random;

/** Exporta cada efecto sintetizado a WAV (para escucharlos y retocarlos sin abrir el juego). */
public final class ExportarSonidos {
    public static void main(String[] args) throws Exception {
        File dir = new File(args.length > 0 ? args[0] : "sonidos");
        dir.mkdirs();
        AudioFormat fmt = new AudioFormat(44_100f, 16, 1, true, false);
        for (Map.Entry<Partida.Sonido, float[]> e : Sintetizador.banco(new Random(7)).entrySet()) {
            float[] a = e.getValue();
            byte[] b = new byte[a.length * 2];
            float pico = 0;
            for (int i = 0; i < a.length; i++) {
                float x = a[i];
                pico = Math.max(pico, Math.abs(x));
                double y = x / (1 + Math.abs(x)); // misma saturación suave que el mezclador
                int m = (int) (y * 32_000);
                b[i * 2] = (byte) m;
                b[i * 2 + 1] = (byte) (m >> 8);
            }
            File f = new File(dir, e.getKey().name().toLowerCase() + ".wav");
            AudioSystem.write(new AudioInputStream(new ByteArrayInputStream(b), fmt, a.length), AudioFileFormat.Type.WAVE, f);
            System.out.printf("%-10s %5.2f s  pico %.2f%n", e.getKey(), a.length / 44_100.0, pico);
        }
    }
}
