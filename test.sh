#!/usr/bin/env bash
# Compila juego + tests y los ejecuta con JUnit 5.
# JUnit solo se usa para los tests: el juego sigue sin dependencias.
set -euo pipefail
cd "$(dirname "$0")"

VERSION=1.11.3
JAR="lib/junit-platform-console-standalone-$VERSION.jar"
if [[ ! -f "$JAR" ]]; then
  echo "Descargando JUnit $VERSION (una sola vez)..."
  mkdir -p lib
  curl -fsSL -o "$JAR" \
    "https://repo1.maven.org/maven2/org/junit/platform/junit-platform-console-standalone/$VERSION/junit-platform-console-standalone-$VERSION.jar"
fi

rm -rf bin-test
javac -d bin-test -cp "$JAR" $(find src test -name '*.java')
java -jar "$JAR" execute --class-path bin-test --scan-class-path --details=tree
