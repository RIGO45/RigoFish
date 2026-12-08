<?php
// Endpoint API REST para actualizar el capitán asignado a una embarcación
// Recibe id e id_capitan por POST (JSON) y actualiza la base de datos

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
$idCapitan = isset($datos['id_capitan']) && $datos['id_capitan'] !== '' && $datos['id_capitan'] !== null
    ? (int)$datos['id_capitan']
    : null;

// Validar que se envió el ID de embarcación
if ($id <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'ID de embarcación no válido.'
    ]);
    $conexion->close();
    exit();
}

// Verificar que la embarcación existe
$stmtCheck = $conexion->prepare("SELECT id FROM embarcacion WHERE id = ?");
$stmtCheck->bind_param("i", $id);
$stmtCheck->execute();
$resultCheck = $stmtCheck->get_result();
if ($resultCheck->num_rows === 0) {
    http_response_code(404);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Embarcación no encontrada.'
    ]);
    $stmtCheck->close();
    $conexion->close();
    exit();
}
$stmtCheck->close();

// Si se proporciona un capitán, verificar que existe
if ($idCapitan !== null) {
    $stmtCap = $conexion->prepare("SELECT id FROM capitan WHERE id = ?");
    $stmtCap->bind_param("i", $idCapitan);
    $stmtCap->execute();
    $resultCap = $stmtCap->get_result();
    if ($resultCap->num_rows === 0) {
        http_response_code(400);
        echo json_encode([
            'exito' => false,
            'mensaje' => 'Capitán no válido.'
        ]);
        $stmtCap->close();
        $conexion->close();
        exit();
    }

    // Verificar que el capitán no esté ya asignado a otra embarcación distinta
    $stmtDup = $conexion->prepare("SELECT id FROM embarcacion WHERE id_capitan = ? AND id != ?");
    $stmtDup->bind_param("ii", $idCapitan, $id);
    $stmtDup->execute();
    $resultDup = $stmtDup->get_result();
    if ($resultDup->num_rows > 0) {
        $filaDup = $resultDup->fetch_assoc();
        http_response_code(400);
        echo json_encode([
            'exito' => false,
            'mensaje' => 'El capitán ya está asignado a otra embarcación.'
        ]);
        $stmtDup->close();
        $stmtCap->close();
        $conexion->close();
        exit();
    }
    $stmtDup->close();
    $stmtCap->close();
}

// Actualizar el capitán en la base de datos (NULL para quitar capitán)
$stmt = $conexion->prepare("UPDATE embarcacion SET id_capitan = ? WHERE id = ?");
$stmt->bind_param("ii", $idCapitan, $id);

if ($stmt->execute()) {
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Capitán actualizado correctamente.',
        'id' => $id,
        'id_capitan' => $idCapitan
    ]);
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
