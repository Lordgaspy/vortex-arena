package model;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Invariantes del modelo: estas reglas se cumplen hagan lo que hagan las demás clases. */
class PeonzaTest {

    private Peonza b;

    private static Peonza crear(int nucleo) {
        return new Peonza("t",
                Pieza.catalogo(Pieza.Categoria.NUCLEO).get(nucleo),
                Pieza.catalogo(Pieza.Categoria.ANILLO).get(0),
                Pieza.catalogo(Pieza.Categoria.DISCO).get(0),
                Pieza.catalogo(Pieza.Categoria.PUNTA).get(0));
    }

    @BeforeEach
    void preparar() {
        b = crear(0);
        b.lanzar(0, 0, 0, 0, 5000);
    }

    @Test
    @DisplayName("Las RPM nunca son negativas")
    void rpmNoNegativas() {
        b.perderRpm(1e9);
        assertEquals(0.0, b.rpm(), 0);
    }

    @Test
    @DisplayName("Las RPM nunca superan las del lanzamiento")
    void rpmNoSuperanMaximo() {
        b.perderRpm(1000);
        b.ganarRpm(1e9);
        assertEquals(b.rpmMax(), b.rpm(), 0);
    }

    @Test
    @DisplayName("La integridad de Burst queda entre 0 y 100")
    void integridadAcotada() {
        b.recibirGolpe(1e9, 0);
        assertEquals(0.0, b.burstIntegrity(), 0);
    }

    @Test
    @DisplayName("El espíritu queda entre 0 y 100")
    void espirituAcotado() {
        b.cargarEspiritu(1e9);
        assertEquals(100.0, b.spiritCharge(), 0);
    }

    @Test
    @DisplayName("Con el escudo activo no hay daño de Burst y se pierde menos RPM")
    void escudoProtege() {
        Peonza t = crear(1);                       // Tortuga → Escudo
        t.lanzar(0, 0, 0, 0, 5000);
        t.cargarEspiritu(100);
        assertTrue(t.consumirHabilidad());
        t.recibirGolpe(50, 1000);
        assertEquals(100.0, t.burstIntegrity(), 0);
        assertEquals(5000 - 1000 * Peonza.RPM_CON_ESCUDO, t.rpm(), 1e-9);
    }

    @Test
    @DisplayName("Durante una habilidad no se carga espíritu")
    void sinCargaDuranteHabilidad() {
        b.cargarEspiritu(100);
        assertTrue(b.consumirHabilidad());
        b.cargarEspiritu(50);
        assertEquals(0.0, b.spiritCharge(), 0);
    }

    @Test
    @DisplayName("Una peonza fuera de juego no recibe daño")
    void fueraDeJuegoInmune() {
        b.recibirGolpe(1e9, 0);
        assertEquals(Peonza.Estado.BURST, b.evaluarEstado());
        b.recibirGolpe(10, 10);
        b.cargarEspiritu(100);
        assertEquals(0.0, b.spiritCharge(), 0);
        assertFalse(b.consumirHabilidad());
    }

    @Test
    @DisplayName("Un lanzamiento con RPM negativas se rechaza")
    void lanzamientoInvalido() {
        assertThrows(IllegalArgumentException.class, () -> b.lanzar(0, 0, 0, 0, -1));
    }

    @Test
    @DisplayName("No se puede montar una pieza en el hueco equivocado")
    void piezaEnHuecoEquivocado() {
        Pieza punta = Pieza.catalogo(Pieza.Categoria.PUNTA).get(0);
        assertThrows(IllegalArgumentException.class, () -> new Peonza("x", punta, punta, punta, punta));
    }
}
