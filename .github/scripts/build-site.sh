#!/usr/bin/env bash
# A test site of this pack, made from nothing, or started and checked again when it is there: Home Assistant's
# official Container image, pinned by digest, its /config in a volume of its own, onboarded through its own API (the
# owner from the environment: HA_ADMIN_USER, default admin, and HA_ADMIN_PASSWORD, required, never printed), its demo
# integration added through YAML (its config flow says not_implemented) and one restart, and checked: the demo's
# devices are there, and what a run left behind (a "Webship test …" helper, automation or notification) is gone.
#
#   bash .github/scripts/build-site.sh [2026.11|2026.5]     (or SITE=…)
set -euo pipefail
cd "$(dirname "$0")/../.."
SITE="${1:-${SITE:-2026.11}}"
case "${SITE}" in
  2026.11) IMAGE='ghcr.io/home-assistant/home-assistant:2026.11.3@sha256:24e541ddae5818bf8eb27898b9ba00d0c344a655aa5097e9e9bd4b19356be847' ; PORT=8550 ;;
  2026.5)  IMAGE='ghcr.io/home-assistant/home-assistant:2026.5.4@sha256:ceb1202133a5a036e8b03e20a10eb113186cc2f871968323c6fc6c3fc4205716' ; PORT=8551 ;;
  *) echo "No site ${SITE}: 2026.11 or 2026.5." ; exit 1 ;;
esac
NAME="home-assistant-steps-${SITE//./-}"
BASE="http://127.0.0.1:${PORT}"
[ -n "${HA_ADMIN_PASSWORD:-}" ] || { echo "HA_ADMIN_PASSWORD is not set: the site's owner takes it." ; exit 1 ; }

# Wait until an address of the site answers 200, for at most the seconds given.
answers() {
  local path="$1" seconds="$2" i code ;
  for i in $(seq 1 "$(( seconds * 2 ))") ; do
    code="$(curl -s -o /dev/null -w '%{http_code}' "${BASE}${path}" || true)" ;
    [ "${code}" = 200 ] && return 0 ;
    sleep 0.5 ;
  done
  echo "${BASE}${path} did not answer in ${seconds} s (last: ${code})." ;
  docker logs --tail 40 "${NAME}" ;
  return 1 ;
}

if docker inspect "${NAME}" > /dev/null 2>&1 ; then
  docker start "${NAME}" > /dev/null
  echo "Started ${NAME} again."
else
  docker run -d --name "${NAME}" -p "127.0.0.1:${PORT}:8123" -v "${NAME}-config:/config" -e TZ=Etc/UTC "${IMAGE}" > /dev/null
  VERSION="${IMAGE#*:}" ; echo "Started ${NAME} (Home Assistant ${VERSION%%@*}), its /config in the volume ${NAME}-config."
fi
# The app answers once its server is up (its manifest); the onboarding's own address is gone once it is done.
answers /manifest.json 300
node .github/scripts/first-run.js "${BASE}" onboard

# The demo integration: virtual devices of every kind (lights, switches, fans, covers, locks, climate, media players …).
if ! docker exec "${NAME}" grep -q '^demo:' /config/configuration.yaml ; then
  docker exec "${NAME}" sh -c 'printf "\n# The demo integration: virtual devices of every kind, for the tests of webship/home-assistant-steps.\ndemo:\n" >> /config/configuration.yaml'
  docker restart "${NAME}" > /dev/null
  echo "The demo integration is added; the site starts again."
fi
answers /auth/providers 300
node .github/scripts/first-run.js "${BASE}" ready
echo "The site is ready at ${BASE}."
