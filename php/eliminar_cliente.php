<?php
// Endpoint API REST para eliminar un cliente existente
// Recibe id del cliente a eliminar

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

// Validar ID
if ($id <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'ID de cliente no válido.'
    ]);
    $conexion->close();
    exit();
}

// Verificar que el cliente exista
$stmtCheck = $conexion->prepare("SELECT id FROM pasajero WHERE id = ?");
$stmtCheck->bind_param("i", $id);
$stmtCheck->execute();
$resultCheck = $stmtCheck->get_result();

if ($resultCheck->num_rows === 0) {
    http_response_code(404);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Cliente no encontrado.'
    ]);
    $stmtCheck->close();
    $conexion->close();
    exit();
}
$stmtCheck->close();

// Eliminar el cliente
$stmt = $conexion->prepare("DELETE FROM pasajero WHERE id = ?");
$stmt->bind_param("i", $id);

if ($stmt->execute()) {
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Cliente eliminado correctamente.',
        'id' => $id
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al eliminar el cliente: ' . $stmt->error
    ]);
}

$stmt->close();
$conexion->close();

?>