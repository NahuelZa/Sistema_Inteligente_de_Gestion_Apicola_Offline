# TRABAJO FINAL INTEGRADOR

# 🐝 Ziumeñ: Sistema Inteligente de Gestión Apícola Offline-First

## 📝 Descripción del Proyecto

**Ziumeñ** es una Aplicación Web Progresiva (PWA) diseñada específicamente para apicultores que necesitan llevar un control operativo, sanitario y productivo de sus colmenares directamente en el campo. El proyecto resuelve la falta crítica de conectividad en zonas rurales mediante una arquitectura *Offline-First* nativa.

A diferencia de los registros tradicionales en papel que se deterioran o pierden, o de las aplicaciones convencionales que dependen de conexión continua, **Ziumeñ** permite registrar inspecciones, altas de colmenas y traslados de forma inmediata en el dispositivo. La información se persiste localmente en IndexedDB y se sincroniza automáticamente con la nube (Cloud Firestore) cuando el dispositivo recupera señal de red.

---

## 🎯 Características Principales

*   **Gestión de Apiarios**: Visualización clara del inventario de terrenos con su ubicación y el conteo de colmenas activas calculado en tiempo real. (El mapa con coordenadas GPS está **POR REALIZAR**.)
*   **Arquitectura Offline-First**: Registro de inspecciones y traslados en el campo 100% sin internet utilizando bases de datos locales y UUIDs para evitar conflictos de sincronización.
*   **Identificación por Códigos QR**: Escaneo rápido de la colmena mediante la cámara del teléfono para abrir instantáneamente su historial médico y productivo. (**POR REALIZAR**)
*   **Propiedad de Datos y Seguridad**: Cada apiario, colmena, inspección y traslado está asociado a un `userId`. Las consultas cliente y las reglas de seguridad en servidor (`firestore.rules`) garantizan el aislamiento multi-tenant estricto de los datos y coordenadas geográficas de cada apicultor.
*   **Historial de traslados**: Registro inmutable (*Append-Only*) de traslados para rastrear cuándo y por qué una colmena fue trasladada de un apiario a otro.
* **Estandarización del Dominio**: Se adopta formalmente la terminología **Apiario** (descartando "lote"), **Colmena**,  **Inspección** y  **Traslado**.
* **Inspecciones Manos Libres**: Interfaz optimizada con botones de gran tamaño e integración de dictado por voz (Speech-to-Text) para operar cómodamente usando guantes de protección. (**POR REALIZAR)**
* **Política de sincronización y conflictos:** Se formaliza el supuesto de que cada apicultor opera con un único dispositivo móvil principal durante su jornada en campo. La estrategia de resolución de conflictos es *Last-Write-Wins* (LWW) gestionada a nivel de documento por Cloud Firestore en base al timestamp del servidor al reconectar. Los IDs se generan mediante UUID v4 / Firestore Auto-ID antes de guardar para evitar colisiones de clave primaria.
* **Baja lógica (Soft-Delete):** No se eliminan documentos físicamente de Firestore. Las inspecciones se anulan con motivo, y los apiarios y colmenas se marcan como inactivos/inactivas, preservando la trazabilidad histórica y evitando registros huérfanos.

---

## 🛠️ Stack Tecnológico

El stack seleccionado minimiza el riesgo de desarrollo, elimina discrepancias de mapeo relacional y aprovecha la persistencia local nativa del estándar Web:

