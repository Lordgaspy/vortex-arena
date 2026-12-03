package view;

import java.awt.Color;
import java.awt.Font;

import model.Peonza;
import model.Pieza;

/** Colores y tipografías del juego: un único sitio para cambiar el aspecto. */
public final class Paleta {

    private Paleta() { }

    // Paleta oscura / neón
    public static final Color FONDO = new Color(0x07070d);
    public static final Color CIAN = new Color(0x00f0ff);
    public static final Color MAGENTA = new Color(0xff2e88);
    public static final Color VIOLETA = new Color(0x8a5cff);
    public static final Color AMARILLO = new Color(0xffd23f);
    public static final Color VERDE = new Color(0x39ff9e);
    public static final Color ROJO = new Color(0xff3b5c);
    public static final Color NARANJA = new Color(0xff7a3d);
    public static final Color TEXTO = new Color(0xe6e9f5);
    public static final Color TEXTO_SUAVE = new Color(0x8a90b0);
    public static final Color PANEL = new Color(14, 16, 34, 225);

    public static final String FUENTE = Font.SANS_SERIF;
    public static final Font F_TITULO = new Font(FUENTE, Font.BOLD, 68);
    public static final Font F_GRANDE = new Font(FUENTE, Font.BOLD, 54);
    public static final Font F_MEDIA = new Font(FUENTE, Font.BOLD, 26);
    public static final Font F_NORMAL = new Font(FUENTE, Font.BOLD, 18);
    public static final Font F_PEQ = new Font(FUENTE, Font.PLAIN, 14);
    public static final Font F_PEQ_B = new Font(FUENTE, Font.BOLD, 14);
    public static final Font F_MINI = new Font(FUENTE, Font.BOLD, 11);

    public static Color colorHabilidad(Peonza.Habilidad h) {
        return switch (h) {
            case EMBESTIDA -> ROJO;
            case ESCUDO -> VERDE;
            case RENACER -> AMARILLO;
        };
    }

    public static Color colorEstilo(Pieza.Estilo e) {
        return switch (e) {
            case ATAQUE -> ROJO;
            case DEFENSA -> VERDE;
            case RESISTENCIA -> AMARILLO;
        };
    }
}
