package game;

/**
 * Récords persistentes. La lógica no sabe dónde se guardan (memoria, disco, navegador):
 * se inyecta una implementación, igual que el audio con {@link Partida.Oyente}.
 */
public interface Records {

    /** Máximo de rivales vencidos en un torneo. */
    int mejorTorneo();

    int torneosGanados();

    void registrarTorneo(int rivalesVencidos, boolean campeon);

    /** Implementación en memoria (tests y si no hay dónde guardar). */
    static Records enMemoria() {
        return new Records() {
            private int mejor;
            private int ganados;

            @Override public int mejorTorneo() { return mejor; }
            @Override public int torneosGanados() { return ganados; }

            @Override
            public void registrarTorneo(int rivalesVencidos, boolean campeon) {
                mejor = Math.max(mejor, rivalesVencidos);
                if (campeon) ganados++;
            }
        };
    }
}
