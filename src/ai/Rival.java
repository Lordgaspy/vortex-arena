package ai;

import model.Estadio;
import model.Pieza;

import java.util.Objects;

/**
 * Rival con identidad fija (modo torneo): estrategia, piezas, estadio y dificultad.
 *
 * @param nombre      nombre visible
 * @param titulo      apodo ("El cazador")
 * @param estrategia  cómo juega la IA
 * @param nucleo      índice en el catálogo de Núcleo (0 ataque, 1 defensa, 2 resistencia)
 * @param anillo      índice en el catálogo de anillos
 * @param disco       índice en el catálogo de discos
 * @param punta       índice en el catálogo de puntas
 * @param estadio     dónde se combate
 * @param dificultad  0 (torpe y lento) .. 1 (reacciona rápido y aprovecha cada ocasión)
 */
public record Rival(String nombre, String titulo, ControladorIA.Estrategia estrategia,
                    int nucleo, int anillo, int disco, int punta,
                    Estadio.Tipo estadio, double dificultad) {

    public Rival {
        Objects.requireNonNull(nombre);
        Objects.requireNonNull(estrategia);
        Objects.requireNonNull(estadio);
        if (dificultad < 0 || dificultad > 1) throw new IllegalArgumentException("dificultad fuera de 0..1");
        for (int i : new int[]{nucleo, anillo, disco, punta}) {
            if (i < 0 || i > 2) throw new IllegalArgumentException("índice de pieza fuera de rango: " + i);
        }
    }

    public Pieza pieza(Pieza.Categoria c) {
        int i = switch (c) {
            case NUCLEO -> nucleo;
            case ANILLO -> anillo;
            case DISCO -> disco;
            case PUNTA -> punta;
        };
        return Pieza.catalogo(c).get(i);
    }
}
