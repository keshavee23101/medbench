# MedBench dev environment: one EC2 host running the Docker Compose stack behind Caddy,
# which gets and renews Let's Encrypt TLS certificates automatically.
# Access is through AWS Systems Manager Session Manager: no SSH port is opened.

data "aws_caller_identity" "me" {}

data "aws_vpc" "default" { default = true }

data "aws_ssm_parameter" "ubuntu" {
  name = "/aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id"
}

locals {
  name  = "medbench-${var.env}"
  fqdns = [for h in var.hostnames : h == "" ? var.domain : "${h}.${var.domain}"]
}

# ---------- Storage: datasets/artifacts bucket and deploy bundles ----------
resource "aws_s3_bucket" "data" {
  bucket = "${local.name}-data-${data.aws_caller_identity.me.account_id}"
}
resource "aws_s3_bucket_public_access_block" "data" {
  bucket                  = aws_s3_bucket.data.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
resource "aws_s3_bucket_server_side_encryption_configuration" "data" {
  bucket = aws_s3_bucket.data.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}
resource "aws_s3_bucket_versioning" "data" {
  bucket = aws_s3_bucket.data.id
  versioning_configuration { status = "Enabled" }
}

# ---------- IAM: instance role (SSM + its own bucket only) ----------
resource "aws_iam_role" "host" {
  name = "${local.name}-host"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Principal = { Service = "ec2.amazonaws.com" }, Action = "sts:AssumeRole" }]
  })
}
resource "aws_iam_role_policy_attachment" "ssm" {
  role       = aws_iam_role.host.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}
resource "aws_iam_role_policy" "bucket" {
  name = "bucket-access"
  role = aws_iam_role.host.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["s3:ListBucket"], Resource = aws_s3_bucket.data.arn },
      { Effect = "Allow", Action = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], Resource = "${aws_s3_bucket.data.arn}/*" },
    ]
  })
}
resource "aws_iam_instance_profile" "host" {
  name = "${local.name}-host"
  role = aws_iam_role.host.name
}

# ---------- Network ----------
resource "aws_security_group" "web" {
  name        = "${local.name}-web"
  description = "HTTP/HTTPS in, everything out"
  vpc_id      = data.aws_vpc.default.id
  ingress {
    description = "HTTP (Let's Encrypt challenge + redirect)"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  ingress {
    description = "HTTPS"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# ---------- Host ----------
resource "aws_instance" "host" {
  ami                    = data.aws_ssm_parameter.ubuntu.value
  instance_type          = var.instance_type
  iam_instance_profile   = aws_iam_instance_profile.host.name
  vpc_security_group_ids = [aws_security_group.web.id]
  user_data              = file("${path.module}/user-data.sh")
  metadata_options { http_tokens = "required" }
  root_block_device {
    volume_size = var.volume_gb
    volume_type = "gp3"
    encrypted   = true
  }
  tags = { Name = local.name }
  lifecycle { ignore_changes = [ami, user_data] }
}

resource "aws_eip" "host" {
  instance = aws_instance.host.id
  domain   = "vpc"
  tags     = { Name = local.name }
}

# ---------- DNS ----------
resource "aws_route53_zone" "main" {
  count = var.manage_dns && var.create_hosted_zone ? 1 : 0
  name  = var.domain
}
data "aws_route53_zone" "existing" {
  count = var.manage_dns && !var.create_hosted_zone ? 1 : 0
  name  = var.domain
}
locals {
  zone_id = var.manage_dns ? (var.create_hosted_zone ? aws_route53_zone.main[0].zone_id : data.aws_route53_zone.existing[0].zone_id) : null
}
resource "aws_route53_record" "host" {
  for_each = var.manage_dns ? toset(local.fqdns) : toset([])
  zone_id  = local.zone_id
  name     = each.value
  type     = "A"
  ttl      = 300
  records  = [aws_eip.host.public_ip]
}
