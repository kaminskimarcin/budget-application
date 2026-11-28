#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-budget-companions}"
ZONE="${ZONE:-europe-central2-a}"
SERVICE="${SERVICE:-budget-api}"
DB_VM="${DB_VM:-budget-db-1}"
PREFIX="${PREFIX:-budget}"
ALERT_EMAILS="${ALERT_EMAILS:?ALERT_EMAILS is required, e.g. ALERT_EMAILS=pm@example.com,dev@example.com}"

BUDGET_NAME="Budget Companions - limit miesieczny"
UPTIME_NAME="$PREFIX-health"
UPTIME_POLICY="Budget API - /health niedostepny"
ERRORS_POLICY="Budget API - bledy 5xx"
DASHBOARD_NAME="Budget Application - monitoring"
DIR="$(cd "$(dirname "$0")" && pwd)"

gcloud config set project "$PROJECT_ID"
gcloud services enable monitoring.googleapis.com logging.googleapis.com cloudbilling.googleapis.com billingbudgets.googleapis.com

LB_IP=$(gcloud compute addresses describe "$PREFIX-lb-ip" --global --format='value(address)')
DOMAIN="${DOMAIN:-${LB_IP//./-}.nip.io}"
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')

CHANNELS=()
IFS=',' read -ra EMAILS <<< "$ALERT_EMAILS"
for EMAIL in "${EMAILS[@]}"; do
  CHANNEL=$(gcloud beta monitoring channels list --format='value(name)' \
    --filter="type=email AND labels.email_address=$EMAIL" | head -n1)
  if [ -z "$CHANNEL" ]; then
    CHANNEL=$(gcloud beta monitoring channels create --type=email \
      --display-name="Budget alerts - $EMAIL" --channel-labels=email_address="$EMAIL" --format='value(name)')
  fi
  CHANNELS+=("$CHANNEL")
done
CHANNEL_LIST=$(IFS=,; echo "${CHANNELS[*]}")
CHANNEL_JSON=$(printf '%s\n' "${CHANNELS[@]}" | jq -R . | jq -s -c .)

if [ "${SKIP_BUDGET:-0}" != "1" ]; then
  BILLING_ACCOUNT=$(gcloud billing projects describe "$PROJECT_ID" --format='value(billingAccountName)')
  BILLING_ACCOUNT="${BILLING_ACCOUNT#billingAccounts/}"
  CURRENCY=$(gcloud billing accounts describe "$BILLING_ACCOUNT" --format='value(currencyCode)' 2>/dev/null || true)
  CURRENCY="${CURRENCY:-USD}"
  if [ "$CURRENCY" = "PLN" ]; then
    BUDGET_AMOUNT="${BUDGET_AMOUNT:-40}"
  else
    BUDGET_AMOUNT="${BUDGET_AMOUNT:-10}"
  fi

  for OLD in $(gcloud billing budgets list --billing-account="$BILLING_ACCOUNT" --billing-project="$PROJECT_ID" \
    --filter="displayName=\"$BUDGET_NAME\"" --format='value(name)'); do
    gcloud billing budgets delete "$OLD" --billing-project="$PROJECT_ID" --quiet
  done
  gcloud billing budgets create \
    --billing-account="$BILLING_ACCOUNT" \
    --billing-project="$PROJECT_ID" \
    --display-name="$BUDGET_NAME" \
    --budget-amount="${BUDGET_AMOUNT}${CURRENCY}" \
    --calendar-period=month \
    --filter-projects="projects/$PROJECT_ID" \
    --threshold-rule=percent=0.5 \
    --threshold-rule=percent=0.8 \
    --threshold-rule=percent=1.0 \
    --threshold-rule=percent=1.0,basis=forecasted-spend \
    --notifications-rule-monitoring-notification-channels="$CHANNEL_LIST"
fi

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role=roles/logging.logWriter --condition=None >/dev/null
gcloud compute instances add-metadata "$DB_VM" --zone="$ZONE" \
  --metadata-from-file=startup-script="$DIR/../backend/deploy/db-startup.sh"
gcloud compute ssh "$DB_VM" --zone="$ZONE" --tunnel-through-iap -- '
  sudo google_metadata_script_runner startup
  until sudo docker inspect -f "{{.State.Health.Status}}" budget-db 2>/dev/null | grep -q healthy; do sleep 5; done
  sudo docker inspect -f "{{.Name}} log-driver={{.HostConfig.LogConfig.Type}} health={{.State.Health.Status}}" budget-db
'

gcloud compute backend-services update "$PREFIX-api-backend" --global --enable-logging --logging-sample-rate=1.0

