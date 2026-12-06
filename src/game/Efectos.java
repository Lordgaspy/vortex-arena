package game;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

/**
 * Sistema de "juice": partículas, ondas expansivas y temblor de cámara.
 * Solo estado y simulación; el dibujado vive en la vista.
 */
public final class Efectos {

    public enum TipoParticula { CHISPA, FRAGMENTO, BRILLO }

    public static final class Particula {
        public double x, y, vx, vy, vida, vidaMax, tam, ang, vang;
        public int rgb;
        public TipoParticula tipo;
    }

    public static final class Onda {
        public double x, y, radioMax, vida, vidaMax;
        public int rgb;
    }

    private static final int MAX_PARTICULAS = 700;

    private final Random rng;
    private final List<Particula> particulas = new ArrayList<>();
    private final List<Onda> ondas = new ArrayList<>();
    private double shake, shakeX, shakeY;

    public Efectos(Random rng) {
        this.rng = rng;
    }

    /** Abanico de chispas perpendicular a la normal de choque. */
    public void chispas(double x, double y, double nx, double ny, double intensidad, int rgb) {
        int n = (int) Math.min(60, 6 + intensidad * 2.2);
        for (int i = 0; i < n && particulas.size() < MAX_PARTICULAS; i++) {
            Particula p = new Particula();
            p.tipo = TipoParticula.CHISPA;
            p.x = x;
            p.y = y;
            // Dirección principal: tangente al contacto, en ambos sentidos, con dispersión
            double base = Math.atan2(nx, -ny) + (rng.nextBoolean() ? 0 : Math.PI);
            double a = base + rng.nextGaussian() * 0.7;
            double v = 180 + rng.nextDouble() * (220 + intensidad * 25);
            p.vx = Math.cos(a) * v;
            p.vy = Math.sin(a) * v;
            p.vidaMax = p.vida = 0.25 + rng.nextDouble() * 0.35;
            p.tam = 1.5 + rng.nextDouble() * 2;
            p.rgb = rng.nextDouble() < 0.6 ? 0xfff3b0 : rgb;
            particulas.add(p);
        }
        for (int i = 0; i < 4 && particulas.size() < MAX_PARTICULAS; i++) {
            Particula p = new Particula();
            p.tipo = TipoParticula.BRILLO;
            p.x = x;
            p.y = y;
            p.vidaMax = p.vida = 0.12 + rng.nextDouble() * 0.1;
            p.tam = 10 + intensidad * 1.5;
            p.rgb = 0xffffff;
            particulas.add(p);
        }
    }

    /** Piezas saliendo despedidas tras un ESTALLIDO. */
    public void fragmentos(double x, double y, int[] colores) {
        for (int c : colores) {
            for (int k = 0; k < 3; k++) {
                Particula p = new Particula();
                p.tipo = TipoParticula.FRAGMENTO;
                p.x = x;
                p.y = y;
                double a = rng.nextDouble() * Math.PI * 2;
                double v = 220 + rng.nextDouble() * 360;
                p.vx = Math.cos(a) * v;
                p.vy = Math.sin(a) * v;
                p.vidaMax = p.vida = 1.4 + rng.nextDouble() * 0.8;
                p.tam = 9 + rng.nextDouble() * 10;
                p.ang = rng.nextDouble() * Math.PI * 2;
                p.vang = (rng.nextDouble() * 2 - 1) * 18;
                p.rgb = c;
                particulas.add(p);
            }
        }
    }

    public void onda(double x, double y, double radioMax, double duracion, int rgb) {
        Onda o = new Onda();
        o.x = x;
        o.y = y;
        o.radioMax = radioMax;
        o.vidaMax = o.vida = duracion;
        o.rgb = rgb;
        ondas.add(o);
    }

    public void temblor(double fuerza) {
        shake = Math.max(shake, fuerza);
    }

    public void update(double dt) {
        for (int i = particulas.size() - 1; i >= 0; i--) {
            Particula p = particulas.get(i);
            p.vida -= dt;
            if (p.vida <= 0) {
                // swap-remove: O(1), el orden de dibujado no importa
                Collections.swap(particulas, i, particulas.size() - 1);
                particulas.remove(particulas.size() - 1);
                continue;
            }
            double drag = p.tipo == TipoParticula.FRAGMENTO ? 1.6 : 4.0;
            double f = Math.exp(-drag * dt);
            p.vx *= f;
            p.vy *= f;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.ang += p.vang * dt;
        }
        ondas.removeIf(o -> (o.vida -= dt) <= 0);

        shake *= Math.exp(-9 * dt);
        if (shake < 0.2) shake = 0;
        shakeX = (rng.nextDouble() * 2 - 1) * shake;
        shakeY = (rng.nextDouble() * 2 - 1) * shake;
    }

    public void limpiar() {
        particulas.clear();
        ondas.clear();
        shake = 0;
        shakeX = shakeY = 0;
    }

    public List<Particula> particulas() { return Collections.unmodifiableList(particulas); }
    public List<Onda> ondas() { return Collections.unmodifiableList(ondas); }
    public double shakeX() { return shakeX; }
    public double shakeY() { return shakeY; }
}
