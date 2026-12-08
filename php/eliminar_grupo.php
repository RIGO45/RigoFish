<?php
// Endpoint API REST para eliminar un grupo existente
// Recibe id del grupo a eliminar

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
$input = file_get_contents("php://input");
$datos = json_decode($input, true);

// Si no se recibió JSON válido, intentar leer de _POST (fallback)
if ($datos === null && !empty($_POST)) {
    $datos = $_POST;
}

$id = isset($datos['id']) ? (int)$datos['id'] : 0;

// Depuración: log del ID recibido (para desarrollo)
error_log("Eliminar grupo - ID recibido: " . $id);

if ($id <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'ID de grupo no válido.'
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
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'El grupo no existe.'
    ]);
    $stmtCheck->close();
    $conexion->close();
    exit();
}
$stmtCheck->close();

// Verificar que no haya pasajeros asignados a este grupo
$stmtPasajeros = $conexion->prepare("SELECT COUNT(*) AS total FROM pasajero WHERE id_grupo = ?");
$stmtPasajeros->bind_param("i", $id);
$stmtPasajeros->execute();
$resultPasajeros = $stmtPasajeros->get_result();
$filaPasajeros = $resultPasajeros->fetch_assoc();

if ($filaPasajeros['total'] > 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'No se puede eliminar el grupo porque tiene ' . $filaPasajeros['total'] . ' pasajero(s) asignado(s). Asigne primero a otro grupo o elimine a los pasajeros.'
    ]);
    $stmtPasajeros->close();
    $conexion->close();
    exit();
}
$stmtPasajeros->close();

// Eliminar el grupo
$stmt = $conexion->prepare("DELETE FROM grupo WHERE id = ?");
$stmt->bind_param("i", $id);

if ($stmt->execute()) {
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Grupo eliminado correctamente.',
        'id' => $id
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al eliminar el grupo: ' . $stmt->error
    ]);
}

$stmt->close();
$conexion->close();

?>
