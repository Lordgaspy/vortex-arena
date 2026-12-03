package model;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MementoTest {

    private static Peonza crear() {
        return new Peonza("t",
                Pieza.catalogo(Pieza.Categoria.NUCLEO).get(0), Pieza.catalogo(Pieza.Categoria.ANILLO).get(0),
                Pieza.catalogo(Pieza.Categoria.DISCO).get(0), Pieza.catalogo(Pieza.Categoria.PUNTA).get(0));
    }

    @Test
    @DisplayName("Restaurar una instantánea devuelve exactamente ese estado")
    void idaYVuelta() {
        Peonza b = crear();
        b.lanzar(10, 20, 0, 0, 4000);
        b.recibirGolpe(30, 500);
        b.cargarEspiritu(40);
        Peonza.Instantanea foto = b.instantanea();

        Peonza copia = b.copiaPiezas();
        copia.restaurar(foto);
        assertEquals(foto, copia.instantanea());
    }

    @Test
    @DisplayName("Interpolar a mitad de camino da el punto medio")
    void interpolar() {
        Peonza b = crear();
        b.lanzar(0, 0, 0, 0, 4000);
        Peonza.Instantanea a = b.instantanea();
        b.lanzar(100, 50, 0, 0, 4000);
        Peonza.Instantanea c = b.instantanea();
        Peonza.Instantanea m = Peonza.Instantanea.interpolar(a, c, 0.5);
        assertEquals(50.0, m.x(), 1e-9);
        assertEquals(25.0, m.y(), 1e-9);
    }

    @Test
    @DisplayName("Ni una instantánea corrupta rompe las invariantes")
    void restaurarRespetaLimites() {
        Peonza b = crear();
        b.lanzar(0, 0, 0, 0, 4000);
        Peonza.Instantanea mala = new Peonza.Instantanea(0, 0, 0, -50, 4000, 250, -3, 0, 0, 0,
                Peonza.Estado.GIRANDO, false);
        b.restaurar(mala);
        assertEquals(0.0, b.rpm(), 0);
        assertEquals(100.0, b.burstIntegrity(), 0);
        assertEquals(0.0, b.spiritCharge(), 0);
    }
}
