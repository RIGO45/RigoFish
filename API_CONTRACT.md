# Contrato de la API REST y Control de Concurrencia — RIGOFISH

- **Base URL:** `/api`
- **Formato de intercambio:** `application/json; charset=UTF-8`
- **Autenticación:** Sesión PHP mediante cookie (`PHPSESSID`, `HttpOnly`, `SameSite=Lax`, `Secure` bajo HTTPS).
- **Protección CSRF:** Todas las peticiones de escritura (`POST`, `PUT`, `PATCH`, `DELETE`) en rutas protegidas requieren el encabezado HTTP `X-CSRF-Token` obtenido al iniciar sesión o consultar `/api/auth/sesion`.
- **Roles soportados:**
  - `admin`: Acceso total de lectura y escritura sobre todos los recursos.
  - `consultor`: Acceso de solo lectura a métricas globales, catálogos e historiales.
  - `capitan`: Acceso restringido únicamente a su embarcación asignada, sus pasajeros (con datos de contacto enmascarados) y sus propias capturas.

---

## 1. Códigos de Estado HTTP

| Código | Significado | Uso en RIGOFISH |
| :--- | :--- | :--- |
| `200 OK` | Operación exitosa con cuerpo | Consultas (`GET`), actualizaciones (`PUT`/`PATCH`), login, logout y baja lógica de cliente con historial. |
| `201 Created` | Recurso creado exitosamente | Alta de usuario, cliente, grupo y captura (`POST`). |
| `204 No Content` | Operación exitosa sin cuerpo | Eliminación física de cliente sin historial, grupo sin pasajeros o captura (`DELETE`). |
| `400 Bad Request` | Entrada inválida | Campos obligatorios vacíos, teléfono distinto a 10 dígitos, peso/cantidad `<= 0`, formato de fecha inválido o fechas incoherentes. |
| `401 Unauthorized` | No autenticado | Petición a recurso protegido sin sesión iniciada o credenciales incorrectas en login. |
| `403 Forbidden` | Sin permisos / CSRF inválido | Rol `consultor` o `capitan` intentando escribir, `capitan` consultando recursos globales, o token `X-CSRF-Token` ausente/inválido. |
| `404 Not Found` | Recurso inexistente | El `id` de cliente, grupo, embarcación, capitán o captura no existe. |
| `405 Method Not Allowed` | Método no permitido | Verbo HTTP no soportado para el recurso solicitado. |
| `409 Conflict` | Conflicto de regla de negocio | Usuario/teléfono duplicado, cupo de grupo agotado, grupo con pasajeros al eliminar, capitán/pasajero ya asignado a otra embarcación, cliente inactivo o exceso del límite de **120 kg**. |
| `502 Bad Gateway` | Error de servicio externo | Falla al consultar la API meteorológica externa (Open-Meteo). |

---

## 2. Endpoints por Recurso

### 2.1 Autenticación (`/api/auth`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/sesion` | Autenticado | Verifica la sesión activa y devuelve datos del usuario y `csrf_token`. |
| `POST` | `/api/auth/login` | Público | Verifica contraseña con `password_verify()`, regenera ID de sesión y devuelve `csrf_token`. |
| `POST` | `/api/auth/registro` | Público (`consultor`) / `admin` (`admin`, `capitan`) | Registra un usuario nuevo con contraseña hasheada (`password_hash`). |
| `POST` | `/api/auth/logout` | Autenticado | Destruye la sesión en servidor y expira la cookie de sesión. |

**Ejemplo `POST /api/auth/login`:**
```json
// Entrada
{ "usuario": "admin", "password": "****" }

// Respuesta 200 OK
{
  "exito": true,
  "mensaje": "Inicio de sesión exitoso.",
  "usuario": "admin",
  "id": 1,
  "rol": "admin",
  "id_capitan": null,
  "csrf_token": "a1b2c3d4..."
}
```

**Ejemplo `GET /api/auth/sesion`:**
```json
// Respuesta 200 OK
{
  "exito": true,
  "autenticado": true,
  "usuario": "admin",
  "id": 1,
  "rol": "admin",
  "id_capitan": null,
  "csrf_token": "a1b2c3d4..."
}
```

---

