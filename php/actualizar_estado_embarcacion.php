<?php
// Endpoint API REST para actualizar el estado de una embarcación
// Recibe id y estado por POST (JSON) y actualiza la base de datos

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=UTF-8");

// Manejar preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Solo permitir método POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Método no permitido. Usa POST.'
    ]);
    exit();
}

// Incluir configuración de la base de datos
require_once 'config.php';
require_once 'auth.php';
exigirAdmin();

// Leer los datos JSON enviados desde JavaScript
$datos = json_decode(file_get_contents("php://input"), true);

$id = isset($datos['id']) ? (int)$datos['id'] : 0;
$estado = isset($datos['estado']) ? trim($datos['estado']) : '';

// Validar que se enviaron los datos requeridos
if ($id <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'ID de embarcación no válido.'
    ]);
    $conexion->close();
    exit();
}

// Validar que el estado sea uno de los permitidos (valores del ENUM en minúsculas)
$estadosPermitidos = ['activa', 'inactiva', 'mantenimiento'];
if (!in_array($estado, $estadosPermitidos)) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Estado no válido. Use: activa, inactiva o mantenimiento.'
    ]);
    $conexion->close();
    exit();
}

// Actualizar el estado en la base de datos
$stmt = $conexion->prepare("UPDATE embarcacion SET estado = ? WHERE id = ?");
$stmt->bind_param("si", $estado, $id);

if ($stmt->execute()) {
    if ($stmt->affected_rows > 0) {
        echo json_encode([
            'exito' => true,
            'mensaje' => 'Estado actualizado correctamente.',
            'id' => $id,
            'estado' => $estado
        ]);
    } else {
        http_response_code(404);
        echo json_encode([
            'exito' => false,
            'mensaje' => 'Embarcación no encontrada.'
        ]);
    }
} else {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al actualizar: ' . $stmt->error
    ]);
}

$stmt->close();
$conexion->close();

?>
