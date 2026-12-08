<?php
// Endpoint API REST para listar capitanes con su embarcación habitual
// Devuelve los registros de tabla capitan junto con la embarcación asignada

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

// Consulta a capitanes con JOIN para obtener la embarcación habitual
$sql = "
    SELECT
        c.id,
        c.nombres,
        c.apellido_p,
        c.apellido_m,
        c.telefono,
        c.vencimiento_cartilla,
        e.nombre AS embarcacion_nombre,
        e.estado AS embarcacion_estado
    FROM capitan c
    LEFT JOIN embarcacion e ON e.id_capitan = c.id
    ORDER BY c.id ASC
";

$resultado = $conexion->query($sql);

if (!$resultado) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al consultar capitanes: ' . $conexion->error
    ]);
    $conexion->close();
    exit();
}

$capitanes = [];
while ($fila = $resultado->fetch_assoc()) {
    // Nombre completo del capitán
    $nombreCompleto = trim($fila['nombres'] . ' ' . $fila['apellido_p'] . ' ' . $fila['apellido_m']);

    // Matrícula generada basada en el ID (formato MAT-BC-XXXX)
    $matricula = 'MAT-BC-' . str_pad($fila['id'], 4, '0', STR_PAD_LEFT);

    // Estado de la libreta de mar - basado solo en vencimiento_cartilla
    $fechaVencimiento = $fila['vencimiento_cartilla'] ?? null;
    $hoy = new DateTime();
    $mesDesdeAhora = (new DateTime())->modify('+30 days');

    if (!empty($fechaVencimiento)) {
        $fechaVenc = new DateTime($fechaVencimiento);
        $diasRestantes = $fechaVenc->diff($hoy)->days;

        if ($diasRestantes <= 30 && $diasRestantes >= 0) {
            // A menos de un mes para vencer - amarillo con advertencia
            $libretaEstado = '⚠️ Por vencer (' . date('M Y', strtotime($fechaVencimiento)) . ')';
            $libretaClase = 'libreta-por-vencer';
        } elseif ($diasRestantes < 0) {
            // Ya venció - rojo con tacha
            $libretaEstado = '❌ Vencida';
            $libretaClase = 'libreta-vencida';
        } else {
            // Vigente con más de un mes - verde con escudo
            $libretaEstado = '🛡️ Vigente (' . date('M Y', strtotime($fechaVencimiento)) . ')';
            $libretaClase = 'libreta-vigente';
        }
    } else {
        $libretaEstado = '⚠️ Sin registro';
        $libretaClase = 'libreta-sin-registro';
    }

    // Disponibilidad basada en el estado real de la embarcación asignada
    $estadoEmbarcacionDB = $fila['embarcacion_estado'] ?? null;

    if ($estadoEmbarcacionDB === 'activa') {
        $disponibilidad = 'Activo';
        $dispClase = 'estado-activo';
    } elseif ($estadoEmbarcacionDB === 'inactiva') {
        $disponibilidad = 'Inactivo';
        $dispClase = 'estado-inactivo';
    } elseif ($estadoEmbarcacionDB === 'mantenimiento') {
        $disponibilidad = 'Mantenimiento';
        $dispClase = 'estado-mantenimiento';
    } else {
        // Capitán sin embarcación asignada
        $disponibilidad = 'Sin embarcación';
        $dispClase = 'disponibilidad-sin-embarcacion';
    }

    $capitanes[] = [
        'id' => $fila['id'],
        'nombres' => $fila['nombres'],
        'apellido_p' => $fila['apellido_p'],
        'apellido_m' => $fila['apellido_m'],
        'nombre_completo' => $nombreCompleto,
        'matricula' => $matricula,
        'libreta_estado' => $libretaEstado,
        'libreta_clase' => $libretaClase,
        'embarcacion' => $fila['embarcacion_nombre'] ?? 'Sin asignar',
        'disponibilidad' => $disponibilidad,
        'disp_clase' => $dispClase,
        'telefono' => $fila['telefono'] ?? '-',
        'vencimiento_cartilla' => $fila['vencimiento_cartilla'] ?? null
    ];
}

echo json_encode([
    'exito' => true,
    'total' => count($capitanes),
    'capitanes' => $capitanes
]);

$resultado->free();
$conexion->close();

?>
