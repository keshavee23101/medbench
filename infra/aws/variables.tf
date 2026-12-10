variable "region" {
  description = "AWS region. ap-south-1 (Mumbai) keeps Indian health data in India."
  type        = string
  default     = "ap-south-1"
}
variable "env" {
  type    = string
  default = "dev"
}
variable "domain" {
  description = "Apex domain registered for the product."
  type        = string
  default     = "medbench.in"
}
variable "hostnames" {
  description = "Hostnames (under var.domain) that point at this dev server. Empty string = apex."
  type        = list(string)
  default     = ["dev"]
}
variable "create_hosted_zone" {
  description = "true: Terraform creates the Route 53 zone (then set the registrar's nameservers to the output). false: use an existing zone, or manage DNS at the registrar."
  type        = bool
  default     = true
}
variable "manage_dns" {
  description = "false if DNS stays at the registrar (add the A record by hand using the output IP)."
  type        = bool
  default     = true
}
variable "instance_type" {
  type    = string
  default = "t3.small"
}
variable "volume_gb" {
  type    = number
  default = 30
}
