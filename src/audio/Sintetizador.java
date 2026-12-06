package audio;

import game.Partida;

import java.util.EnumMap;
import java.util.Map;
import java.util.Random;

/**
 * Síntesis de efectos de sonido a partir de primitivas (senos, sierra, ruido filtrado, arpegios).
 * Separado del mezclador para poder probarlo/exportarlo sin dispositivo de audio.
 */
public final class Sintetizador {

    static final float FS = 44_100f;
    private static final double DOS_PI = Math.PI * 2;

    private final Random rng;

    private Sintetizador(Random rng) {
        this.rng = rng;
    }

    /** Genera todos los efectos. Determinista si el Random lleva semilla. */
    public static Map<Partida.Sonido, float[]> banco(Random rng) {
        Sintetizador s = new Sintetizador(rng);
        Map<Partida.Sonido, float[]> banco = new EnumMap<>(Partida.Sonido.class);
        banco.put(Partida.Sonido.CHOQUE, s.metal(0.35, new double[]{1250, 1870, 2710, 3330}, 18, 0.5));
        banco.put(Partida.Sonido.CRITICO, sumar(s.metal(0.6, new double[]{900, 1420, 2130, 3010, 4200}, 9, 0.8),
                tono(0.35, 110, 55, 8, 0.9)));
        banco.put(Partida.Sonido.PARED, sumar(s.ruido(0.06, 70, 0.5), tono(0.08, 900, 700, 45, 0.3)));
        banco.put(Partida.Sonido.EXPULSION, sumar(s.ruido(0.55, 5, 0.35), tono(0.55, 600, 120, 4, 0.5)));
        banco.put(Partida.Sonido.ESTALLIDO, sumar(sumar(tono(0.9, 85, 40, 4, 1.0), s.ruido(0.7, 6, 0.6)),
                s.metal(0.8, new double[]{1600, 2400, 3500}, 6, 0.3)));
        banco.put(Partida.Sonido.EMBESTIDA, sumar(sierra(0.32, 180, 950, 6, 0.35), s.ruido(0.25, 12, 0.2)));
        banco.put(Partida.Sonido.ESCUDO, sumar(tono(0.6, 520, 520, 4, 0.35), tono(0.6, 780, 780, 4, 0.25)));
        banco.put(Partida.Sonido.RENACER, arpegio(new double[]{440, 554, 659, 880, 1109}, 0.09, 0.5));
        banco.put(Partida.Sonido.CUENTA, tono(0.1, 880, 880, 30, 0.6));
        banco.put(Partida.Sonido.LANZAR, sumar(tono(0.25, 1320, 1320, 14, 0.5), s.ruido(0.4, 7, 0.3)));
        banco.put(Partida.Sonido.PUNTO, arpegio(new double[]{660, 990}, 0.09, 0.5));
        banco.put(Partida.Sonido.FALLO, arpegio(new double[]{440, 330}, 0.12, 0.45));
        banco.put(Partida.Sonido.VICTORIA, arpegio(new double[]{523, 659, 784, 1047, 1319}, 0.12, 0.5));
        banco.put(Partida.Sonido.DERROTA, arpegio(new double[]{392, 349, 311, 262}, 0.18, 0.45));
        banco.put(Partida.Sonido.UI, tono(0.035, 1500, 1500, 90, 0.35));
        banco.values().forEach(Sintetizador::fundidoSalida);
        return banco;
    }

    /** Rampa lineal en los últimos 12 ms: cortar una onda a media amplitud produce un "clic". */
    private static void fundidoSalida(float[] a) {
        int n = Math.min(a.length, (int) (0.012 * FS));
        for (int i = 0; i < n; i++) a[a.length - 1 - i] *= i / (float) n;
    }

    private static float[] buffer(double seg) {
        return new float[(int) (seg * FS)];
    }

    /** Seno con barrido de frecuencia f0→f1 y caída exponencial. */
    private static float[] tono(double seg, double f0, double f1, double caida, double vol) {
        float[] a = buffer(seg);
        double fase = 0;
        for (int i = 0; i < a.length; i++) {
            double t = i / FS;
            double f = f0 + (f1 - f0) * (i / (double) a.length);
            fase += DOS_PI * f / FS;
            double ataque = Math.min(1, t / 0.004);           // 4 ms de ataque: evita el "clic"
            a[i] = (float) (Math.sin(fase) * Math.exp(-caida * t) * ataque * vol);
        }
        return a;
    }

    /** Diente de sierra suavizado (más agresivo que el seno). */
    private static float[] sierra(double seg, double f0, double f1, double caida, double vol) {
        float[] a = buffer(seg);
        double fase = 0;
        for (int i = 0; i < a.length; i++) {
            double t = i / FS;
            double f = f0 + (f1 - f0) * (i / (double) a.length);
            fase += f / FS;
            double s = 0;
            for (int k = 1; k <= 6; k++) s += Math.sin(DOS_PI * fase * k) / k;
            a[i] = (float) (s * 0.5 * Math.exp(-caida * t) * Math.min(1, t / 0.004) * vol);
        }
        return a;
    }

    /** Parciales inarmónicos + chasquido de ruido: suena a metal golpeado. */
    float[] metal(double seg, double[] parciales, double caida, double vol) {
        float[] a = buffer(seg);
        for (int i = 0; i < a.length; i++) {
            double t = i / FS;
            double s = 0;
            for (int k = 0; k < parciales.length; k++) {
                s += Math.sin(DOS_PI * parciales[k] * t) * Math.exp(-caida * (1 + k * 0.6) * t) / (k + 1);
            }
            s += (rng.nextDouble() * 2 - 1) * Math.exp(-220 * t) * 0.8;
            a[i] = (float) (s * vol);
        }
        return a;
    }

    /** Ruido blanco filtrado paso-bajo de 1 polo con caída exponencial. */
    float[] ruido(double seg, double caida, double vol) {
        float[] a = buffer(seg);
        double y = 0;
        for (int i = 0; i < a.length; i++) {
            double t = i / FS;
            y += ((rng.nextDouble() * 2 - 1) - y) * 0.35;
            a[i] = (float) (y * Math.exp(-caida * t) * vol);
        }
        return a;
    }

    private static float[] arpegio(double[] notas, double durNota, double vol) {
        int porNota = (int) (durNota * FS);
        float[] a = new float[porNota * notas.length + (int) (0.25 * FS)];
        for (int n = 0; n < notas.length; n++) {
            float[] nota = tono(durNota + 0.25, notas[n], notas[n], 6, vol);
            for (int i = 0; i < nota.length && n * porNota + i < a.length; i++) a[n * porNota + i] += nota[i];
        }
        return a;
    }

    private static float[] sumar(float[] x, float[] y) {
        float[] r = new float[Math.max(x.length, y.length)];
        for (int i = 0; i < r.length; i++) {
            r[i] = (i < x.length ? x[i] : 0) + (i < y.length ? y[i] : 0);
        }
        return r;
    }
}
