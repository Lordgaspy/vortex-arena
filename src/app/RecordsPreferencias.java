package app;

import game.Records;

import java.util.prefs.BackingStoreException;
import java.util.prefs.Preferences;

/**
 * Récords guardados con la Preferences API estándar de Java
 * (en Linux: ~/.java/.userPrefs/vortex-arena/). Sin ficheros a mano ni dependencias.
 */
final class RecordsPreferencias implements Records {

    private static final String MEJOR = "mejorTorneo";
    private static final String GANADOS = "torneosGanados";

    private final Preferences prefs = Preferences.userRoot().node("vortex-arena");

    @Override
    public int mejorTorneo() {
        return prefs.getInt(MEJOR, 0);
    }

    @Override
    public int torneosGanados() {
        return prefs.getInt(GANADOS, 0);
    }

    @Override
    public void registrarTorneo(int rivalesVencidos, boolean campeon) {
        prefs.putInt(MEJOR, Math.max(mejorTorneo(), rivalesVencidos));
        if (campeon) prefs.putInt(GANADOS, torneosGanados() + 1);
        try {
            prefs.flush();
        } catch (BackingStoreException e) {
            System.err.println("[records] no se pudieron guardar: " + e.getMessage());
        }
    }
}