### 2.2 Clientes / Huéspedes (`/api/clientes`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/clientes` | Autenticado (`capitan` solo ve los de su barco) | Lista clientes con filtros opcionales `?buscar=`, `?estado=1\|0`, `?grupo={id}`. |
| `POST` | `/api/clientes` | `admin` | Registra un cliente validando existencia y cupo del grupo. |
| `PUT` | `/api/clientes/{id}` | `admin` | Actualiza datos, grupo, estado y especie favorita del cliente. |
| `DELETE` | `/api/clientes/{id}` | `admin` | Desvincula de embarcaciones; aplica **baja lógica** (`200`) si tiene capturas o **baja física** (`204`) si no tiene historial. |

**Ejemplo `POST /api/clientes`:**
```json
// Entrada
{
  "nombres": "Carlos",
  "apellido_p": "Mendoza",
  "apellido_m": "Ruiz",
  "telefono": "6461234567",
  "id_grupo": 1,
  "estado": 1,
  "id_especie_favorita": 2
}

// Respuesta 201 Created
{
  "exito": true,
  "mensaje": "Cliente registrado correctamente.",
  "id": 12
}
```

**Ejemplo `DELETE /api/clientes/{id}` (con historial de capturas — Baja Lógica):**
```json
// Respuesta 200 OK
{
  "exito": true,
  "baja_logica": true,
  "mensaje": "El cliente tiene historial de capturas, por lo que fue desactivado (baja lógica).",
  "id": 12
}
```

---

### 2.3 Grupos (`/api/grupos`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/grupos` | `admin`, `consultor` | Lista todos los grupos y el conteo de pasajeros asignados. |
| `POST` | `/api/grupos` | `admin` | Crea un grupo (`cantidad > 0` y `fecha_ida >= fecha_llegada`). |
| `PUT` | `/api/grupos/{id}` | `admin` | Actualiza cupo y fechas de estancia del grupo. |
| `DELETE` | `/api/grupos/{id}` | `admin` | Elimina un grupo (`204`). Devuelve `409 Conflict` si tiene pasajeros asignados. |

**Ejemplo `POST /api/grupos`:**
```json
// Entrada
{
  "cantidad": 4,
  "fecha_llegada": "2026-12-08",
  "fecha_ida": "2026-12-12"
}

// Respuesta 201 Created
{
  "exito": true,
  "mensaje": "Grupo registrado correctamente.",
  "id": 5
}
```

---

### 2.4 Embarcaciones (`/api/embarcaciones`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/embarcaciones` | Autenticado (`capitan` solo ve su barco) | Lista embarcaciones con capitán, pasajeros (máx. 3) y peso acumulado. |
| `PATCH` | `/api/embarcaciones/{id}/estado` | `admin` | Cambia estado operativo (`activa`, `inactiva`, `mantenimiento`). |
| `PATCH` | `/api/embarcaciones/{id}/capitan` | `admin` | Asigna o libera un capitán (`id_capitan` o `null`). |
| `PUT` | `/api/embarcaciones/{id}/pasajeros` | `admin` | Asigna hasta 3 pasajeros activos (`id_pasajero`, `id_pasajero2`, `id_pasajero3`). |

**Ejemplo `PUT /api/embarcaciones/{id}/pasajeros`:**
```json
// Entrada
{
  "id_pasajero": 1,
  "id_pasajero2": 2,
  "id_pasajero3": null
}

// Respuesta 200 OK
{
  "exito": true,
  "mensaje": "Pasajeros actualizados correctamente.",
  "id": 1
}
```

---

### 2.5 Capitanes (`/api/capitanes`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/capitanes` | Autenticado | Lista capitanes y calcula vigencia de Libreta de Mar (`?fecha_referencia=YYYY-MM-DD`). |
| `PUT` | `/api/capitanes/{id}` | `admin` | Actualiza datos personales, teléfono único y fecha de vencimiento de cartilla. |

**Ejemplo `PUT /api/capitanes/{id}`:**
```json
// Entrada
{
  "nombres": "Roberto",
  "apellido_p": "Salgado",
  "apellido_m": "Pérez",
  "telefono": "6469876543",
  "vencimiento_cartilla": "2027-06-30"
}

// Respuesta 200 OK
{
  "exito": true,
  "mensaje": "Capitán actualizado correctamente.",
  "id": 1
}
```

---

