# Proyecto Escolar - Login con PHP, MariaDB y API REST

Este es un proyecto escolar simple de programación web que incluye:
- HTML, CSS y JavaScript para el frontend
- PHP para el backend y la API REST
- MariaDB/MySQL como base de datos

## Estructura del proyecto

```
RigoFish/
├── index.html           # Página principal (login)
├── registro.html        # Página de registro de nuevos usuarios
├── dashboard.html       # Dashboard operativo (se abre tras login exitoso)
├── css/
│   ├── styles.css       # Estilos del login y registro
│   └── dashboard.css    # Estilos del dashboard
├── js/
│   ├── script.js        # Lógica JavaScript del login (fetch a la API)
│   └── registro.js      # Lógica JavaScript del registro (fetch a la API)
├── php/
│   ├── config.php       # Conexión a MariaDB
│   ├── login.php        # Endpoint API REST de login
│   └── registro.php     # Endpoint API REST de registro de usuarios
├── sql/
│   └── database.sql     # Script para crear BD y tabla de usuarios
└── README.md            # Este archivo
```

## Requisitos

- Servidor local con PHP y MariaDB (por ejemplo, XAMPP, WAMP, Laragon o LAMP)
- Navegador web

## Instalación

1. Coloca la carpeta `RigoFish` dentro del directorio de tu servidor web:
   - XAMPP: `C:/xampp/htdocs/RigoFish`
   - Linux (LAMP): `/var/www/html/RigoFish`

2. Inicia Apache y MariaDB desde tu panel de control.

3. Crea la base de datos:
   - Abre phpMyAdmin (http://localhost/phpmyadmin)
   - Importa el archivo `sql/database.sql`
   - O ejecuta el script manualmente en la consola de MariaDB

4. Abre el navegador y ve a:
   - http://localhost/RigoFish/index.html

## Usuario de prueba

Después de importar `database.sql`, puedes ingresar con:
- Usuario: `admin`
- Contraseña: `1234`

## Crear una cuenta nueva

Desde el login (`index.html`), haz clic en **"¿No tienes cuenta? Crear una aquí"** para ir a la página de registro. Allí podrás crear un usuario nuevo. El sistema verificará que el usuario no exista ya antes de guardarlo.

## Dashboard Operativo

Cuando el login es correcto, el sistema abre `dashboard.html` en una nueva pestaña (`window.open` con target `_blank`). El dashboard muestra:

- Barra lateral de navegación (Dashboard, Clientes, Embarcaciones, Capitanes, Control de Capturas)
- Tarjetas de estadísticas (Huéspedes Activos, Embarcaciones en Mar, Capitanes Disponibles, Captura Total del Día)
- Tabla de salidas programadas para hoy con cliente, habitación, embarcación, capitán y estado

**Nota:** El navegador puede bloquear la apertura de pestañas emergentes si no está precedida por una interacción del usuario. Asegúrate de permitir ventanas emergentes para `localhost` al probar.

## Notas importantes (proyecto escolar)

- Este ejemplo guarda las contraseñas en texto plano para ser simple y fácil de entender.
- En un proyecto real **NUNCA** guardes contraseñas en texto plano. Usa `password_hash()` en PHP para guardarlas y `password_verify()` para compararlas.
- Este proyecto está pensado para fines educativos y de aprendizaje.
