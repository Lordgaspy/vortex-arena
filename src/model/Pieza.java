package model;

import java.util.List;
import java.util.Objects;

/**
 * Pieza inmutable de una peonza.
 * <p>
 * {@code tipo} indica el hueco (categoría) donde encaja la pieza y {@code estilo}
 * su orientación de combate. El resto son las stats que alimentan al motor físico.
 *
 * @param nombre         nombre visible
 * @param tipo           categoría / slot de la pieza
 * @param estilo         ataque, defensa o resistencia
 * @param pesoGramos     masa aportada (g)
 * @param friccionPunta  rozamiento aportado (determina la pérdida de RPM)
 * @param agresividad    0..1, cuánto "empuja" la pieza a moverse y buscar choque
 * @param impacto        multiplicador de daño/retroceso que inflige
 * @param colorHex       color en formato #RRGGBB
 */
public record Pieza(String nombre, Categoria tipo, Estilo estilo, double pesoGramos,
                    double friccionPunta, double agresividad, double impacto, String colorHex) {

    public enum Categoria {
        NUCLEO("Núcleo"),
        ANILLO("Anillo de Ataque"),
        DISCO("Disco de Peso"),
        PUNTA("Punta de Rendimiento");

        public final String etiqueta;

        Categoria(String etiqueta) {
            this.etiqueta = etiqueta;
        }
    }

    public enum Estilo {
        ATAQUE("Ataque"),
        DEFENSA("Defensa"),
        RESISTENCIA("Resistencia");

        public final String etiqueta;

        Estilo(String etiqueta) {
            this.etiqueta = etiqueta;
        }
    }

    /** Constructor compacto: validamos en la frontera para no arrastrar datos corruptos al motor. */
    public Pieza {
        Objects.requireNonNull(nombre, "nombre");
        Objects.requireNonNull(tipo, "tipo");
        Objects.requireNonNull(estilo, "estilo");
        Objects.requireNonNull(colorHex, "colorHex");
        if (pesoGramos <= 0) throw new IllegalArgumentException("El peso debe ser > 0: " + nombre);
        if (friccionPunta < 0) throw new IllegalArgumentException("Fricción negativa: " + nombre);
        if (agresividad < 0 || agresividad > 1) throw new IllegalArgumentException("Agresividad fuera de 0..1: " + nombre);
        if (impacto <= 0) throw new IllegalArgumentException("Impacto debe ser > 0: " + nombre);
        if (!colorHex.matches("#[0-9a-fA-F]{6}")) throw new IllegalArgumentException("Color inválido: " + colorHex);
    }

    /** Color como entero RGB (el modelo no depende de AWT; la vista lo convierte). */
    public int colorRgb() {
        return Integer.parseInt(colorHex.substring(1), 16);
    }

    // ---------------------------------------------------------------------------------
    // Catálogo: 3 opciones por categoría (índice 0 = ataque, 1 = defensa, 2 = resistencia)
    // ---------------------------------------------------------------------------------

    private static final List<Pieza> NUCLEOS = List.of(
            new Pieza("Dragón Carmesí", Categoria.NUCLEO, Estilo.ATAQUE, 3.0, 0.05, 0.30, 1.35, "#ff2e63"),
            new Pieza("Tortuga Titán", Categoria.NUCLEO, Estilo.DEFENSA, 4.5, 0.05, 0.00, 0.90, "#2ee6a8"),
            new Pieza("Fénix Eterno", Categoria.NUCLEO, Estilo.RESISTENCIA, 3.5, 0.02, 0.10, 1.00, "#ffb627"));

    private static final List<Pieza> ANILLOS = List.of(
            new Pieza("Garra Triple", Categoria.ANILLO, Estilo.ATAQUE, 14.0, 0.08, 0.45, 1.40, "#ff4d6d"),
            new Pieza("Muralla Hexa", Categoria.ANILLO, Estilo.DEFENSA, 17.0, 0.05, 0.10, 1.00, "#3ddbd9"),
            new Pieza("Halo Liso", Categoria.ANILLO, Estilo.RESISTENCIA, 13.0, 0.07, 0.05, 0.85, "#b388ff"));

    private static final List<Pieza> DISCOS = List.of(
            new Pieza("Martillo 42", Categoria.DISCO, Estilo.ATAQUE, 42.0, 0.03, 0.10, 1.15, "#c9a227"),
            new Pieza("Bastión 48", Categoria.DISCO, Estilo.DEFENSA, 48.0, 0.02, 0.00, 1.00, "#7d8bb3"),
            new Pieza("Perímetro 38", Categoria.DISCO, Estilo.RESISTENCIA, 38.0, 0.01, 0.00, 0.95, "#d0d6e8"));

    private static final List<Pieza> PUNTAS = List.of(
            new Pieza("Plana Rush", Categoria.PUNTA, Estilo.ATAQUE, 1.5, 0.55, 1.00, 1.15, "#ff7a3d"),
            new Pieza("Bola Muro", Categoria.PUNTA, Estilo.DEFENSA, 2.0, 0.36, 0.35, 1.00, "#4dd2ff"),
            new Pieza("Aguja Eterna", Categoria.PUNTA, Estilo.RESISTENCIA, 1.2, 0.50, 0.08, 0.90, "#ffe066"));

    public static List<Pieza> catalogo(Categoria categoria) {
        return switch (categoria) {
            case NUCLEO -> NUCLEOS;
            case ANILLO -> ANILLOS;
            case DISCO -> DISCOS;
            case PUNTA -> PUNTAS;
        };
    }
}
