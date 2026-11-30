# REDABI — Enterprise Frontend SPA (Angular 19 + RBAC & 2FA)

[![CI](https://github.com/JonPerAlv/PORTAFOLIO_REDABI_FRONT/actions/workflows/ci.yml/badge.svg)](https://github.com/JonPerAlv/PORTAFOLIO_REDABI_FRONT/actions/workflows/ci.yml)
![Angular 19](https://img.shields.io/badge/Angular-19.2-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![WCAG](https://img.shields.io/badge/Accessibility-WCAG%20Compliant-0A66C2)
![License](https://img.shields.io/badge/Edition-Sanitized%20Portfolio-2ea44f)

Enterprise Single-Page Application built with **Angular 19** and **Angular Material** for nationwide traceability and management of beneficiary registries, communities, producers, agricultural plots, vegetative monitoring, role-based access control (**RBAC + 2FA**), and institutional reporting.

> **Portfolio Note:** This repository is a **sanitized public snapshot** of a production enterprise application. Commit history is intentionally squashed, and all production endpoints, credentials, and third-party keys were replaced with example configuration files. Screenshots below come from a staging/QA environment with personal identifiers blurred.

---

## Screenshots

| Executive Dashboard | Interactive GIS Map (9,100+ Georeferenced Communities) |
| :---: | :---: |
| ![Executive Dashboard](docs/screenshots/01-executive-dashboard.png) | ![GIS Map](docs/screenshots/02-gis-communities-map.png) |

| National Analytics & Demographics | Operational Monitoring & Multi-Facet Filters |
| :---: | :---: |
| ![Analytics Dashboard](docs/screenshots/03-analytics-dashboard.png) | ![Operational Monitoring](docs/screenshots/04-operational-monitoring.png) |

---

## Frontend Architecture

```mermaid
flowchart TD
    Auth["MIG Identity Module<br/>(Login, 2FA, RBAC Matrix)"] --> Router["Angular Router + Dynamic Guards"]
    Router --> CoreOps["REDABI Operations<br/>(Producers, Communities, Plots, Dossiers)"]
    Router --> Admin["ADMIN Module<br/>(Users, Catalogs, Audit Log)"]
    Router --> JCF["JCF Module<br/>(Field Technicians & Tracking)"]
    CoreOps & Admin & JCF --> Services["REST Services & JWT Interceptor"]
    Services -->|HTTPS| API["REDABI Backend API (.NET 10)<br/>PORTAFOLIO_REDABI_BACK"]
```

---

## Tech Stack

- **Core:** Angular 19, TypeScript, RxJS
- **UI & Accessibility:** Angular Material, Bootstrap, responsive layout following WCAG accessibility guidelines
- **Data Visualization & GIS:** Interactive charts, geospatial mapping, and tabular/PDF report exports
- **Security:** JWT authentication, two-factor authentication (2FA), route guards, and dynamic module/operation permission matrix

---

## Core Modules

- **MIG (Identity & Security):** Login, password recovery, 2FA setup, role management, pages, and granular RBAC permission matrix.
- **REDABI (Core Operations):** Executive dashboard, producer registration & validation, communities, plots, innovation modules, vegetative monitoring, digital dossiers, and institutional reports.
- **ADMIN:** User management, catalogs, announcements, notifications, and audit log.
- **JCF:** Operational follow-up and field technician management.

---

## Related Repositories

- **Backend (.NET 10 Web API):** [PORTAFOLIO_REDABI_BACK](https://github.com/JonPerAlv/PORTAFOLIO_REDABI_BACK)
- **GitHub Profile & Full Portfolio:** [JonPerAlv](https://github.com/JonPerAlv)

---

## Local Setup

### Prerequisites
- Node.js 20+ & npm
- Angular CLI (`npm install -g @angular/cli`)

### Steps
1. Install dependencies:
   ```bash
   npm ci
   ```
2. Configure `src/assets/config.json` (see `src/assets/config.example.json`) pointing to your local backend:
   ```json
   {
     "endpoint": "http://localhost:5154/api/",
     "googleAnalyticsId": ""
   }
   ```
3. Start the development server:
   ```bash
   npm start
   ```
   Open `http://localhost:4200`.

---

## Author

**Jonathan Peralta** — Senior Full-Stack .NET & Angular Engineer | Technical Project Lead  
[LinkedIn](https://www.linkedin.com/in/jonperalv) · [GitHub](https://github.com/JonPerAlv)
