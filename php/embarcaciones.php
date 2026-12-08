<?php
// Endpoint API REST para listar embarcaciones con pasajeros asignados
// Devuelve los registros de embarcacion junto con los nombres de los pasajeros

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=UTF-8");

// Manejar preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Solo permitir método GET
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Método no permitido. Usa GET.'
    ]);
    exit();
}

// Incluir configuración de la base de datos
require_once 'config.php';
require_once 'auth.php';
$usuarioActual = obtenerUsuarioActual();

$filtroCapitan = "";
if ($usuarioActual['rol'] === 'capitan') {
    $idCap = (int)$usuarioActual['id_capitan'];
    $filtroCapitan = " WHERE e.id_capitan = $idCap ";
}

// Consulta a embarcaciones con JOINs para obtener nombres de pasajeros y peso acumulado
$sql = "
    SELECT
        e.id,
        e.nombre,
        e.matricula,
        e.estado,
        e.id_capitan,
        e.id_pasajero,
        e.id_pasajero2,
        e.id_pasajero3,
        p1.nombres AS pasajero1_nombres,
        p1.apellido_p AS pasajero1_apellido_p,
        p1.apellido_m AS pasajero1_apellido_m,
        p2.nombres AS pasajero2_nombres,
        p2.apellido_p AS pasajero2_apellido_p,
        p2.apellido_m AS pasajero2_apellido_m,
        p3.nombres AS pasajero3_nombres,
        p3.apellido_p AS pasajero3_apellido_p,
        p3.apellido_m AS pasajero3_apellido_m,
        c.nombres AS capitan_nombres,
        c.apellido_p AS capitan_apellido_p,
        c.apellido_m AS capitan_apellido_m,
        COALESCE(SUM(rp.peso_kg), 0) AS peso_acumulado
    FROM embarcacion e
    LEFT JOIN pasajero p1 ON p1.id = e.id_pasajero
    LEFT JOIN pasajero p2 ON p2.id = e.id_pasajero2
    LEFT JOIN pasajero p3 ON p3.id = e.id_pasajero3
    LEFT JOIN capitan c ON c.id = e.id_capitan
    LEFT JOIN resultado_pesca rp ON rp.id_embarcacion = e.id
    $filtroCapitan
    GROUP BY e.id, e.nombre, e.matricula, e.estado, e.id_capitan, 
             p1.nombres, p1.apellido_p, p1.apellido_m,
             p2.nombres, p2.apellido_p, p2.apellido_m,
             p3.nombres, p3.apellido_p, p3.apellido_m,
             c.nombres, c.apellido_p, c.apellido_m
    ORDER BY e.id ASC
";

$resultado = $conexion->query($sql);

if (!$resultado) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al consultar embarcaciones: ' . $conexion->error
    ]);
    $conexion->close();
    exit();
}

$embarcaciones = [];
while ($fila = $resultado->fetch_assoc()) {
    // Recopilar pasajeros asignados (los que tengan nombre)
    $pasajeros = [];
    
    if (!empty($fila['pasajero1_nombres'])) {
        $pasajeros[] = trim($fila['pasajero1_nombres'] . ' ' . $fila['pasajero1_apellido_p'] . ' ' . $fila['pasajero1_apellido_m']);
    }
    if (!empty($fila['pasajero2_nombres'])) {
        $pasajeros[] = trim($fila['pasajero2_nombres'] . ' ' . $fila['pasajero2_apellido_p'] . ' ' . $fila['pasajero2_apellido_m']);
    }
    if (!empty($fila['pasajero3_nombres'])) {
        $pasajeros[] = trim($fila['pasajero3_nombres'] . ' ' . $fila['pasajero3_apellido_p'] . ' ' . $fila['pasajero3_apellido_m']);
    }

    // Determinar capacidad máxima (por ahora usamos un valor por defecto de 3,
    // en un proyecto real esto vendría de un campo de la tabla embarcacion)
    $capacidadMaxima = 3;

    // Usar el estado real de la base de datos
    $estadoDB = $fila['estado'] ?? 'Disponible';

    // Construir nombre completo del capitán
    $capitanNombre = trim($fila['capitan_nombres'] . ' ' . $fila['capitan_apellido_p'] . ' ' . $fila['capitan_apellido_m']);
    $fila['capitan_nombre_completo'] = !empty($capitanNombre) ? $capitanNombre : 'Sin capitán';

    $fila['pasajeros_asignados'] = $pasajeros;
    $fila['total_pasajeros'] = count($pasajeros);
    $fila['capacidad_maxima'] = $capacidadMaxima;
    $fila['estado'] = $estadoDB;
    $fila['peso_acumulado'] = (float)($fila['peso_acumulado'] ?? 0);

    $embarcaciones[] = $fila;
}

echo json_encode([
    'exito' => true,
    'total' => count($embarcaciones),
    'embarcaciones' => $embarcaciones
]);

$resultado->free();
$conexion->close();

?>
