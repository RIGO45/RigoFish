# Registro de Pruebas y Evidencia Responsiva — RIGOFISH

## 1. Registro de Casos de Prueba

| ID | Caso de Prueba | Datos Utilizados | Resultado Esperado | Resultado Obtenido | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-01** | Inicio de sesión exitoso (`POST /api/auth/login`) | `usuario`: `"admin"`, `password`: `"1234"` | HTTP `200 OK`, cookie `PHPSESSID` con `HttpOnly` y `SameSite=Lax`, entrega de `csrf_token` y redirección a `dashboard.php`. | HTTP `200 OK`, sesión iniciada y redirección correcta al panel operativo. | ✅ Aprobado |
| **CP-02** | Inicio de sesión con credenciales inválidas | `usuario`: `"admin"`, `password`: `"9999"` | HTTP `401 Unauthorized` y mensaje `"Credenciales inválidas."`. | HTTP `401 Unauthorized` con alerta visual de error en `index.html`. | ✅ Aprobado |
| **CP-03** | Protección de ruta interna sin sesión (`dashboard.php`) | Acceso directo a `http://localhost/RigoFish/dashboard.php` sin cookie de sesión | Redirección HTTP `302` inmediata hacia `index.html` antes de renderizar la vista. | El servidor redirige a `index.html` sin exponer el HTML del dashboard. | ✅ Aprobado |
| **CP-04** | Bloqueo de plantilla interna (`views/dashboard.html`) | Acceso directo a `http://localhost/RigoFish/views/dashboard.html` | HTTP `403 Forbidden` mediante regla en `.htaccess`. | Acceso denegado por Apache (`403 Forbidden`). | ✅ Aprobado |
| **CP-05** | Control de acceso por rol (`consultor`) y permisos en servidor | Sesión `consultor` enviando `POST /api/clientes` con `X-CSRF-Token` válido | UI oculta formularios; el servidor rechaza con HTTP `403 Forbidden`. | UI en solo lectura y API responde `403` (`Acceso denegado: solo administradores...`). | ✅ Aprobado |
| **CP-06** | Aislamiento de datos por propiedad (`capitan`) | Sesión `capitan1` (`id_capitan = 1`) consultando `GET /api/embarcaciones` y `GET /api/clientes` | Solo devuelve `Mar de Cortés I` y sus pasajeros con `telefono = "Confidencial"`. | Filtrado aplicado en SQL; teléfonos y grupos enmascarados correctamente. | ✅ Aprobado |
| **CP-07** | Validación de cupo máximo de grupo | Alta de 4.º cliente activo en Grupo #1 (capacidad `3`) vía `POST /api/clientes` | Transacción revertida y HTTP `409 Conflict` (`"El Grupo #1 ya alcanzó su cupo máximo (3 personas)."`). | HTTP `409 Conflict` sin insertar el registro excedente. | ✅ Aprobado |
| **CP-08** | Baja lógica vs. baja física de cliente | `DELETE /api/clientes/1` (con capturas previas) vs. `DELETE /api/clientes/5` (sin capturas) | ID 1 pasa a `estado = 0` (`200 OK`, `baja_logica: true`); ID 5 se elimina físicamente (`204 No Content`). | ID 1 desactivado conservando historial; ID 5 eliminado con respuesta `204`. | ✅ Aprobado |
| **CP-09** | Límite reglamentario de 120 kg por pasajero | `POST /api/capturas` con `peso_kg: 70.0` para pasajero #1 (acumulado previo: `54.5 kg`) | Suma `124.5 kg > 120 kg`; HTTP `409 Conflict` indicando disponible (`65.5 kg`). | HTTP `409 Conflict` y conservación del acumulado anterior (`54.5 kg`). | ✅ Aprobado |
| **CP-10** | Protección CSRF en operaciones de escritura | `DELETE /api/capturas/1` con sesión activa pero sin encabezado `X-CSRF-Token` | HTTP `403 Forbidden` (`"Token CSRF inválido o ausente."`). | Petición rechazada con HTTP `403 Forbidden`. | ✅ Aprobado |

---

## 2. Evidencia de Funcionamiento Responsivo

### 2.1 Vista en Escritorio (1366 × 768 px)
- **Inicio de sesión y Dashboard Operativo con KPIs y Clima Marino:**
  ![alt text](image-2.png)

### 2.2 Vista en Teléfono / Móvil (375 × 812 px — DevTools Responsive)
- **Menú lateral colapsable, tarjetas adaptadas a 1 columna y tablas con desplazamiento horizontal:**
  ![alt text](image-3.png)