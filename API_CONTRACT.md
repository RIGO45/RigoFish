# Contrato de la API REST y Control de Concurrencia — RIGOFISH

- **Base URL:** `/api`
- **Formato de intercambio:** `application/json; charset=UTF-8`
- **Autenticación:** Sesión PHP mediante cookies (`PHPSESSID`). Roles soportados: `admin`, `consultor`, `capitan`.

## 1. Códigos de Estado HTTP

| Código | Significado | Uso en RIGOFISH |
| :--- | :--- | :--- |
| `200 OK` | Operación exitosa con cuerpo | Consultas (`GET`), actualizaciones (`PUT`/`PATCH`), login y bajas lógicas. |
| `201 Created` | Recurso creado exitosamente | Alta de usuario, cliente, grupo y captura (`POST`). |
| `204 No Content` | Operación exitosa sin cuerpo | Eliminación física de cliente sin historial, grupo o captura (`DELETE`). |
| `400 Bad Request` | Entrada inválida | Campos obligatorios vacíos, teléfono distinto a 10 dígitos, peso `<= 0`, fechas incoherentes. |
| `401 Unauthorized` | No autenticado | Petición a recurso protegido sin sesión iniciada. |
| `403 Forbidden` | Sin permisos | Usuario con rol `consultor` o `capitan` intentando ejecutar operaciones reservadas a `admin`. |
| `404 Not Found` | Recurso inexistente | El `id` de cliente, grupo, embarcación, capitán o captura no existe. |
| `409 Conflict` | Conflicto de regla de negocio | Teléfono/usuario duplicado, cupo de grupo agotado, doble asignación de capitán/pasajero, o exceso del límite de **120 kg**. |

---

## 2. Endpoints por Recurso

### 2.1 Autenticación (`/api/auth`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Público | Inicia sesión y guarda `usuario_id`, `usuario`, `rol` e `id_capitan` en sesión. |
| `POST` | `/api/auth/registro` | Público (`admin` requiere sesión `admin`) | Registra un nuevo usuario (`201`). |
| `POST` | `/api/auth/logout` | Autenticado | Destruye la sesión activa (`200`). |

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
  "id_capitan": null
}