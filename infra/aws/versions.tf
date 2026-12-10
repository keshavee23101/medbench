terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
  # After the first apply, move state to S3 so the team shares it:
  # backend "s3" { bucket = "medbench-tfstate-<account-id>" key = "dev/terraform.tfstate" region = "ap-south-1" }
}

provider "aws" {
  region = var.region
  default_tags { tags = { Project = "medbench", Environment = var.env } }
}
