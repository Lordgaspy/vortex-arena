package physics;

import model.Peonza;
import model.Estadio;
import model.Pieza;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Tests de propiedades físicas: no comprueban números mágicos sino leyes
 * (conservación del momento, restitución, contención...), que siguen siendo
 * ciertas aunque se reequilibren las constantes.
 */
class MotorFisicoTest {

    private static final double DT = 1 / 60.0;
    /** dt diminuto: aísla la colisión (gravedad, tracción y rozamiento no tienen tiempo de actuar). */
    private static final double DT_COLISION = 1e-6;

    private Estadio estadio;
    private MotorFisico motor;

    @BeforeEach
    void preparar() {
        estadio = new Estadio();
        motor = new MotorFisico(estadio, new Random(1));
    }

    // índices del catálogo: 0 = ataque, 1 = defensa, 2 = resistencia
    static Peonza bey(int nucleo, int anillo, int disco, int punta) {
        return new Peonza("test",
                Pieza.catalogo(Pieza.Categoria.NUCLEO).get(nucleo),
                Pieza.catalogo(Pieza.Categoria.ANILLO).get(anillo),
                Pieza.catalogo(Pieza.Categoria.DISCO).get(disco),
                Pieza.catalogo(Pieza.Categoria.PUNTA).get(punta));
    }

    static Peonza ataque() { return bey(0, 0, 0, 0); }
    static Peonza defensa() { return bey(1, 1, 1, 1); }
    static Peonza resistencia() { return bey(2, 2, 2, 2); }

    /** Rival ya eliminado: en el primer paso pasa a ESTALLADA y deja de interactuar. */
    private static Peonza fantasma(double x, double y) {
        Peonza f = ataque();
        f.lanzar(x, y, 0, 0, 3000);
        f.recibirGolpe(1e9, 0);
        return f;
    }

    private void simularSola(Peonza b, Peonza rivalEliminado, double segundos) {
        for (int i = 0; i < segundos * 60; i++) motor.paso(DT, b, 0, 0, rivalEliminado, 0, 0);
    }

    // ------------------------------------------------------------------ colisiones

    @Test
    @DisplayName("Un choque conserva el momento lineal total")
    void choqueConservaMomento() {
        Peonza a = ataque(), b = defensa();
        a.lanzar(-20, 0, 300, 40, 5000);
        b.lanzar(20, 0, -200, -10, 5000);
        double pxAntes = a.masaTotal() * a.vx() + b.masaTotal() * b.vx();
        double pyAntes = a.masaTotal() * a.vy() + b.masaTotal() * b.vy();

        List<MotorFisico.Evento> eventos = motor.paso(DT_COLISION, a, 0, 0, b, 0, 0);

        assertTrue(eventos.stream().anyMatch(e -> e.tipo() == MotorFisico.TipoEvento.CHOQUE), "debe haber choque");
        assertEquals(pxAntes, a.masaTotal() * a.vx() + b.masaTotal() * b.vx(), 1.0, "momento X");
        assertEquals(pyAntes, a.masaTotal() * a.vy() + b.masaTotal() * b.vy(), 1.0, "momento Y");
        assertTrue(b.vx() - a.vx() > 0, "tras el choque se separan");
    }

    @Test
    @DisplayName("Sin giro, el rebote invierte la velocidad relativa según la restitución")
    void reboteSinGiroUsaRestitucion() {
        Peonza a = ataque(), b = defensa();
        a.lanzar(-20, 0, 300, 0, 0);   // 0 rpm → sin 'choque de giro'
        b.lanzar(20, 0, -200, 0, 0);
        double vrelAntes = b.vx() - a.vx();

        motor.paso(DT_COLISION, a, 0, 0, b, 0, 0);

        assertEquals(-MotorFisico.RESTITUCION * vrelAntes, b.vx() - a.vx(), 1.0);
    }

