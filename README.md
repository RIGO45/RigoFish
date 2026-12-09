# RIGOFISH — Sistema de Gestión Operativa de Pesca Deportiva (Hotel Mar de Cortés)

Aplicación web full-stack desarrollada para la gestión operativa de huéspedes, reservaciones grupales, flota de embarcaciones, capitanes y control reglamentario de capturas (límite máximo de **120 kg** por pasajero) del **Hotel Mar de Cortés** en Ensenada, Baja California.

## Integrante

**Rigoberto Benitez Aguilar**

## Tecnologías y Dependencias

- **Frontend:**
  - HTML5 semántico, CSS3 (`css/styles.css`, `css/dashboard.css`) y JavaScript ES6+ (`fetch` API).
  - **Tailwind CSS (CDN):** Diseño responsivo móvil/escritorio, sistema de grillas, tarjetas KPI, tablas y modales.
  - **Lucide Icons (CDN):** Iconografía de navegación, formularios y acciones operativas.
- **Backend:**
  - **PHP >= 8.0** con extensiones `mysqli`, `curl` y `json` (declaradas en `composer.json`).
  - Arquitectura modular con Front Controller REST (`/api`), controladores por recurso, middleware de sesión/CSRF y caché local para consultas a **Open-Meteo Marine API**.
- **Base de Datos:**
  - **MariaDB / MySQL** con motor transaccional **InnoDB**, cotejamiento `utf8mb4_unicode_ci` y sentencias preparadas (`mysqli`).

## Estructura del Proyecto

```text
RigoFish/
├── .htaccess                    # Bloquea acceso directo a views/, php/, sql/ y .env
├── .env.example                 # Ejemplo de configuración de entorno sin secretos
├── .gitignore                   # Excluye .env y archivos locales del repositorio
├── composer.json                # Declaración de versión de PHP y extensiones requeridas
├── index.html                   # Vista pública de inicio de sesión
├── registro.html                # Vista de registro de usuarios
├── dashboard.php                # Punto de entrada protegido (valida sesión antes de servir la vista)
├── API_CONTRACT.md              # Contrato de la API REST y explicación de concurrencia
├── PRUEBAS.md                   # Registro de casos de prueba y evidencias móvil/escritorio
├── README.md                    # Documentación general del proyecto
├── views/
│   └── dashboard.html           # Plantilla interna del dashboard operativo
├── css/
│   ├── styles.css               # Estilos de login y registro
│   └── dashboard.css            # Estilos personalizados, barras de progreso y reglas RBAC
├── js/
│   ├── script.js                # Autenticación de inicio de sesión
│   ├── registro.js              # Registro de usuarios y validación de roles
│   └── dashboard.js             # Consumo de API REST, interceptor CSRF y vistas dinámicas
├── php/
│   ├── config.php               # Lectura de .env y conexión a MariaDB
│   └── auth.php                 # Sesiones (HttpOnly, SameSite, Secure), CSRF y control de roles
├── api/
│   ├── index.php                # Enrutador principal de la API REST (/api/*)
│   ├── helpers/
│   │   └── http.php             # Respuestas JSON estandarizadas y códigos HTTP
│   └── controllers/
│       ├── AuthController.php
│       ├── ClientesController.php
│       ├── GruposController.php
│       ├── EmbarcacionesController.php
│       ├── CapitanesController.php
│       ├── CapturasController.php
│       └── DashboardController.php
└── sql/
    ├── MODELO_RELACIONAL.md     # Diagrama ER y diccionario de tablas
    ├── BD.sql             # Script de creación de BD y datos de demostración
```

## Pasos para Instalar y Arrancar en una Instalación Nueva

1. **Requisitos previos:** Instalar **XAMPP**, **Laragon**, **WAMP** o **LAMP** con **PHP 8.0+** (extensiones `mysqli` y `curl` activas), **MariaDB/MySQL** y Apache con `mod_rewrite` habilitado.
2. **Copiar archivos:** Colocar la carpeta `RigoFish` dentro de la carpeta pública del servidor web (por ejemplo `C:\xampp\htdocs\RigoFish` o `/var/www/html/RigoFish`).
3. **Configurar variables de entorno (sin secretos en el repositorio):**
   - Duplicar `.env.example` y renombrarlo a `.env`.
   - Editar `.env` con las credenciales locales de MariaDB:
     ```env
     DB_HOST=localhost
     DB_USER=root
     DB_PASS=
     DB_NAME=rigofish2
     ```
4. **Ejecutar el script de base de datos (`sql/database.sql`):**
   - **Opción A (phpMyAdmin):** Abrir `http://localhost/phpmyadmin`, ir a la pestaña **Importar**, seleccionar `sql/BD.sql` y ejecutar.
   - **Opción B (Terminal):**
     ```bash
     mysql -u root -p < sql/BD.sql
     ```
5. **Iniciar servicios y acceder:**
   - Encender Apache y MariaDB.
   - Entrar a la URL de acceso: **`http://localhost/RigoFish/index.html`**.

## Cuentas de Prueba y Comprobación de Funcionamiento

| Rol | Usuario | Contraseña | Qué comprobar tras iniciar sesión |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin` | `1234` | Acceso a las 6 vistas, creación/edición/baja de clientes y grupos, asignación de capitanes/pasajeros y registro de capturas hasta 120 kg. |
| **Consultor** | `con` | `1234` | Visualización de estadísticas y tablas en **modo solo lectura** (los formularios y botones de edición/eliminación permanecen ocultos y la API rechaza escrituras con `403`). |
| **Capitán** | `Rigobeto` | `1234` | Acceso restringido únicamente a su embarcación (`Sushi Bar`), sus pasajeros asignados (con teléfono oculto como `Confidencial`) y sus propias capturas. |