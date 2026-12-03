package game;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TorneoTest {

    @Test
    @DisplayName("Los rivales son cada vez más difíciles")
    void dificultadCreciente() {
        for (int i = 1; i < Torneo.RIVALES.size(); i++) {
            assertTrue(Torneo.RIVALES.get(i).dificultad() > Torneo.RIVALES.get(i - 1).dificultad());
        }
    }

    @Test
    @DisplayName("Ganar a todos te hace campeón")
    void campeon() {
        Torneo t = new Torneo();
        for (int i = 0; i < Torneo.RIVALES.size(); i++) t.registrarResultado(true);
        assertEquals(Torneo.Estado.CAMPEON, t.estado());
        assertEquals(Torneo.RIVALES.size(), t.rivalesVencidos());
    }

    @Test
    @DisplayName("Perder quita una vida pero mantiene al rival")
    void perderQuitaVida() {
        Torneo t = new Torneo();
        t.registrarResultado(true);
        t.registrarResultado(false);
        assertEquals(Torneo.VIDAS - 1, t.vidas());
        assertEquals(Torneo.RIVALES.get(1), t.rivalActual());
        assertEquals(Torneo.Estado.EN_CURSO, t.estado());
    }

    @Test
    @DisplayName("Sin vidas quedas eliminado")
    void eliminado() {
        Torneo t = new Torneo();
        for (int i = 0; i < Torneo.VIDAS; i++) t.registrarResultado(false);
        assertEquals(Torneo.Estado.ELIMINADO, t.estado());
    }

    @Test
    @DisplayName("Un torneo terminado no admite más resultados")
    void terminadoNoAdmiteResultados() {
        Torneo t = new Torneo();
        for (int i = 0; i < Torneo.VIDAS; i++) t.registrarResultado(false);
        assertThrows(IllegalStateException.class, () -> t.registrarResultado(true));
    }

    @Test
    @DisplayName("Los récords guardan el mejor resultado y cuentan los títulos")
    void records() {
        Records r = Records.enMemoria();
        r.registrarTorneo(2, false);
        r.registrarTorneo(1, false);
        r.registrarTorneo(4, true);
        assertEquals(4, r.mejorTorneo());
        assertEquals(1, r.torneosGanados());
    }
}
