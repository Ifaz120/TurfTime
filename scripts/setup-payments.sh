#!/usr/bin/env bash
#
# Walks you through turning on online payment (SSLCommerz sandbox, ADR-0007).
# It saves the sandbox store id and password in server/.env and tells you what to set on Render.
# Nothing is sent anywhere. Re-run it any time; it replaces the values it wrote before.

set -euo pipefail

ENV_FILE="${ENV_FILE:-server/.env}"

set_env() { # set_env KEY VALUE: replace the line if there is one, otherwise append it
  local key="$1" value="$2"
  touch "$ENV_FILE"
  if grep -q "^${key}=" "$ENV_FILE"; then
    local tmp; tmp="$(mktemp)"
    grep -v "^${key}=" "$ENV_FILE" >"$tmp"
    cat "$tmp" >"$ENV_FILE"; rm -f "$tmp"
  fi
  printf '%s=%s\n' "$key" "$value" >>"$ENV_FILE"
}

cat <<'TEXT'

  Online payment setup (SSLCommerz sandbox)

  Step 1. In your browser, open https://developer.sslcommerz.com/registration/
          and create a free sandbox account. SSLCommerz emails you a sandbox
          Store ID and Store Password (the Store ID looks like "yourstore12345").
  Step 2. Paste them below. The password is not shown as you type.

TEXT

read -r -p "  Store ID: " STORE_ID
read -r -s -p "  Store Password: " STORE_PASSWORD; echo
[[ -n "$STORE_ID" && -n "$STORE_PASSWORD" ]] || { echo "  Both are needed. Nothing was saved."; exit 1; }

read -r -p "  Public address of your API [http://localhost:4000]: " API_URL
API_URL="${API_URL:-http://localhost:4000}"
API_URL="${API_URL%/}"

set_env SSLCOMMERZ_STORE_ID "$STORE_ID"
set_env SSLCOMMERZ_STORE_PASSWORD "$STORE_PASSWORD"
set_env API_PUBLIC_URL "$API_URL"

cat <<TEXT

  Saved to $ENV_FILE. Restart the server and "Pay now" appears on the booking form.

  For the live site, add the same three variables on Render (Environment tab):
    SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD, and
    API_PUBLIC_URL = your Render address, with no trailing slash.
  CLIENT_ORIGIN must be your site's address too: players are sent back there after paying.

  Testing: the gateway page accepts SSLCommerz's sandbox test cards and mobile wallets,
  listed in the sandbox section of developer.sslcommerz.com. Note: SSLCommerz can only
  call your API back (the IPN) when it is on a public address; on localhost the browser
  redirect still confirms the payment.

  Refunds are paid back by hand in the merchant panel (sandbox.sslcommerz.com/manage),
  then marked "refunded" in the TurfTime dashboard.

TEXT
