<?php
// Endpoint API REST para listar grupos (tabla grupo)
// Devuelve todos los grupos con cantidad de pasajeros asignados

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

// Consulta para obtener grupos con cantidad de pasajeros asignados
$sql = "
    SELECT
        g.id,
        g.cantidad,
        g.fecha_llegada,
        g.fecha_ida,
        COUNT(p.id) AS pasajeros_asignados
    FROM grupo g
    LEFT JOIN pasajero p ON p.id_grupo = g.id
    GROUP BY g.id, g.cantidad, g.fecha_llegada, g.fecha_ida
    ORDER BY g.fecha_llegada DESC, g.id DESC
";

$resultado = $conexion->query($sql);

if (!$resultado) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al consultar grupos: ' . $conexion->error
    ]);
    $conexion->close();
    exit();
}

$grupos = [];
while ($fila = $resultado->fetch_assoc()) {
    $grupos[] = [
        'id' => (int)$fila['id'],
        'cantidad' => (int)$fila['cantidad'],
        'fecha_llegada' => $fila['fecha_llegada'],
        'fecha_ida' => $fila['fecha_ida'],
        'pasajeros_asignados' => (int)$fila['pasajeros_asignados']
    ];
}

echo json_encode([
    'exito' => true,
    'total' => count($grupos),
    'grupos' => $grupos
]);

$resultado->free();
$conexion->close();

?>
