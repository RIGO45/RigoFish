<?php
// Endpoint API REST para eliminar una captura existente
// Recibe id de la captura a eliminar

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

if ($id <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'ID de captura inválido.'
    ]);
    $conexion->close();
    exit();
}

// Verificar que la captura exista y obtener su id_pescado
$stmtCheck = $conexion->prepare("SELECT id_pescado FROM resultado_pesca WHERE id = ?");
$stmtCheck->bind_param("i", $id);
$stmtCheck->execute();
$resultCheck = $stmtCheck->get_result();

if ($resultCheck->num_rows === 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'La captura no existe.'
    ]);
    $stmtCheck->close();
    $conexion->close();
    exit();
}

$captura = $resultCheck->fetch_assoc();
$idPescado = $captura['id_pescado'];
$stmtCheck->close();

// Paso 1: Eliminar de resultado_pesca
$stmt = $conexion->prepare("DELETE FROM resultado_pesca WHERE id = ?");
$stmt->bind_param("i", $id);

if (!$stmt->execute()) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al eliminar la captura: ' . $stmt->error
    ]);
    $stmt->close();
    $conexion->close();
    exit();
}
$stmt->close();

// Paso 2: Eliminar el registro de pescado asociado (para no dejar huérfanos)
if ($idPescado > 0) {
    $stmtPescado = $conexion->prepare("DELETE FROM pescado WHERE id = ?");
    $stmtPescado->bind_param("i", $idPescado);
    $stmtPescado->execute();
    $stmtPescado->close();
}

echo json_encode([
    'exito' => true,
    'mensaje' => 'Captura eliminada correctamente.',
    'id' => $id
]);

$conexion->close();

?>
