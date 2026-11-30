# REDABI — Frontend (Portfolio Edition)

Aplicación web empresarial SPA desarrollada en **Angular 19** y **Angular Material** para la gestión integral de padrones, comunidades, productores, parcelas, seguimiento técnico-vegetativo, control de accesos por roles (RBAC + 2FA) y reportes institucionales.

> **Nota de portafolio:** Esta es una versión sanitizada para demostración técnica. Las credenciales, endpoints productivos y claves de terceros han sido removidas y sustituidas por configuraciones de ejemplo.

## Stack Tecnológico

- **Framework:** Angular 19 + TypeScript
- **UI / Diseño:** Angular Material, Bootstrap, diseño responsivo con estándares de accesibilidad WCAG
- **Visualización y Reportes:** Gráficas interactivas, mapas/georreferenciación y exportación de reportes
- **Seguridad:** Autenticación JWT, verificación en dos pasos (2FA), guards de rutas y permisos dinámicos por módulo/operación

## Módulos Principales

- **MIG (Identidad y Seguridad):** Login, recuperación de contraseña, configuración 2FA, gestión de roles, páginas y matriz de permisos.
- **REDABI (Operación Central):** Dashboard general, registro y validación de productores, comunidades, parcelas, módulos de innovación, seguimiento vegetativo, expediente documental y reportes.
- **ADMIN:** Administración de usuarios, catálogos, avisos, notificaciones y bitácora de auditoría.
- **JCF:** Seguimiento operativo, bajas y gestión de becarios/técnicos.

## Configuración Local

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Copiar o ajustar `src/assets/config.json` (ver `src/assets/config.example.json`) apuntando a tu instancia local del backend:
   ```json
   {
     "endpoint": "http://localhost:5154/api/",
     "googleAnalyticsId": ""
   }
   ```
3. Ejecutar el servidor de desarrollo:
   ```bash
   npm start
   ```
   La aplicación estará disponible en `http://localhost:4200`.

## Repositorio Relacionado

- **Backend (.NET 10 Web API):** [PORTAFOLIO_REDABI_BACK](https://github.com/JonPerAlv/PORTAFOLIO_REDABI_BACK)