# NETEO · Estratos en AWS (cuenta JAPS 337227272524): S3 privado + CloudFront (OAC, HTTP/3, PriceClass_All por el edge de
# Santiago) + ACM + DNS en Cloudflare. NO aplicar sin autorización de Jean: terraform plan, revisar, y recién ahí apply.
# Token de Cloudflare solo por CLOUDFLARE_API_TOKEN (secreto japs-os/cloudflare), nunca en archivos.
terraform {
  required_version = ">= 1.6"
  required_providers {
    aws        = { source = "hashicorp/aws", version = "~> 6.0" }
    cloudflare = { source = "cloudflare/cloudflare", version = "~> 5.0" }
  }
  backend "s3" {
    bucket  = "japs-terraform-state-337227272524"
    key     = "neteo-estratos/terraform.tfstate"
    region  = "us-east-1"
    profile = "japs"
  }
}

variable "dominio" {
  type    = string
  default = "neteo.japs.ing" # decidido por Jean 06-12-2026
}
variable "cloudflare_zona_id" {
  type    = string
  default = "9b979c083711efbe304bf4cc7504e68d" # japs.ing (la misma que usa Tramo)
}
variable "whatif_origen" {
  type        = string
  default     = "" # p. ej. el host HTTPS del backend What If; vacío = sin /api (el visor usa el cliente simulado)
  description = "Host del backend What If. Solo si Jean decide exponerlo (tiene costo por corrida)."
}

provider "aws" {
  region  = "us-east-1"
  profile = "japs"
  default_tags {
    # Estándar JAPS-379. Iniciativa/Tipo los decide Jean (el proyecto es suyo, la cuenta es de JAPS).
    tags = { Iniciativa = "neteo-estratos", Tipo = "interno", Cliente = "JAPS", Proyecto = "hack-infra-futuro", Entorno = "produccion" }
  }
}
provider "cloudflare" {}

data "aws_caller_identity" "yo" {}
locals { cuenta = data.aws_caller_identity.yo.account_id }

resource "aws_s3_bucket" "sitio" { bucket = "japs-neteo-estratos-${local.cuenta}" }
resource "aws_s3_bucket_public_access_block" "sitio" {
  bucket                  = aws_s3_bucket.sitio.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
resource "aws_s3_bucket_ownership_controls" "sitio" {
  bucket = aws_s3_bucket.sitio.id
  rule { object_ownership = "BucketOwnerEnforced" }
}
resource "aws_s3_bucket_server_side_encryption_configuration" "sitio" {
  bucket = aws_s3_bucket.sitio.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
    bucket_key_enabled = true
  }
}

resource "aws_cloudfront_origin_access_control" "sitio" {
  name                              = "neteo-estratos"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# Solo s3:GetObject para esta distribución: sin s3:ListBucket, un objeto inexistente da 403 (no hay listado).
resource "aws_s3_bucket_policy" "sitio" {
  bucket = aws_s3_bucket.sitio.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "CloudFrontOAC"
      Effect    = "Allow"
      Principal = { Service = "cloudfront.amazonaws.com" }
      Action    = "s3:GetObject"
      Resource  = "${aws_s3_bucket.sitio.arn}/*"
      Condition = { StringEquals = { "AWS:SourceArn" = aws_cloudfront_distribution.sitio.arn } }
    }]
  })
}

data "aws_cloudfront_cache_policy" "optimizada" { name = "Managed-CachingOptimized" } # respeta Cache-Control de S3; gzip+br
data "aws_cloudfront_cache_policy" "sin_cache" { name = "Managed-CachingDisabled" }
data "aws_cloudfront_origin_request_policy" "todo_menos_host" { name = "Managed-AllViewerExceptHostHeader" }

