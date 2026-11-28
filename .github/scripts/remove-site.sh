#!/usr/bin/env bash
# Remove a test site of this pack: its container and its volume (the image stays).
#   bash .github/scripts/remove-site.sh [2026.11|2026.5]
set -u
SITE="${1:-${SITE:-2026.11}}"
NAME="home-assistant-steps-${SITE//./-}"
docker rm -f "${NAME}" > /dev/null 2>&1 && echo "Removed the container ${NAME}."
docker volume rm "${NAME}-config" > /dev/null 2>&1 && echo "Removed the volume ${NAME}-config."
exit 0
