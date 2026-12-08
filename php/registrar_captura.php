<?php
// Endpoint API REST para registrar una nueva captura
// Recibe id_pasajero, id_especie, peso_kg, fecha (opcional) e id_embarcacion (opcional)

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

$idPasajero = isset($datos['id_pasajero']) ? (int)$datos['id_pasajero'] : 0;
$idEspecie = isset($datos['id_especie']) ? (int)$datos['id_especie'] : 0;
$pesoKg = isset($datos['peso_kg']) ? (float)$datos['peso_kg'] : 0;
$cantidad = isset($datos['cantidad']) ? (int)$datos['cantidad'] : 1;
$fecha = isset($datos['fecha']) && !empty($datos['fecha']) ? $datos['fecha'] : date('Y-m-d');
$idEmbarcacion = isset($datos['id_embarcacion']) ? (int)$datos['id_embarcacion'] : null;

// Validar datos requeridos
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

// Verificar que el pasajero exista
$stmtCheck = $conexion->prepare("SELECT id FROM pasajero WHERE id = ?");
$stmtCheck->bind_param("i", $idPasajero);
$stmtCheck->execute();
$resultCheck = $stmtCheck->get_result();

if ($resultCheck->num_rows === 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'El cliente seleccionado no existe.'
    ]);
    $stmtCheck->close();
    $conexion->close();
    exit();
}
$stmtCheck->close();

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

// Si no se proporcionó embarcación, intentar obtenerla del pasajero
if ($idEmbarcacion === null) {
    $stmtEmb = $conexion->prepare("SELECT id FROM embarcacion WHERE id_pasajero = ? LIMIT 1");
    $stmtEmb->bind_param("i", $idPasajero);
    $stmtEmb->execute();
    $resultEmb = $stmtEmb->get_result();
    
    if ($resultEmb->num_rows > 0) {
        $filaEmb = $resultEmb->fetch_assoc();
        $idEmbarcacion = $filaEmb['id'];
    }
    $stmtEmb->close();
}

// Paso 1: Insertar en tabla pescado (necesario porque id_pescado es NOT NULL en resultado_pesca)
$stmtPescado = $conexion->prepare("INSERT INTO pescado (cantidad, id_especie) VALUES (?, ?)");
$stmtPescado->bind_param("ii", $cantidad, $idEspecie);

if (!$stmtPescado->execute()) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al registrar pescado: ' . $stmtPescado->error
    ]);
    $stmtPescado->close();
    $conexion->close();
    exit();
}

$idPescado = $stmtPescado->insert_id;
$stmtPescado->close();

// Paso 2: Insertar la captura en resultado_pesca con el id_pescado obtenido
$stmt = $conexion->prepare("INSERT INTO resultado_pesca (fecha, peso_kg, id_pescado, id_embarcacion, id_pasajero) VALUES (?, ?, ?, ?, ?)");
$stmt->bind_param("sdiii", $fecha, $pesoKg, $idPescado, $idEmbarcacion, $idPasajero);

if ($stmt->execute()) {
    $nuevoId = $stmt->insert_id;
    
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Captura registrada correctamente.',
        'id' => $nuevoId,
        'fecha' => $fecha,
        'peso_kg' => $pesoKg,
        'id_pasajero' => $idPasajero,
        'id_embarcacion' => $idEmbarcacion,
        'id_pescado' => $idPescado
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al registrar la captura: ' . $stmt->error
    ]);
}

$stmt->close();
$conexion->close();

?>
