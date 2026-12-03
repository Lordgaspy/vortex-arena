package game;

import ai.ControladorIA.Estrategia;
import ai.Rival;
import model.Estadio;

import java.util.List;

/**
 * Modo torneo: una escalera de rivales cada vez más difíciles. Ganar una partida (a 3 puntos)
 * te sube un escalón; perderla te quita una vida. Sin vidas, quedas eliminado.
 * <p>
 * Es lógica pura (sin vista ni física): fácil de testear y de reutilizar.
 */
public final class Torneo {

    public enum Estado { EN_CURSO, CAMPEON, ELIMINADO }

    public static final int VIDAS = 3;

    /** Cada rival enseña algo: equilibrio, romper una defensa, sobrevivir a un atacante, aguantar. */
    public static final List<Rival> RIVALES = List.of(
            new Rival("Nilo", "El aprendiz", Estrategia.EQUILIBRADA, 2, 2, 2, 1, Estadio.Tipo.CLASICO, 0.25),
            new Rival("Brisa", "La muralla", Estrategia.DEFENSA, 1, 1, 1, 1, Estadio.Tipo.PROFUNDO, 0.5),
            new Rival("Garfio", "El cazador", Estrategia.ATAQUE, 0, 0, 0, 0, Estadio.Tipo.PLANO, 0.75),
            new Rival("Oráculo", "Campeón invicto", Estrategia.RESISTENCIA, 2, 1, 2, 2, Estadio.Tipo.CLASICO, 1.0));

    private final List<Rival> rivales;
    private int indice;
    private int vidas = VIDAS;
    private Estado estado = Estado.EN_CURSO;

    public Torneo() {
        this(RIVALES);
    }

    Torneo(List<Rival> rivales) {
        if (rivales.isEmpty()) throw new IllegalArgumentException("Un torneo necesita rivales");
        this.rivales = List.copyOf(rivales);
    }

    /** Registra el resultado de la partida contra el rival actual. */
    public void registrarResultado(boolean ganaJugador) {
        if (estado != Estado.EN_CURSO) throw new IllegalStateException("El torneo ya ha terminado");
        if (ganaJugador) {
            indice++;
            if (indice == rivales.size()) estado = Estado.CAMPEON;
        } else {
            vidas--;
            if (vidas == 0) estado = Estado.ELIMINADO;
        }
    }

    /** Rival al que te enfrentas ahora (en CAMPEON, el último vencido). */
    public Rival rivalActual() {
        return rivales.get(Math.min(indice, rivales.size() - 1));
    }

    public List<Rival> rivales() { return rivales; }
    public int indiceActual() { return indice; }
    public int rivalesVencidos() { return indice; }
    public int vidas() { return vidas; }
    public Estado estado() { return estado; }
    public boolean terminado() { return estado != Estado.EN_CURSO; }
}