UPTIME_ID=$(gcloud monitoring uptime list-configs --filter="displayName=$UPTIME_NAME" --format='value(name)' | head -n1)
if [ -z "$UPTIME_ID" ]; then
  gcloud monitoring uptime create "$UPTIME_NAME" \
    --resource-type=uptime-url \
    --resource-labels=host="$DOMAIN",project_id="$PROJECT_ID" \
    --protocol=https --path=/health --port=443 \
    --period=5 --timeout=30 \
    --regions=europe,usa-iowa,usa-virginia \
    --status-codes=200 \
    --matcher-type=contains-string --matcher-content='"status":"UP"'
  UPTIME_ID=$(gcloud monitoring uptime list-configs --filter="displayName=$UPTIME_NAME" --format='value(name)' | head -n1)
fi
UPTIME_ID="${UPTIME_ID##*/}"

POLICY_FILE=$(mktemp)
for OLD in $(gcloud monitoring policies list --format='value(name)' \
  --filter="displayName=\"$UPTIME_POLICY\" OR displayName=\"$ERRORS_POLICY\""); do
  gcloud monitoring policies delete "$OLD" --quiet
done

cat > "$POLICY_FILE" <<JSON
{
  "displayName": "$UPTIME_POLICY",
  "combiner": "OR",
  "conditions": [{
    "displayName": "Uptime check $UPTIME_NAME nie przechodzi",
    "conditionThreshold": {
      "filter": "metric.type=\"monitoring.googleapis.com/uptime_check/check_passed\" AND resource.type=\"uptime_url\" AND metric.label.check_id=\"$UPTIME_ID\"",
      "aggregations": [{
        "alignmentPeriod": "1200s",
        "perSeriesAligner": "ALIGN_NEXT_OLDER",
        "crossSeriesReducer": "REDUCE_COUNT_FALSE",
        "groupByFields": ["resource.label.host"]
      }],
      "comparison": "COMPARISON_GT",
      "thresholdValue": 1,
      "duration": "300s",
      "trigger": {"count": 1}
    }
  }],
  "documentation": {"content": "https://$DOMAIN/health nie zwraca status UP. Sprawdz logi budget-api i VM $DB_VM.", "mimeType": "text/markdown"},
  "notificationChannels": $CHANNEL_JSON
}
JSON
gcloud monitoring policies create --policy-from-file="$POLICY_FILE"

cat > "$POLICY_FILE" <<JSON
{
  "displayName": "$ERRORS_POLICY",
  "combiner": "OR",
  "conditions": [{
    "displayName": "Ponad 5 odpowiedzi 5xx w 5 minut",
    "conditionThreshold": {
      "filter": "metric.type=\"run.googleapis.com/request_count\" AND resource.type=\"cloud_run_revision\" AND resource.label.service_name=\"$SERVICE\" AND metric.label.response_code_class=\"5xx\"",
      "aggregations": [{
        "alignmentPeriod": "300s",
        "perSeriesAligner": "ALIGN_DELTA",
        "crossSeriesReducer": "REDUCE_SUM"
      }],
      "comparison": "COMPARISON_GT",
      "thresholdValue": 5,
      "duration": "0s",
      "trigger": {"count": 1}
    }
  }],
  "notificationChannels": $CHANNEL_JSON
}
JSON
gcloud monitoring policies create --policy-from-file="$POLICY_FILE"
rm -f "$POLICY_FILE"

for OLD in $(gcloud monitoring dashboards list --filter="displayName=\"$DASHBOARD_NAME\"" --format='value(name)'); do
  gcloud monitoring dashboards delete "$OLD" --quiet
done
gcloud monitoring dashboards create --config-from-file="$DIR/monitoring/dashboard.json"

if [ "${SKIP_BUDGET:-0}" != "1" ]; then
  gcloud billing budgets list --billing-account="$BILLING_ACCOUNT" --billing-project="$PROJECT_ID" \
    --format='table(displayName, amount.specifiedAmount.units, amount.specifiedAmount.currencyCode, thresholdRules[].thresholdPercent.list(), thresholdRules[].spendBasis.list())'
fi
gcloud beta monitoring channels list --format='table(displayName, type, labels.email_address)'
gcloud monitoring uptime list-configs --format='table(displayName, monitoredResource.labels.host, httpCheck.path, period)'
gcloud monitoring policies list --format='table(displayName, enabled, notificationChannels.len():label=CHANNELS)'
printf '\nhttps://console.cloud.google.com/monitoring/dashboards?project=%s\n' "$PROJECT_ID"
curl -sS "https://$DOMAIN/health"
printf '\n'