    @Test
    @DisplayName("Una peonza más pesada retrocede menos en el mismo choque")
    void masaReduceRetroceso() {
        Peonza ligera = resistencia(), pesada = defensa();
        assertTrue(pesada.masaTotal() > ligera.masaTotal());
        ligera.lanzar(-20, 0, 0, 0, 5000);
        pesada.lanzar(20, 0, 0, 0, 5000);

        motor.paso(DT_COLISION, ligera, 0, 0, pesada, 0, 0);

        assertTrue(Math.abs(ligera.vx()) > Math.abs(pesada.vx()));
    }

    // ------------------------------------------------------------------ estadio

    @Test
    @DisplayName("Fuera de las troneras el muro contiene a la peonza")
    void muroContiene() {
        Peonza a = ataque();
        double r = estadio.radio() - a.radio() - 1;
        a.lanzar(r, 0, 600, 0, 5000);               // ángulo 0º: no hay tronera
        Peonza f = fantasma(-200, 0);

        simularSola(a, f, 0.5);

        assertEquals(Peonza.Estado.GIRANDO, a.estado());
        assertTrue(Math.hypot(a.x(), a.y()) <= estadio.radio() - a.radio() + 1e-9);
    }

    @Test
    @DisplayName("Llegar rápido a una tronera es EXPULSIÓN")
    void troneraRapidaExpulsa() {
        Peonza a = ataque();
        a.lanzar(0, estadio.radio() - a.radio() - 1, 0, 400, 5000); // 90º: tronera inferior
        Peonza f = fantasma(0, -200);

        List<MotorFisico.Evento> eventos = motor.paso(DT, a, 0, 0, f, 0, 0);

        assertEquals(Peonza.Estado.FUERA, a.estado());
        assertTrue(eventos.stream().anyMatch(e -> e.tipo() == MotorFisico.TipoEvento.EXPULSION));
    }

    @Test
    @DisplayName("Llegar despacio a una tronera no expulsa")
    void troneraLentaNoExpulsa() {
        Peonza a = ataque();
        a.lanzar(0, estadio.radio() - a.radio() - 1, 0, 50, 5000);
        Peonza f = fantasma(0, -200);

        motor.paso(DT, a, 0, 0, f, 0, 0);

        assertEquals(Peonza.Estado.GIRANDO, a.estado());
    }

    // ------------------------------------------------------------------ comportamiento de las puntas

    @Test
    @DisplayName("La punta afilada cae al centro")
    void puntaAfiladaVaAlCentro() {
        Peonza a = resistencia();
        a.lanzar(-200, 0, 0, -250, 5000);
        simularSola(a, fantasma(0, 200), 6);
        assertTrue(Math.hypot(a.x(), a.y()) < 60, "r = " + Math.hypot(a.x(), a.y()));
    }

    @Test
    @DisplayName("La punta plana orbita por el exterior")
    void puntaPlanaOrbita() {
        Peonza a = ataque();
        a.lanzar(-200, 0, 0, -250, 5000);
        Peonza f = fantasma(0, 200);
        simularSola(a, f, 2);
        double suma = 0;
        int n = 0;
        for (int i = 0; i < 120; i++) {
            motor.paso(DT, a, 0, 0, f, 0, 0);
            suma += Math.hypot(a.x(), a.y());
            n++;
        }
        assertTrue(suma / n > 140, "radio medio = " + suma / n);
    }

    @Test
    @DisplayName("Más fricción = más pérdida de RPM")
    void friccionGastaRpm() {
        Peonza plana = ataque(), aguja = resistencia();
        assertTrue(plana.friccionTotal() > aguja.friccionTotal());
        plana.lanzar(-100, 0, 0, 0, 5000);
        aguja.lanzar(-100, 0, 0, 0, 5000);
        simularSola(plana, fantasma(0, 250), 3);
        simularSola(aguja, fantasma(0, 250), 3);
        assertTrue(plana.rpm() < aguja.rpm(), plana.rpm() + " vs " + aguja.rpm());
    }

    @Test
    @DisplayName("Sin RPM la peonza se para (DESGASTE)")
    void sinRpmSePara() {
        Peonza a = ataque();
        a.lanzar(0, 0, 0, 0, 10);
        simularSola(a, fantasma(0, 250), 1);
        assertEquals(Peonza.Estado.PARADA, a.estado());
        assertEquals(0.0, a.rpm(), 1e-9);
    }

