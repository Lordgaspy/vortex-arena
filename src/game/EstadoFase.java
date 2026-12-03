package game;

/**
 * Una fase del juego (patrón State). Cada implementación decide qué hace una tecla
 * y qué ocurre en cada frame mientras esa fase está activa.
 */
interface EstadoFase {

    Partida.Fase fase();

    /** Tecla recién pulsada (las mantenidas se consultan con {@link Partida#mantenida}). */
    void alPulsar(Partida.Accion a);

    /** Un paso fijo del game loop. */
    void actualizar(double dt);
}
