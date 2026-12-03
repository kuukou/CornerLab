#!/usr/bin/env bash
# Aplica a migração num banco limpo e roda os testes de acesso.
# Uso: PGHOST=... PGUSER=... PGPASSWORD=... PGDATABASE=... supabase/tests/run.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
psql -v ON_ERROR_STOP=1 -q -f "$here/bootstrap_roles.sql"
for f in "$here"/../migrations/*.sql; do
  psql -v ON_ERROR_STOP=1 -q -f "$f"
done
psql -v ON_ERROR_STOP=1 -q -f "$here/access_control.sql"
