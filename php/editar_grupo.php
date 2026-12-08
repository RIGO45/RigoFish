<?php
// Endpoint API REST para editar un grupo existente
// Recibe id, cantidad, fecha_llegada, fecha_ida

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
$cantidad = isset($datos['cantidad']) && !empty($datos['cantidad']) ? (int)$datos['cantidad'] : null;
$fechaLlegada = isset($datos['fecha_llegada']) && !empty($datos['fecha_llegada']) ? $datos['fecha_llegada'] : null;
$fechaIda = isset($datos['fecha_ida']) && !empty($datos['fecha_ida']) ? $datos['fecha_ida'] : null;

// Validar campos requeridos
if ($id <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'ID de grupo no válido.'
    ]);
    $conexion->close();
    exit();
}

if ($cantidad === null || $cantidad <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'La cantidad es requerida y debe ser mayor a 0.'
    ]);
    $conexion->close();
    exit();
}

if (!$fechaLlegada) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'La fecha de llegada es requerida.'
    ]);
    $conexion->close();
    exit();
}

if (!$fechaIda) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'La fecha de ida es requerida.'
    ]);
    $conexion->close();
    exit();
}

// Validar que fecha_ida sea mayor o igual a fecha_llegada
if ($fechaIda < $fechaLlegada) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'La fecha de ida no puede ser anterior a la fecha de llegada.'
    ]);
    $conexion->close();
    exit();
}

// Verificar que el grupo exista
$stmtCheck = $conexion->prepare("SELECT id FROM grupo WHERE id = ?");
$stmtCheck->bind_param("i", $id);
$stmtCheck->execute();
$resultCheck = $stmtCheck->get_result();

if ($resultCheck->num_rows === 0) {
    http_response_code(404);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Grupo no encontrado.'
    ]);
    $stmtCheck->close();
    $conexion->close();
    exit();
}
$stmtCheck->close();

// Actualizar el grupo
$stmt = $conexion->prepare("UPDATE grupo SET cantidad = ?, fecha_llegada = ?, fecha_ida = ? WHERE id = ?");
$stmt->bind_param("issi", $cantidad, $fechaLlegada, $fechaIda, $id);

if ($stmt->execute()) {
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Grupo actualizado correctamente.',
        'id' => $id
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al actualizar el grupo: ' . $stmt->error
    ]);
}

$stmt->close();
$conexion->close();

?>
