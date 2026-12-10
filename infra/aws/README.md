# AWS dev environment for medbench.in

One EC2 host (Ubuntu 24.04, t3.small, ap-south-1 Mumbai) running the Docker Compose stack.
**Caddy** in front gets and renews Let's Encrypt certificates automatically, so HTTPS works without ACM or a load balancer.
No SSH port is open; the host is managed through AWS Systems Manager. Estimated cost: about US$20–25/month
(t3.small + 30 GB gp3 + Elastic IP + Route 53 zone).

## What gets created (Terraform)
EC2 host + Elastic IP, security group (80/443 only), IAM role (SSM + its own bucket), encrypted private S3 bucket,
Route 53 hosted zone for medbench.in (optional) and an A record for `dev.medbench.in`.

## Steps
1. **AWS access** on your machine: install AWS CLI v2 and Terraform ≥ 1.6, then `aws configure sso` (or an IAM user
   with admin rights in the dev account). Check with `aws sts get-caller-identity`.
2. **Create the infrastructure**
   ```bash
   cd infra/aws
   cp terraform.tfvars.example terraform.tfvars     # adjust if needed
   terraform init && terraform apply
   ```
3. **Point the domain at AWS** (only if `create_hosted_zone = true`): at the registrar where medbench.in was bought,
   replace the nameservers with the four from `terraform output nameservers`. Propagation takes minutes to a few hours.
   Check: `dig +short dev.medbench.in` returns the `public_ip` output.
   If you prefer to keep DNS at the registrar: set `manage_dns = false` and add an A record `dev` → `public_ip` there.
4. **Configure and deploy**
   ```bash
   cp dev.env.example dev.env      # fill in secrets and ACME_EMAIL
   ./deploy.sh
   ```
   Caddy requests the certificate on first start once DNS resolves. Open https://dev.medbench.in.
5. **Shell on the host** when needed: `aws ssm start-session --target $(terraform output -raw instance_id)`
   then `cd /opt/medbench && sudo docker compose ps`.

## Going to production later
Add `""` and `"www"` to `hostnames` for medbench.in itself, or create a separate `prod` workspace. For production,
move to RDS Postgres, S3 instead of MinIO, an ALB + ACM certificate, ECS or two hosts, backups, and CloudWatch alarms.
