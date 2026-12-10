#!/usr/bin/env bash
# Package the repo, upload it to the dev bucket, and (re)start the stack on the host through SSM.
# Needs: AWS CLI v2 signed in to the account, terraform outputs available, and infra/aws/dev.env filled in.
set -euo pipefail
cd "$(dirname "$0")"
ENV_FILE=dev.env
[[ -f $ENV_FILE ]] || { echo "Create infra/aws/$ENV_FILE from dev.env.example first"; exit 1; }
BUCKET=$(terraform output -raw bucket)
INSTANCE=$(terraform output -raw instance_id)
REGION=$(grep -E "^region" terraform.tfvars 2>/dev/null | cut -d\" -f2)
REGION=${REGION:-ap-south-1}
TAG=$(date +%Y%m%d-%H%M%S)
BUNDLE=/tmp/medbench-$TAG.tgz

(cd ../.. && tar --exclude=node_modules --exclude=dist --exclude=.git --exclude='*.db' --exclude=.terraform \
  --exclude='*.tfstate*' --exclude='__pycache__' --exclude='model/*.joblib' -czf "$BUNDLE" .)
aws s3 cp "$BUNDLE" "s3://$BUCKET/deploy/medbench-$TAG.tgz" --region "$REGION"
aws s3 cp "$ENV_FILE" "s3://$BUCKET/deploy/dev.env" --region "$REGION" --sse AES256

CMD=$(cat <<SH
set -e
cd /opt/medbench
aws s3 cp s3://$BUCKET/deploy/medbench-$TAG.tgz /tmp/b.tgz
find /opt/medbench -mindepth 1 -maxdepth 1 -exec rm -rf {} +
tar -xzf /tmp/b.tgz -C /opt/medbench
aws s3 cp s3://$BUCKET/deploy/dev.env /opt/medbench/.env && chmod 600 /opt/medbench/.env
docker compose --env-file .env -f docker-compose.yml -f infra/aws/docker-compose.aws.yml up -d --build --remove-orphans
docker image prune -f
SH
)
ID=$(aws ssm send-command --region "$REGION" --instance-ids "$INSTANCE" --document-name AWS-RunShellScript \
  --comment "medbench deploy $TAG" --parameters "$(python3 -c 'import json,sys;print(json.dumps({"commands":[sys.argv[1]]}))' "$CMD")" \
  --timeout-seconds 1800 --query Command.CommandId --output text)
echo "Deploy $TAG started (SSM command $ID). Following output..."
aws ssm wait command-executed --region "$REGION" --command-id "$ID" --instance-id "$INSTANCE" || true
aws ssm get-command-invocation --region "$REGION" --command-id "$ID" --instance-id "$INSTANCE" \
  --query '{Status:Status,Out:StandardOutputContent,Err:StandardErrorContent}' --output text
