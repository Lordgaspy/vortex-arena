#!/usr/bin/env bash
# Compila juego + tests y los ejecuta con JUnit 5.
# JUnit solo se usa para los tests: el juego sigue sin dependencias.
set -euo pipefail
cd "$(dirname "$0")"

VERSION=1.11.3
# sha256 publicado en Maven Central para este JAR (comprobado el 10-dic-2026). Si cambia la versión,
# hay que cambiar también el hash: el valor está en la misma URL terminada en .sha256.
SHA256=33440476714985bda2584ed6c70d0d877085012343be67e961dcf80dac596227
JAR="lib/junit-platform-console-standalone-$VERSION.jar"
if [[ ! -f "$JAR" ]]; then
  echo "Descargando JUnit $VERSION (una sola vez)..."
  mkdir -p lib
  # --retry: Maven Central a veces responde 429 (límite de peticiones) a los runners de GitHub;
  # curl reintenta 429 y 5xx respetando Retry-After.
  curl -fsSL --retry 5 --retry-delay 3 -o "$JAR.tmp" \
    "https://repo1.maven.org/maven2/org/junit/platform/junit-platform-console-standalone/$VERSION/junit-platform-console-standalone-$VERSION.jar"
  mv "$JAR.tmp" "$JAR"
fi
# Se comprueba siempre, también un JAR que ya estuviera en lib/: si alguien lo cambia, no se ejecuta.
if ! echo "$SHA256  $JAR" | sha256sum -c --quiet -; then
  echo "El JAR de JUnit no coincide con su hash sha256: se borra. Vuelve a lanzar ./test.sh." >&2
  rm -f "$JAR"
  exit 1
fi

rm -rf bin-test
javac -d bin-test -cp "$JAR" $(find src test -name '*.java')
java -jar "$JAR" execute --class-path bin-test --scan-class-path --details=tree
