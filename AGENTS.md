# RigoFish - AGENTS.md

## Stack
- **Frontend**: HTML/CSS/JS (sin paso de construcción, sin `npm install`)
- **Backend**: PHP 8.5, endpoints REST que devuelven JSON
- **Base de datos**: MariaDB 11.8 (ver `.lerd.yaml`)
- **Servidor**: LERD (entorno Linux); `.php-version` = 8.5, `.node-version` = 22 (Node listado pero no se usa)

## Estructura del proyecto
```
RigoFish/
├── index.html           # Página de login (punto de entrada)
├── registro.html        # Página de registro de usuarios
├── dashboard.html       # Panel principal (se abre tras iniciar sesión)
├── css/                 # styles.css, dashboard.css
├── js/                  # script.js (login), registro.js (registro), dashboard.js (lógica del dashboard)
├── php/                 # Endpoints API REST (respuestas JSON)
│   ├── config.php       # Conexión a BD: host=lerd-mariadb-11-8, user=root, pass=lerd, db=rigofish2
│   ├── login.php        # POST login (verificación de contraseña en texto plano)
│   ├── registro.php     # POST registro de usuario
│   ├── embarcaciones.php, clientes.php, capitanes.php, capturas.php  # Endpoints GET de listados
│   ├── registrar_captura.php, actualizar_estado_embarcacion.php        # Endpoints POST de escritura
│   ├── clima_openmeteo.php   # GET clima marino vía Open-Meteo (fetch desde servidor)
│   ├── dashboard_stats.php   # GET estadísticas del dashboard
│   ├── especies.php, capturas_clientes.php                             # Endpoints GET de referencia
├── sql/
│   └── database.sql     # Crea la base de datos `proyecto_login` y todas las tablas
└── README.md
```

## Instalación
1. Colocar la carpeta `RigoFish` en el directorio raíz del servidor web (XAMPP `htdocs` o raíz web de LERD)
2. Iniciar Apache + MariaDB
3. Importar `sql/database.sql` en MariaDB (crea `proyecto_login`)
4. Abrir `http://localhost/RigoFish/index.html`
5. Usuario de prueba: `admin` / `1234`

## Convenciones clave
- Todos los endpoints de API PHP devuelven JSON con campo `exito: true/false`
- Todos los endpoints requieren `require_once 'config.php'` para la conexión a la base de datos
- Credenciales de la BD están hardcodeadas en `php/config.php` (host `lerd-mariadb-11-8`, usuario `root`, contraseña `lerd`, base de datos `rigofish2`)
- Las contraseñas se almacenan en texto plano (proyecto educativo, no es seguro para producción)
- No hay autenticación basada en sesiones; el login abre `dashboard.html` mediante `window.open('_blank')` — los navegadores pueden bloquear ventanas emergentes
- `registrar_captura.php` inserta primero en `pescado` (porque `id_pescado` es NOT NULL en `resultado_pesca`), luego inserta en `resultado_pesca`
- Navegación del sidebar del dashboard: Dashboard → Clientes → Embarcaciones → Capitanes → Capturas

## Puntos de atención (gotchas)
- El endpoint de clima (`clima_openmeteo.php`) llama a dos APIs externas; si el servidor no tiene salida a internet, los datos climáticos no estarán disponibles
- Los bloqueadores de ventanas emergentes del navegador pueden impedir que `dashboard.html` se abra tras el login
- `registrar_captura.php` requiere `id_pescado` (NOT NULL), así que primero inserta en la tabla `pescado` para obtener un ID
- No hay suite de pruebas, paso de construcción ni linting; los cambios se ven al refrescar
- El usuario/anfitrión de MariaDB puede ser diferente fuera de LERD (por ejemplo, XAMPP usa `localhost`/contraseña vacía)