    @Test
    @DisplayName("Integridad a 0 → ESTALLADA con su evento")
    void integridadCeroEsEstallido() {
        Peonza a = ataque();
        a.lanzar(0, 0, 0, 0, 5000);
        a.recibirGolpe(1e9, 0);
        List<MotorFisico.Evento> ev = motor.paso(DT, a, 0, 0, fantasma(0, 250), 0, 0);
        assertEquals(Peonza.Estado.ESTALLADA, a.estado());
        assertTrue(ev.stream().anyMatch(e -> e.tipo() == MotorFisico.TipoEvento.ESTALLIDO && e.origen() == a));
    }

    // ------------------------------------------------------------------ habilidades

    @Test
    @DisplayName("Sin espíritu al 100% no hay habilidad")
    void habilidadRequiereEspiritu() {
        Peonza a = ataque(), b = defensa();
        a.lanzar(-100, 0, 0, 0, 5000);
        b.lanzar(100, 0, 0, 0, 5000);
        a.cargarEspiritu(99.9);
        assertFalse(motor.activarEspecial(a, b));
    }

    @Test
    @DisplayName("Embestida impulsa hacia el rival")
    void embestidaImpulsaHaciaRival() {
        Peonza a = ataque(), b = defensa();
        assertEquals(Peonza.Habilidad.EMBESTIDA, a.habilidad());
        a.lanzar(-100, 0, 0, 0, 5000);
        b.lanzar(100, 0, 0, 0, 5000);
        a.cargarEspiritu(100);

        assertTrue(motor.activarEspecial(a, b));
        assertTrue(a.vx() > 500 && Math.abs(a.vy()) < 1e-9, "vx=" + a.vx() + " vy=" + a.vy());
        assertEquals(0.0, a.spiritCharge(), 1e-9);
    }

    @Test
    @DisplayName("Escudo anula el daño a la integridad")
    void escudoAnulaDano() {
        // Control: el mismo choque sin escudo sí hace daño
        Peonza defSin = defensa(), atq1 = ataque();
        atq1.lanzar(-20, 0, 400, 0, 6000);
        defSin.lanzar(20, 0, 0, 0, 6000);
        new MotorFisico(estadio, new Random(1)).paso(DT_COLISION, atq1, 0, 0, defSin, 0, 0);
        assertTrue(defSin.integridad() < 100, "sin escudo debe haber daño");

        Peonza defCon = defensa(), atq2 = ataque();
        assertEquals(Peonza.Habilidad.ESCUDO, defCon.habilidad());
        atq2.lanzar(-20, 0, 400, 0, 6000);
        defCon.lanzar(20, 0, 0, 0, 6000);
        defCon.cargarEspiritu(100);
        MotorFisico m = new MotorFisico(estadio, new Random(1));
        assertTrue(m.activarEspecial(defCon, atq2));
        m.paso(DT_COLISION, atq2, 0, 0, defCon, 0, 0);

        assertEquals(100.0, defCon.integridad(), 1e-9);
    }

    @Test
    @DisplayName("Renacer recupera RPM y solo una vez por ronda")
    void renacerUnaVezPorRonda() {
        Peonza a = resistencia(), b = ataque();
        assertEquals(Peonza.Habilidad.RENACER, a.habilidad());
        a.lanzar(-100, 0, 0, 0, 4000);
        b.lanzar(100, 0, 0, 0, 4000);
        a.perderRpm(a.rpm() - 500);
        a.cargarEspiritu(100);

        assertTrue(motor.activarEspecial(a, b));
        assertTrue(a.rpm() > 500);

        a.cargarEspiritu(100);
        assertFalse(motor.activarEspecial(a, b), "segunda vez en la misma ronda");

        a.lanzar(-100, 0, 0, 0, 4000);            // nueva ronda
        a.cargarEspiritu(100);
        assertTrue(a.habilidadDisponible());
    }
}
