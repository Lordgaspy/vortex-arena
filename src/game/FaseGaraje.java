package game;

import game.Partida.Accion;
import model.Peonza;
import model.Pieza;

/** Garaje: elegir las 4 piezas. Guarda la selección (sobrevive entre partidas). */
final class FaseGaraje implements EstadoFase {

    private final Partida p;
    private final int[] seleccion = new int[Pieza.Categoria.values().length];
    private int categoriaSel;
    private Peonza preview;

    FaseGaraje(Partida p) {
        this.p = p;
        reconstruirPreview();
    }

    void alEntrar() {
        reconstruirPreview();
    }

    @Override
    public Partida.Fase fase() {
        return Partida.Fase.GARAJE;
    }

    @Override
    public void alPulsar(Accion a) {
        int nCat = Pieza.Categoria.values().length;
        if (a != Accion.REINICIAR) p.oyente().sonido(Partida.Sonido.UI, 1);
        switch (a) {
            case ARRIBA -> categoriaSel = (categoriaSel + nCat - 1) % nCat;
            case ABAJO -> categoriaSel = (categoriaSel + 1) % nCat;
            case IZQUIERDA, DERECHA -> {
                int n = Pieza.catalogo(Pieza.Categoria.values()[categoriaSel]).size();
                int d = a == Accion.DERECHA ? 1 : n - 1;
                seleccion[categoriaSel] = (seleccion[categoriaSel] + d) % n;
                reconstruirPreview();
            }
            case CONFIRMAR, ACCION -> p.empezarPartida(construir());
            case SALIR -> p.volverDesdeGaraje();
            default -> { }
        }
    }

    @Override
    public void actualizar(double dt) {
        preview.girar(dt * 30);
    }

    private void reconstruirPreview() {
        preview = construir();
        preview.lanzar(0, 0, 0, 0, 5200);
    }

    private Peonza construir() {
        Pieza[] piezas = new Pieza[seleccion.length];
        for (Pieza.Categoria c : Pieza.Categoria.values()) {
            piezas[c.ordinal()] = Pieza.catalogo(c).get(seleccion[c.ordinal()]);
        }
        String nombre = piezas[0].nombre().split(" ")[0] + " " + piezas[1].nombre().split(" ")[0];
        return new Peonza(nombre, piezas[0], piezas[1], piezas[2], piezas[3]);
    }

    Peonza preview() { return preview; }
    int categoriaSeleccionada() { return categoriaSel; }
    int seleccion(Pieza.Categoria c) { return seleccion[c.ordinal()]; }
}