### 2.6 Control de Capturas (`/api/capturas`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/capturas` | Autenticado (`capitan` solo ve las de su barco) | Lista historial de capturas ordenado por fecha descendente. |
| `POST` | `/api/capturas` | `admin` | Registra captura verificando cliente activo y tope acumulado de **120 kg**. |
| `PUT` | `/api/capturas/{id}` | `admin` | Edita especie, peso, cantidad, fecha o pasajero recalculando el límite de **120 kg**. |
| `DELETE` | `/api/capturas/{id}` | `admin` | Elimina el registro de captura y su detalle en `pescado` (`204 No Content`). |

**Ejemplo `POST /api/capturas`:**
```json
// Entrada
{
  "id_pasajero": 1,
  "id_especie": 3,
  "peso_kg": 18.5,
  "cantidad": 2,
  "fecha": "2026-12-08"
}

// Respuesta 201 Created
{
  "exito": true,
  "mensaje": "Captura registrada correctamente.",
  "id": 24,
  "peso_acumulado_nuevo": 63.5
}

// Error 409 Conflict (excede 120 kg)
{
  "exito": false,
  "mensaje": "Límite reglamentario excedido (120 kg). Acumulado: 110 kg. Disponible: 10 kg."
}
```

---

### 2.7 Catálogos y Dashboard (`/api/especies`, `/api/dashboard`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/especies` | Autenticado | Devuelve catálogo de especies disponibles. |
| `GET` | `/api/dashboard/stats` | `admin`, `consultor` | Devuelve los 8 indicadores operativos calculados desde MariaDB. |
| `GET` | `/api/dashboard/clima` | Autenticado | Consulta oleaje, viento y temperatura del agua vía Open-Meteo (con caché de 15 min). |

---

## 3. Control de Concurrencia e Integridad Transaccional

Para impedir condiciones de carrera (race conditions) cuando dos operadores realizan solicitudes simultáneas, el backend utiliza tablas transaccionales **InnoDB** en MariaDB combinando transacciones explícitas (`BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK`) con **bloqueos pesimistas a nivel de fila (`SELECT ... FOR UPDATE`)**:

1. **Tope reglamentario de 120 kg por pasajero (`CapturasController::crear` y `actualizar`):**
   - Al registrar o editar una captura, se abre una transacción y se bloquea la fila del cliente con `SELECT id, estado FROM pasajero WHERE id = ? FOR UPDATE`.
   - Cualquier petición concurrente para el mismo pasajero queda en espera hasta que la primera transacción confirme (`COMMIT`) o aborte (`ROLLBACK`).
   - Dentro del mismo bloqueo se suma `COALESCE(SUM(peso_kg), 0)` de `resultado_pesca` y se valida `(acumulado + peso_kg) <= 120.0`. Si supera el límite, se revierte la transacción y se devuelve `409 Conflict`.

2. **Cupo máximo por grupo (`ClientesController::crear` y `actualizar`):**
   - Se bloquea el registro del grupo destino con `SELECT id, cantidad FROM grupo WHERE id = ? FOR UPDATE`.
   - Se cuentan los pasajeros activos actuales (`estado = 1`) dentro de la misma transacción; si `inscritos >= cantidad`, se lanza excepción y se responde `409 Conflict`, impidiendo sobrepasar el cupo del grupo ante altas o reasignaciones simultáneas.

3. **Asignación exclusiva de capitán y pasajeros en embarcaciones (`EmbarcacionesController::actualizarCapitan` y `actualizarPasajeros`):**
   - Ambas operaciones ejecutan `SELECT ... FROM embarcacion FOR UPDATE` al inicio de la transacción para serializar modificaciones concurrentes sobre la flota.
   - Se verifica que el capitán no esté asignado a ninguna otra embarcación y que los pasajeros (máximo 3 por lancha, sin repetidos) estén activos (`estado = 1`) y libres en el resto de la flota antes de ejecutar el `UPDATE`. En caso de colisión, se revierte (`ROLLBACK`) y se devuelve `409 Conflict`.

4. **Integridad en bajas y eliminaciones (`ClientesController::eliminar` y `CapturasController::eliminar`):**
   - Las eliminaciones bloquean primero el registro objetivo con `FOR UPDATE`. En clientes, se desasigna automáticamente de `embarcacion` y se evalúa la existencia de registros en `resultado_pesca`: si existen capturas previas se aplica baja lógica (`estado = 0`, `200 OK`); de lo contrario se elimina físicamente (`204 No Content`).