<?php
// Endpoint API REST para obtener especies disponibles para capturar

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

// Consulta para obtener especies
$sql = "
    SELECT id, nombre
    FROM especie
    ORDER BY nombre ASC
";

$resultado = $conexion->query($sql);

if (!$resultado) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al consultar especies: ' . $conexion->error
    ]);
    $conexion->close();
    exit();
}

$especies = [];
while ($fila = $resultado->fetch_assoc()) {
    $especies[] = [
        'id' => $fila['id'],
        'nombre' => $fila['nombre']
    ];
}

echo json_encode([
    'exito' => true,
    'total' => count($especies),
    'especies' => $especies
]);

$resultado->free();
$conexion->close();

?>
