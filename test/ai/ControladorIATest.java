package ai;

import model.Peonza;
import model.Estadio;
import model.Pieza;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Random;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** La IA decide con sentido: hacia dónde se mueve y cuándo usa cada habilidad. */
class ControladorIATest {

    private static final double DT = 1 / 60.0;
    private Estadio estadio;

    @BeforeEach
    void preparar() {
        estadio = new Estadio();
    }

    private static Rival rival(ControladorIA.Estrategia e, int estilo, double dificultad) {
        return new Rival("T", "test", e, estilo, estilo, estilo, estilo, Estadio.Tipo.CLASICO, dificultad);
    }

    private static Peonza estatica(int estilo, double x, double y) {
        Peonza b = new Peonza("o",
                Pieza.catalogo(Pieza.Categoria.NUCLEO).get(estilo), Pieza.catalogo(Pieza.Categoria.ANILLO).get(estilo),
                Pieza.catalogo(Pieza.Categoria.DISCO).get(estilo), Pieza.catalogo(Pieza.Categoria.PUNTA).get(estilo));
        b.lanzar(x, y, 0, 0, 5000);
        return b;
    }

    @Test
    @DisplayName("Un rival fijo monta exactamente sus piezas y su dificultad")
    void rivalFijo() {
        ControladorIA ia = new ControladorIA(estadio, new Random(1));
        Rival r = new Rival("Garfio", "x", ControladorIA.Estrategia.ATAQUE, 0, 1, 2, 0, Estadio.Tipo.PLANO, 0.8);
        Peonza b = ia.generarPeonza(r);
        assertEquals("Garfio", b.nombre());
        assertEquals(Pieza.Estilo.DEFENSA, b.pieza(Pieza.Categoria.ANILLO).estilo());
        assertEquals(Pieza.Estilo.RESISTENCIA, b.pieza(Pieza.Categoria.DISCO).estilo());
        assertEquals(ControladorIA.Estrategia.ATAQUE, ia.estrategia());
        assertEquals(0.8, ia.dificultad(), 0);
    }

    @Test
    @DisplayName("La IA de resistencia vuelve al centro")
    void resistenciaVaAlCentro() {
        ControladorIA ia = new ControladorIA(estadio, new Random(1));
        Peonza yo = ia.generarPeonza(rival(ControladorIA.Estrategia.RESISTENCIA, 2, 0.6));
        yo.lanzar(200, 0, 0, 0, 5000);
        double[] inc = ia.inclinacion(yo, estatica(0, -200, 0), DT);
        assertTrue(inc[0] < 0, "debe ir hacia -x (centro): " + inc[0]);
    }

    @Test
    @DisplayName("La IA de ataque persigue al rival")
    void ataquePersigue() {
        ControladorIA ia = new ControladorIA(estadio, new Random(1));
        Peonza yo = ia.generarPeonza(rival(ControladorIA.Estrategia.ATAQUE, 0, 0.6));
        yo.lanzar(0, 0, 0, 0, 5000);
        double[] inc = ia.inclinacion(yo, estatica(2, 0, 150), DT);
        assertTrue(inc[1] > 0 && Math.abs(inc[1]) > Math.abs(inc[0]), "debe ir hacia +y: " + inc[0] + "," + inc[1]);
    }

    @Test
    @DisplayName("Cualquier IA se aleja del borde")
    void evitaElBorde() {
        ControladorIA ia = new ControladorIA(estadio, new Random(1));
        Peonza yo = ia.generarPeonza(rival(ControladorIA.Estrategia.ATAQUE, 0, 0.6));
        yo.lanzar(estadio.radio() * 0.9, 0, 0, 0, 5000);
        double[] inc = ia.inclinacion(yo, estatica(2, estadio.radio() * 0.95, 30), DT); // rival también en el borde
        assertTrue(inc[0] < 0, "debe volver hacia dentro: " + inc[0]);
    }

    @Test
    @DisplayName("El Fénix usa Renacer al tambalearse")
    void renacerAlTambalearse() {
        ControladorIA ia = new ControladorIA(estadio, new Random(1));
        Peonza yo = ia.generarPeonza(rival(ControladorIA.Estrategia.RESISTENCIA, 2, 0.6));
        yo.lanzar(0, 0, 0, 0, 5000);
        yo.cargarEspiritu(100);
        Peonza otro = estatica(0, 200, 0);
        assertTrue(segundosHastaEspecial(ia, yo, otro) < 0, "con RPM altas no debe gastarlo");
        yo.perderRpm(4200);                          // 800 rpm: tambaleándose
        assertTrue(segundosHastaEspecial(ia, yo, otro) > 0);
    }

    @Test
    @DisplayName("La Tortuga levanta el escudo si le embisten de cerca")
    void escudoAnteEmbestida() {
        ControladorIA ia = new ControladorIA(estadio, new Random(1));
        Peonza yo = ia.generarPeonza(rival(ControladorIA.Estrategia.DEFENSA, 1, 0.6));
        yo.lanzar(0, 0, 0, 0, 5000);
        yo.cargarEspiritu(100);
        Peonza atacante = estatica(0, 100, 0);
        atacante.lanzar(100, 0, -400, 0, 5000);      // viene directo hacia mí
        assertTrue(segundosHastaEspecial(ia, yo, atacante) > 0);
    }

    @Test
    @DisplayName("Más dificultad = reacciona antes")
    void dificultadAcortaReaccion() {
        double lenta = reaccionRenacer(0.1);
        double rapida = reaccionRenacer(1.0);
        assertTrue(rapida < lenta, rapida + " debería ser < " + lenta);
    }

    @Test
    @DisplayName("Un rival con datos imposibles se rechaza")
    void rivalInvalido() {
        assertThrows(IllegalArgumentException.class,
                () -> new Rival("x", "y", ControladorIA.Estrategia.ATAQUE, 0, 0, 0, 7, Estadio.Tipo.CLASICO, 0.5));
        assertThrows(IllegalArgumentException.class,
                () -> new Rival("x", "y", ControladorIA.Estrategia.ATAQUE, 0, 0, 0, 0, Estadio.Tipo.CLASICO, 1.5));
    }

    private double reaccionRenacer(double dificultad) {
        ControladorIA ia = new ControladorIA(estadio, new Random(3));
        Peonza yo = ia.generarPeonza(rival(ControladorIA.Estrategia.RESISTENCIA, 2, dificultad));
        yo.lanzar(0, 0, 0, 0, 5000);
        yo.perderRpm(4200);
        yo.cargarEspiritu(100);
        return segundosHastaEspecial(ia, yo, estatica(0, 200, 0));
    }

    /** @return segundos hasta que la IA decide usar la habilidad, o -1 si no lo hace en 3 s. */
    private static double segundosHastaEspecial(ControladorIA ia, Peonza yo, Peonza otro) {
        for (int i = 0; i < 180; i++) {
            if (ia.quiereEspecial(yo, otro, DT)) return i * DT;
        }
        return -1;
    }
}
