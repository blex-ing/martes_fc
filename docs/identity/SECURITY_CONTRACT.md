# Contrato de identidad — v1.1 (propuesta)

ALI-TIO-TECH©. Requisitos genéricos:
- RF-IAM-01: Keycloak
- RF-IAM-02: OIDC/OAuth2
- RF-IAM-03: PKCE S256
- RF-IAM-04: SSO autorizado
- RF-IAM-05: roles por app
- RF-IAM-06: MFA admin
- RF-IAM-07: validación backend
- RF-IAM-08: sin contraseñas propias
- RF-IAM-09: entornos separados
- RF-IAM-10: secretos seguros
- RF-IAM-11: auditoría
- RF-IAM-12: tests seguridad
- RF-IAM-13: backups/restore
- RF-IAM-14: rollback
- RF-IAM-15: código desacoplado
- RF-IAM-16: rutas públicas intactas
- RF-IAM-17: aislamiento
- RF-IAM-18: privacidad
- RF-IAM-19: prevención de regresiones de seguridad
- RF-IAM-20: trazabilidad de requisitos, issues, commits y pruebas

Sin secretos en frontend, tokens en memoria; validación backend y mínimo privilegio. No detallar infraestructura privada.

Resumen publicable del contrato corporativo v1.1; fuente de verdad bajo custodia corporativa. Revisar versión aprobada antes de implementar. Validar JWKS y rotación; BFF para operaciones sensibles; no guardar tokens en localStorage.
