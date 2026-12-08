<?php
// Endpoint API REST para editar una captura existente
// Recibe id, id_pasajero, id_especie, peso_kg, cantidad y fecha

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
$idPasajero = isset($datos['id_pasajero']) ? (int)$datos['id_pasajero'] : 0;
$idEspecie = isset($datos['id_especie']) ? (int)$datos['id_especie'] : 0;
$pesoKg = isset($datos['peso_kg']) ? (float)$datos['peso_kg'] : 0;
$cantidad = isset($datos['cantidad']) ? (int)$datos['cantidad'] : 1;
$fecha = isset($datos['fecha']) && !empty($datos['fecha']) ? $datos['fecha'] : date('Y-m-d');

// Validar datos requeridos
if ($id <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'ID de captura inválido.'
    ]);
    $conexion->close();
    exit();
}

if ($idPasajero <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Debe seleccionar un cliente.'
    ]);
    $conexion->close();
    exit();
}

if ($idEspecie <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Debe seleccionar una especie.'
    ]);
    $conexion->close();
    exit();
}

if ($pesoKg <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'El peso debe ser mayor a 0.'
    ]);
    $conexion->close();
    exit();
}

if ($cantidad <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'La cantidad debe ser mayor a 0.'
    ]);
    $conexion->close();
    exit();
}

// Verificar que la captura exista y obtener su id_pescado actual
$stmtCheck = $conexion->prepare("SELECT id_pescado, id_pasajero FROM resultado_pesca WHERE id = ?");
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
$idPescadoActual = $captura['id_pescado'];
$stmtCheck->close();

// Verificar que el pasajero exista
$stmtPasajero = $conexion->prepare("SELECT id FROM pasajero WHERE id = ?");
$stmtPasajero->bind_param("i", $idPasajero);
$stmtPasajero->execute();
$resultPasajero = $stmtPasajero->get_result();

if ($resultPasajero->num_rows === 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'El cliente seleccionado no existe.'
    ]);
    $stmtPasajero->close();
    $conexion->close();
    exit();
}
$stmtPasajero->close();

// Verificar que la especie exista
$stmtEspecie = $conexion->prepare("SELECT id FROM especie WHERE id = ?");
$stmtEspecie->bind_param("i", $idEspecie);
$stmtEspecie->execute();
$resultEspecie = $stmtEspecie->get_result();

if ($resultEspecie->num_rows === 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'La especie seleccionada no existe.'
    ]);
    $stmtEspecie->close();
    $conexion->close();
    exit();
}
$stmtEspecie->close();

// Paso 1: Actualizar la tabla pescado (cantidad e id_especie)
$stmtPescado = $conexion->prepare("UPDATE pescado SET cantidad = ?, id_especie = ? WHERE id = ?");
$stmtPescado->bind_param("iii", $cantidad, $idEspecie, $idPescadoActual);

if (!$stmtPescado->execute()) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al actualizar pescado: ' . $stmtPescado->error
    ]);
    $stmtPescado->close();
    $conexion->close();
    exit();
}
$stmtPescado->close();

// Paso 2: Actualizar resultado_pesca (fecha, peso_kg, id_pasajero)
$stmt = $conexion->prepare("UPDATE resultado_pesca SET fecha = ?, peso_kg = ?, id_pasajero = ? WHERE id = ?");
$stmt->bind_param("sdii", $fecha, $pesoKg, $idPasajero, $id);

if ($stmt->execute()) {
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Captura actualizada correctamente.',
        'id' => $id,
        'fecha' => $fecha,
        'peso_kg' => $pesoKg,
        'id_pasajero' => $idPasajero,
        'id_pescado' => $idPescadoActual
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al actualizar la captura: ' . $stmt->error
    ]);
}

$stmt->close();
$conexion->close();

?>
