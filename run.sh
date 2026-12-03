#!/usr/bin/env bash
# Compila y lanza Vortex Arena (JDK 21, sin dependencias externas).
set -euo pipefail
cd "$(dirname "$0")"
rm -rf bin
javac -d bin $(find src -name '*.java')
java -cp bin app.Main &
echo "Vortex Arena lanzado (PID $!)"
