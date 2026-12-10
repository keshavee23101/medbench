output "public_ip" { value = aws_eip.host.public_ip }
output "instance_id" { value = aws_instance.host.id }
output "bucket" { value = aws_s3_bucket.data.bucket }
output "urls" { value = [for f in local.fqdns : "https://${f}"] }
output "nameservers" {
  description = "Set these four as the nameservers for medbench.in at your registrar (only when create_hosted_zone = true)."
  value       = var.manage_dns && var.create_hosted_zone ? aws_route53_zone.main[0].name_servers : []
}
