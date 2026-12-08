<?php
// Endpoint API REST para actualizar los pasajeros asignados a una embarcación
// Recibe id, id_pasajero, id_pasajero2, id_pasajero3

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
$id_pasajero = isset($datos['id_pasajero']) && !empty($datos['id_pasajero']) ? (int)$datos['id_pasajero'] : null;
$id_pasajero2 = isset($datos['id_pasajero2']) && !empty($datos['id_pasajero2']) ? (int)$datos['id_pasajero2'] : null;
$id_pasajero3 = isset($datos['id_pasajero3']) && !empty($datos['id_pasajero3']) ? (int)$datos['id_pasajero3'] : null;

// Validar ID de embarcación
if ($id <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'ID de embarcación no válido.'
    ]);
    $conexion->close();
    exit();
}

// Verificar que la embarcación exista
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

// Verificar que los pasajeros existan (si se proporcionan)
if ($id_pasajero !== null) {
    $stmtP1 = $conexion->prepare("SELECT id FROM pasajero WHERE id = ?");
    $stmtP1->bind_param("i", $id_pasajero);
    $stmtP1->execute();
    if ($stmtP1->get_result()->num_rows === 0) {
        http_response_code(400);
        echo json_encode([
            'exito' => false,
            'mensaje' => 'El pasajero 1 no existe.'
        ]);
        $stmtP1->close();
        $stmtCheck->close();
        $conexion->close();
        exit();
    }
    $stmtP1->close();
}

if ($id_pasajero2 !== null) {
    $stmtP2 = $conexion->prepare("SELECT id FROM pasajero WHERE id = ?");
    $stmtP2->bind_param("i", $id_pasajero2);
    $stmtP2->execute();
    if ($stmtP2->get_result()->num_rows === 0) {
        http_response_code(400);
        echo json_encode([
            'exito' => false,
            'mensaje' => 'El pasajero 2 no existe.'
        ]);
        $stmtP2->close();
        $conexion->close();
        exit();
    }
    $stmtP2->close();
}

if ($id_pasajero3 !== null) {
    $stmtP3 = $conexion->prepare("SELECT id FROM pasajero WHERE id = ?");
    $stmtP3->bind_param("i", $id_pasajero3);
    $stmtP3->execute();
    if ($stmtP3->get_result()->num_rows === 0) {
        http_response_code(400);
        echo json_encode([
            'exito' => false,
            'mensaje' => 'El pasajero 3 no existe.'
        ]);
        $stmtP3->close();
        $conexion->close();
        exit();
    }
    $stmtP3->close();
}

// Verificar que no haya pasajeros duplicados
$pasajeros = array_filter([$id_pasajero, $id_pasajero2, $id_pasajero3]);
if (count($pasajeros) !== count(array_unique($pasajeros))) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'No se puede asignar el mismo pasajero dos veces.'
    ]);
    $conexion->close();
    exit();
}

// Verificar que ningún pasajero ya esté asignado a OTRA embarcación
foreach ($pasajeros as $pasajeroId) {
    $stmtOcupado = $conexion->prepare("SELECT id, nombre FROM embarcacion WHERE (id_pasajero = ? OR id_pasajero2 = ? OR id_pasajero3 = ?) AND id != ?");
    $stmtOcupado->bind_param("iiii", $pasajeroId, $pasajeroId, $pasajeroId, $id);
    $stmtOcupado->execute();
    $resultadoOcupado = $stmtOcupado->get_result();
    if ($resultadoOcupado->num_rows > 0) {
        $filaOcupada = $resultadoOcupado->fetch_assoc();
        http_response_code(400);
        echo json_encode([
            'exito' => false,
            'mensaje' => 'El pasajero ID #' . $pasajeroId . ' ya está asignado a la embarcación "' . $filaOcupada['nombre'] . '".'
        ]);
        $stmtOcupado->close();
        $conexion->close();
        exit();
    }
    $stmtOcupado->close();
}

// Actualizar los pasajeros de la embarcación
$stmt = $conexion->prepare("UPDATE embarcacion SET id_pasajero = ?, id_pasajero2 = ?, id_pasajero3 = ? WHERE id = ?");
$stmt->bind_param("iiii", $id_pasajero, $id_pasajero2, $id_pasajero3, $id);

if ($stmt->execute()) {
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Pasajeros de la embarcación actualizados correctamente.',
        'id' => $id
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al actualizar pasajeros: ' . $stmt->error
    ]);
}

$stmt->close();
$conexion->close();

?>