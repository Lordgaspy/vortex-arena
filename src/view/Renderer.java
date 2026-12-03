package view;

import java.awt.Graphics2D;

/** Una capa de dibujo. Cada implementación pinta UNA cosa (principio de responsabilidad única). */
@FunctionalInterface
public interface Renderer {
    void dibujar(Graphics2D g);
}
