#!/bin/sh
# Makes everything record.ts needs, away from your own work: a throwaway database
# with the sample school, and a built copy of the app for each way to run it.
#
#   HELP_APPS=/tmp/schoolio-help scripts/help/prepare.sh [self_host] [saas] [demo]
#
# Run it again after changing the app. See README.md here.
set -eu
cd "$(dirname "$0")/../.."
: "${HELP_APPS:?Set HELP_APPS to an empty folder outside the repo}"
container=${HELP_DB_CONTAINER:-schoolio_help_db}
port=${HELP_DB_PORT:-55439}
database="postgresql://schoolio:schoolio@localhost:$port/schoolio?schema=public"
mkdir -p "$HELP_APPS"

if ! docker inspect "$container" >/dev/null 2>&1; then
  docker run -d --name "$container" -e POSTGRES_USER=schoolio -e POSTGRES_PASSWORD=schoolio \
    -e POSTGRES_DB=schoolio -p "127.0.0.1:$port:5432" postgres:16-alpine >/dev/null
  until docker exec "$container" pg_isready -q -h 127.0.0.1 -U schoolio; do sleep 1; done
  export DATABASE_URL="$database"
  npx prisma migrate deploy
  export FAKE_NOW="${FAKE_NOW:-2026-11-17T09:10:00+07:00}"
  node --require ./scripts/help/fake-date.cjs --import tsx prisma/seed.ts
fi
docker start "$container" >/dev/null

for mode in "${@:-self_host}"; do
  app="$HELP_APPS/$mode"
  rsync -a --delete --exclude /node_modules --exclude /.next --exclude /.git --exclude /.claude \
    --exclude /prototypes --exclude '/.env*' --exclude /public/help ./ "$app/"
  # A clone on macOS, so it takes no space.
  [ -d "$app/node_modules" ] || cp -Rc node_modules "$app/node_modules" 2>/dev/null || cp -R node_modules "$app/node_modules"
  cat > "$app/.env" <<ENV
APP_MODE=$([ "$mode" = self_host ] && echo self_host || echo saas)
NEXT_PUBLIC_DEMO_MODE_ENABLED=$([ "$mode" = demo ] && echo true || echo false)
DATABASE_URL=$database
SESSION_SECRET=only-for-recording-help-0123456789
CSRF_COOKIE_SECURE=false
DEFAULT_USER_PASSWORD=SekolahBaru2026!
APP_BASE_URL=http://localhost:3290
DEMO_TEMPLATE_SCHOOL_CODE=SCH-ALHIKMAH
DEMO_SANDBOX_TTL_HOURS=24
ENV
  (cd "$app" && npx next build >build.log 2>&1) || { tail -30 "$app/build.log"; exit 1; }
  echo "$mode: siap"
done
