# Modelo Relacional — Base de Datos `rigofish2` (MariaDB)

## Diagrama Entidad-Relación

![alt text](image.png)

## Diccionario de Tablas y Restricciones

1. **`grupo`**: Almacena reservaciones grupales (`id` PK, `cantidad` INT > 0, `fecha_llegada` DATE, `fecha_ida` DATE).
2. **`especie`**: Catálogo de especies marinas (`id` PK, `nombre` VARCHAR(100) UNIQUE).
3. **`capitan`**: Tripulación al mando (`id` PK, `nombres`, `apellido_p`, `apellido_m`, `telefono` CHAR(10) UNIQUE, `vencimiento_cartilla` DATE).
4. **`pasajero`**: Huéspedes/clientes (`id` PK, `nombres`, `apellido_p`, `apellido_m`, `telefono` CHAR(10) UNIQUE, `id_grupo` FK -> `grupo.id`, `estado` TINYINT(1) para baja lógica, `id_especie_favorita` FK -> `especie.id`).
5. **`embarcacion`**: Flota deportiva (`id` PK, `nombre`, `matricula` VARCHAR(50) UNIQUE, `estado` ENUM(`activa`,`inactiva`,`mantenimiento`), `id_capitan` UNIQUE FK -> `capitan.id`, `id_pasajero`, `id_pasajero2`, `id_pasajero3` UNIQUE FK -> `pasajero.id`).
6. **`pescado`**: Detalle de piezas por captura (`id` PK, `cantidad` INT, `id_especie` FK -> `especie.id`).
7. **`resultado_pesca`**: Historial de capturas (`id` PK, `fecha` DATE, `peso_kg` DECIMAL(6,2), `id_pescado` FK -> `pescado.id`, `id_embarcacion` FK -> `embarcacion.id`, `id_pasajero` FK -> `pasajero.id`). Índices en `fecha` e `id_pasajero` para acelerar el cálculo acumulado del límite de 120 kg.
8. **`usuarios`**: Cuentas de acceso (`id` PK, `usuario` VARCHAR(50) UNIQUE, `password` VARCHAR(255) con hash bcrypt, `rol` ENUM(`admin`,`consultor`,`capitan`), `id_capitan` FK -> `capitan.id`).