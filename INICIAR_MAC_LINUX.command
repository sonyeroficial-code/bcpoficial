#!/usr/bin/env sh
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "No se encontró Node.js. Instálalo desde https://nodejs.org"
  exit 1
fi

echo "Abre en tu navegador: http://127.0.0.1:8080/user"
node servidor.js