# CSP en Report-Only la primera semana: el visor carga de muchos hosts (DISENO_DESPLIEGUE.md §7).
locals {
  conectar = join(" ", [
    "'self'", "https://api.cesium.com", "https://assets.ion.cesium.com", "https://tile.googleapis.com",
    "https://server.arcgisonline.com", "https://tiles.openfreemap.org", "https://s3.amazonaws.com",
    "https://gibs.earthdata.nasa.gov", "https://nominatim.openstreetmap.org", "https://cdn.jsdelivr.net",
    "https://santiago.publicbikesystem.net", "https://pelican-public.s3.amazonaws.com",
    "https://fonts.googleapis.com", "https://fonts.gstatic.com",
  ])
  csp = join("; ", [
    "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net blob:",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:", "connect-src ${local.conectar} blob: data:", "worker-src 'self' blob:",
    "frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'",
  ])
}
resource "aws_cloudfront_response_headers_policy" "seguridad" {
  name = "neteo-estratos-seguridad"
  security_headers_config {
    strict_transport_security {
      access_control_max_age_sec = 63072000
      include_subdomains         = false
      override                   = true
    }
    content_type_options { override = true }
    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin" # ion con "Allowed URLs" exige Referer: no usar no-referrer
      override        = true
    }
    frame_options {
      frame_option = "DENY"
      override     = true
    }
  }
  custom_headers_config {
    items {
      header   = "Content-Security-Policy-Report-Only"
      value    = local.csp
      override = true
    }
  }
}

resource "aws_acm_certificate" "dominio" {
  domain_name       = var.dominio
  validation_method = "DNS"
  lifecycle { create_before_destroy = true }
}
resource "cloudflare_dns_record" "validacion_acm" {
  for_each = { for d in aws_acm_certificate.dominio.domain_validation_options : d.domain_name => d }
  zone_id  = var.cloudflare_zona_id
  name     = trimsuffix(each.value.resource_record_name, ".")
  type     = "CNAME"
  content  = trimsuffix(each.value.resource_record_value, ".")
  ttl      = 300
  proxied  = false
  comment  = "neteo-estratos: validación ACM"
}
resource "aws_acm_certificate_validation" "dominio" {
  certificate_arn         = aws_acm_certificate.dominio.arn
  validation_record_fqdns = [for d in aws_acm_certificate.dominio.domain_validation_options : d.resource_record_name]
  depends_on              = [cloudflare_dns_record.validacion_acm]
}

resource "aws_cloudfront_distribution" "sitio" {
  enabled             = true
  comment             = "neteo-estratos"
  default_root_object = "index.html"
  price_class         = "PriceClass_All" # 100 y 200 NO incluyen Sudamérica: con 100 se sirve desde JFK (medido)
  http_version        = "http2and3"
  is_ipv6_enabled     = true
  aliases             = [var.dominio]

  origin {
    origin_id                = "s3"
    domain_name              = aws_s3_bucket.sitio.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.sitio.id
  }
  dynamic "origin" {
    for_each = var.whatif_origen == "" ? [] : [1]
    content {
      origin_id   = "whatif"
      domain_name = var.whatif_origen
      custom_origin_config {
        http_port              = 80
        https_port             = 443
        origin_protocol_policy = "https-only"
        origin_ssl_protocols   = ["TLSv1.2"]
        origin_read_timeout    = 60 # SSE de corridas
      }
    }
  }

  default_cache_behavior {
    target_origin_id           = "s3"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD", "OPTIONS"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.optimizada.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.seguridad.id
  }

  dynamic "ordered_cache_behavior" {
    for_each = var.whatif_origen == "" ? [] : [1]
    content {
      path_pattern             = "/api/*"
      target_origin_id         = "whatif"
      viewer_protocol_policy   = "https-only"
      allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
      cached_methods           = ["GET", "HEAD"]
      compress                 = false # SSE
      cache_policy_id          = data.aws_cloudfront_cache_policy.sin_cache.id
      origin_request_policy_id = data.aws_cloudfront_origin_request_policy.todo_menos_host.id
    }
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }
  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.dominio.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}

resource "cloudflare_dns_record" "dominio" {
  zone_id = var.cloudflare_zona_id
  name    = var.dominio
  type    = "CNAME"
  content = aws_cloudfront_distribution.sitio.domain_name
  ttl     = 300
  proxied = false # TLS y HTTP/3 los termina CloudFront
  comment = "neteo-estratos: CloudFront"
}

output "bucket" { value = aws_s3_bucket.sitio.id }
output "distribucion" { value = aws_cloudfront_distribution.sitio.id }
output "url" { value = "https://${var.dominio}" }
