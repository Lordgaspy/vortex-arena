import ai.ControladorIA;
import model.Peonza;
import model.Estadio;
import physics.MotorFisico;

import java.util.EnumMap;
import java.util.Map;
import java.util.Random;

/** Banco de pruebas headless: N combates IA vs IA para equilibrar constantes. Uso: SimulacionIA [n] [CLASICO|PLANO|PROFUNDO] */
public final class SimulacionIA {
    public static void main(String[] args) {
        int n = args.length > 0 ? Integer.parseInt(args[0]) : 500;
        Random rng = new Random(42);
        Estadio est = new Estadio(args.length > 1 ? Estadio.Tipo.valueOf(args[1]) : Estadio.Tipo.CLASICO);
        System.out.println("Estadio: " + est.tipo().nombre);
        MotorFisico motor = new MotorFisico(est, rng);
        ControladorIA ia1 = new ControladorIA(est, rng), ia2 = new ControladorIA(est, rng);
        Map<Peonza.Estado, Integer> finales = new EnumMap<>(Peonza.Estado.class);
        Map<String, int[]> porEstrategia = new java.util.TreeMap<>();
        Map<String, Integer> detalle = new java.util.TreeMap<>();
        double tiempoTotal = 0; int timeouts = 0;
        for (int i = 0; i < n; i++) {
            Peonza a = ia1.generarPeonza(); ControladorIA.Estrategia ea = ia1.estrategia();
            Peonza b = ia2.generarPeonza(); ControladorIA.Estrategia eb = ia2.estrategia();
            double[] la = ia1.decidirLanzamiento(), lb = ia2.decidirLanzamiento();
            lanzar(a, -1, la, est); lanzar(b, 1, lb, est);
            double t = 0, dt = 1 / 60.0;
            while (a.enJuego() && b.enJuego() && t < 180) {
                double[] ia = ia1.inclinacion(a, b, dt), ib = ia2.inclinacion(b, a, dt);
                if (ia1.quiereEspecial(a, b, dt)) motor.activarEspecial(a, b);
                if (ia2.quiereEspecial(b, a, dt)) motor.activarEspecial(b, a);
                motor.paso(dt, a, ia[0], ia[1], b, ib[0], ib[1]);
                t += dt;
            }
            if (t >= 180) { timeouts++; continue; }
            tiempoTotal += t;
            Peonza perd = !a.enJuego() ? a : b;
            finales.merge(perd.estado(), 1, Integer::sum);
            String ganador = (perd == a ? eb : ea).name();
            String perdedor = (perd == a ? ea : eb).name();
            porEstrategia.computeIfAbsent(ganador, k -> new int[2])[0]++;
            porEstrategia.computeIfAbsent(perdedor, k -> new int[2])[1]++;
            detalle.merge(perdedor + "->" + perd.estado(), 1, Integer::sum);
        }
        System.out.printf("Combates: %d  Duración media: %.1f s  Timeouts: %d%n", n, tiempoTotal / Math.max(1, n - timeouts), timeouts);
        System.out.println("Finales (estado del perdedor): " + finales);
        System.out.println("Derrotas por estrategia y tipo: " + detalle);
        porEstrategia.forEach((k, v) -> System.out.printf("  %-12s W %4d  L %4d  (%.0f%%)%n", k, v[0], v[1], 100.0 * v[0] / (v[0] + v[1])));
    }

    private static void lanzar(Peonza b, int lado, double[] l, Estadio est) {
        double d = est.radio() * 0.62, th = l[1] * Math.toRadians(70), v = 180 + l[0] * 240;
        b.lanzar(lado * d, 0, -lado * Math.cos(th) * v, -lado * Math.sin(th) * v, 3000 + l[0] * 3000);
    }
}