*   **Frontend**: [Lit 3](https://lit.dev/) (Web Components reactivos y ligeros) + [TypeScript](https://www.typescriptlang.org/) + [Vite](https://vitejs.dev/).
*   **Diseño & UI**: [Web Awesome](https://www.webawesome.com/) (Componentes accesibles).
*   **Persistencia Local y Sincronización**: [Firebase Firestore Web SDK v12](https://firebase.google.com/docs/firestore) con `persistentLocalCache` y `persistentMultipleTabManager` sobre **IndexedDB**.
*   **Autenticación**: Firebase Auth para identificación y aislamiento por `userId`.

---

## 🔒 Seguridad y Aislamiento

La seguridad y la confidencialidad de los datos de cada apicultor se garantizan en dos capas complementarias:

### 1. Reglas en Servidor (`firestore.rules`)
- **Aislamiento por usuario:** Cada documento en `apiarios`, `colmenas`, `inspecciones` y `historial_traslados` exige coincidencia estricta entre el campo `userId` y `request.auth.uid`.
- **Referencias válidas:** Una colmena debe referenciar un apiario del mismo usuario; una inspección, una colmena del mismo usuario; y un traslado, una colmena y apiarios de origen/destino del mismo usuario.
- **Baja lógica protegida:** El borrado físico está denegado en `apiarios`, `colmenas` e `inspecciones`; la anulación de una inspección solo se admite una vez y no modifica sus datos sanitarios históricos.
- **Inmutabilidad de traslados:** La colección `historial_traslados` opera bajo el patrón *Append-Only*, rechazando mutaciones (`update`) o eliminaciones (`delete`).
- **Bloqueo por defecto:** Cualquier colección o ruta no declarada explícitamente tiene denegado el acceso tanto de lectura como de escritura (`allow read, write: if false;`).

### 2. Validación en Capa de Servicios (`FirestoreService.ts`)
- **Inyección obligatoria de identidad:** Los métodos de persistencia inyectan y sobrescriben obligatoriamente el `userId` obtenido de `authService.getCurrentUserId()`.
- **Precondiciones de sesión activa:** Cualquier operación es rechazada antes de interactuar con la base de datos si no existe una sesión autenticada válida.

### 🧪 Ejecución de Pruebas de Seguridad
```bash
# Ejecutar suite de pruebas unitarias cliente
npm test

# Ejecutar suite de reglas de seguridad con el emulador local de Firestore
npm run test:rules
```

---

### 🔄 Flujo de Sincronización Offline-First

```text
[ Interfaz de Usuario (Lit Components) ]
                   │
                   ▼
[ Controladores & Servicios (FirestoreService's) ]
                   │
                   ▼
┌──────────────────────────────────────────────────────────────────┐
│              Firebase Firestore SDK (IndexedDB Cache)             │
│   - Persistencia local inmediata con UUID local                 │
│   - Detección de conectividad (Online / Offline)                 │
│   - Cola de mutaciones pendientes (hasPendingWrites)             │
└──────────────────┬───────────────────────────────────────────────┘
                   │
         ¿Conexión disponible?
        ├── NO ──> Operación confirmada localmente en IndexedDB
        └── SÍ ──> Sincronización automática/manual ──> [ Cloud Firestore ]
```

---

## 📊 Diagrama de Entidad-Relación (DER)

```mermaid
erDiagram
    USUARIOS ||--o{ APIARIOS : "posee"
    USUARIOS ||--o{ COLMENAS : "gestiona"
    USUARIOS ||--o{ INSPECCIONES : "registra"
    APIARIOS ||--o{ COLMENAS : "contiene"
    COLMENAS ||--o{ INSPECCIONES : "recibe"
    COLMENAS ||--o{ HISTORIAL_TRASLADOS : "registra"

    USUARIOS {
        string uid PK
        string email
        string displayName
        string contraseña
    }

    APIARIOS {
        string id PK
        string userId FK
        string nombre
        string ubicacion
        string notas
        string estado
        string createdAtLocal
    }

    COLMENAS {
        string id PK
        string userId FK
        string apiarioId FK
        string numeroColmena
        string fechaAlta
        string estado
        string notas
        string createdAtLocal
    }

    INSPECCIONES {
        string id PK
        string userId FK
        string colmenaId FK
        string apiarioId FK
        string fecha
        string poblacion
        boolean reinaVista
        boolean tienePostura
        string estadoSanitario
        string enfermedadesDetectadas
        string notas
        boolean anulada
        string motivoAnulacion
        string anuladaAt
        string createdAtLocal
    }

    HISTORIAL_TRASLADOS {
        string id PK
        string userId FK
        string colmenaId FK
        string apiarioOrigenId FK
        string apiarioDestinoId FK
        string fecha
        string motivo
        string createdAtLocal
        string numeroColmena
        string notas
    }
```

---

## 🗂️ Estructura del Proyecto

```text
.
├── docs/                       # Documentación, revisiones y planes
├── public/                     # Iconos y recursos de la PWA
├── src/
│   ├── assets/                 # Recursos gráficos
│   ├── config/                 # Configuración de Firebase
│   ├── constants/              # Constantes y secciones de la aplicación
│   ├── controllers/            # Controladores de datos, sincronización y feedback
│   ├── models/                 # Modelos de apiarios, colmenas, inspecciones y traslados
│   ├── services/               # Servicios de Firestore, autenticación y entidades
│   ├── utils/                  # Navegación, fechas y persistencia offline
│   ├── views/
│   │   ├── apiario/            # Formulario de apiario
│   │   ├── colmena/            # Formularios de colmena y traslado
│   │   ├── components/         # Componentes compartidos
│   │   ├── inicio/             # Vista de inicio
│   │   ├── inspeccion/         # Formulario de inspección
│   │   ├── listado/components/ # Listados, tarjetas y estados
│   │   ├── login/              # Acceso y registro
│   │   ├── mas/                # Menú de funciones
│   │   └── router.ts           # Enrutamiento de vistas
│   ├── main.ts                 # Punto de entrada
│   └── style.css               # Estilos globales
├── tests/                      # Pruebas unitarias, de integración y Playwright
│   ├── playwright/             # Pruebas de extremo a extremo
│   ├── firestore-integration.test.ts
│   ├── firestore-rules.test.ts
│   └── firestore-service.test.ts
├── index.html                  # Plantilla de la aplicación
├── README.md                   # Documentación principal
├── firestore.rules             # Reglas de seguridad de Firestore
├── firebase.json               # Configuración de Firebase y emuladores
├── package.json                # Scripts y dependencias
├── package-lock.json            # Versiones bloqueadas de dependencias
├── playwright.config.ts        # Configuración de pruebas E2E
├── tsconfig.json               # Configuración de TypeScript
├── vite.config.ts              # Configuración de Vite
├── vite.integration.config.ts  # Configuración de Vite para integración
└── vercel.json                 # Configuración de despliegue en Vercel
```
## ✅ Estado del proyecto

**Aplicación desplegada:** [Abrir el sistema](https://sistema-inteligente-de-gestion-apic.vercel.app/)

**Implementado:** registro e inicio de sesión, gestión de apiarios y colmenas (alta, baja lógica, búsqueda y filtros), inspecciones con anulación, traslados atómicos con historial, Inicio con indicadores (incluye colmenas en alerta), modo offline con sincronización automática y reglas de seguridad por usuario.

**En construcción (pantallas visibles con aviso):** Tareas, Calendario, Reportes, Producción, Reinas, Mapa, Escaneo de QR, Configuración, nota de voz y fotos en la inspección.

## 🧪 Pruebas y CI

La cobertura se ejecuta en workflows separados: `build.yml` compila la aplicación; `unit-tests.yml` ejecuta `npm test`; `rules.yml` ejecuta `npm run test:rules` y `npm run test:integration`; `e2e-tests.yml` ejecuta Playwright. Todos están configurados para `push` y `pull_request` a `main`.

```bash
npm run build                         # compilación de producción
npm test                              # unitarias
npm run test:rules                    # reglas de seguridad (emulador Firestore)
npm run test:integration              # integración (emulador Firestore)
npx playwright install chromium       # una sola vez
npx playwright test --project=chromium # extremo a extremo
```
---

## Evidencia de relevamiento con apicultores

* [Formulario de relevamiento a apicultores](https://docs.google.com/forms/d/1xMY1ZjX52rKhWwH8b3Tt5G8z5Sc_yGOnQt_I5-IQQs4/edit#responses)

![encuesta.png](encuesta.png)
---
## 👥 Integrantes del Equipo

*   **Nahuel Urciuolli Zabala** — GitHub: [@NahuelZa](https://github.com/NahuelZa)
*   **Luciano Joaquín Martínez** — GitHub: [@lucianomartinez27](https://github.com/lucianomartinez27)
*   **Santiago Rodriguez** — GitHub: [@Santi-R97](https://github.com/Santi-R97)
