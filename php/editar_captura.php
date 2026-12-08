<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['exito' => false, 'mensaje' => 'Método no permitido. Usa POST.']);
    exit();
}

require_once 'config.php';
require_once 'auth.php';
exigirAdmin();

$datos = json_decode(file_get_contents("php://input"), true);

$id = isset($datos['id']) ? (int)$datos['id'] : 0;
$idPasajero = isset($datos['id_pasajero']) ? (int)$datos['id_pasajero'] : 0;
$idEspecie = isset($datos['id_especie']) ? (int)$datos['id_especie'] : 0;
$pesoKg = isset($datos['peso_kg']) ? (float)$datos['peso_kg'] : 0;
$cantidad = isset($datos['cantidad']) ? (int)$datos['cantidad'] : 1;
$fecha = isset($datos['fecha']) && !empty($datos['fecha']) ? trim($datos['fecha']) : date('Y-m-d');

const LIMITE_KG_CLIENTE = 120.0;

if ($id <= 0 || $idPasajero <= 0 || $idEspecie <= 0 || $pesoKg <= 0 || $cantidad <= 0) {
    http_response_code(400);
    echo json_encode(['exito' => false, 'mensaje' => 'Datos inválidos para actualizar la captura.']);
    $conexion->close();
    exit();
}

try {
    $conexion->begin_transaction();

    // Bloquear captura y pasajero
    $stmtCheck = $conexion->prepare("SELECT id_pescado FROM resultado_pesca WHERE id = ? FOR UPDATE");
    $stmtCheck->bind_param("i", $id);
    $stmtCheck->execute();
    $resCheck = $stmtCheck->get_result();
    if ($resCheck->num_rows === 0) {
        throw new Exception('La captura no existe.', 404);
    }
    $idPescadoActual = (int)$resCheck->fetch_assoc()['id_pescado'];
    $stmtCheck->close();

    $stmtPasajero = $conexion->prepare("SELECT id FROM pasajero WHERE id = ? FOR UPDATE");
    $stmtPasajero->bind_param("i", $idPasajero);
    $stmtPasajero->execute();
    if ($stmtPasajero->get_result()->num_rows === 0) {
        $stmtPasajero->close();
        throw new Exception('El cliente seleccionado no existe.', 400);
    }
    $stmtPasajero->close();

    $stmtEspecie = $conexion->prepare("SELECT id FROM especie WHERE id = ?");
    $stmtEspecie->bind_param("i", $idEspecie);
    $stmtEspecie->execute();
    if ($stmtEspecie->get_result()->num_rows === 0) {
        $stmtEspecie->close();
        throw new Exception('La especie seleccionada no existe.', 400);
    }
    $stmtEspecie->close();

    // Validar límite de 120 kg excluyendo esta misma captura
    $stmtPeso = $conexion->prepare("SELECT COALESCE(SUM(peso_kg), 0) AS acumulado FROM resultado_pesca WHERE id_pasajero = ? AND id != ?");
    $stmtPeso->bind_param("ii", $idPasajero, $id);
    $stmtPeso->execute();
    $acumuladoOtros = (float)$stmtPeso->get_result()->fetch_assoc()['acumulado'];
    $stmtPeso->close();

    if (($acumuladoOtros + $pesoKg) > LIMITE_KG_CLIENTE) {
        $disponible = max(0, round(LIMITE_KG_CLIENTE - $acumuladoOtros, 2));
        throw new Exception("Límite reglamentario excedido (120 kg). Acumulado en otras capturas: {$acumuladoOtros} kg. Cupo disponible: {$disponible} kg.", 400);
    }

    $stmtPescado = $conexion->prepare("UPDATE pescado SET cantidad = ?, id_especie = ? WHERE id = ?");
    $stmtPescado->bind_param("iii", $cantidad, $idEspecie, $idPescadoActual);
    if (!$stmtPescado->execute()) {
        throw new Exception('Error al actualizar pescado: ' . $stmtPescado->error, 500);
    }
    $stmtPescado->close();

    $stmt = $conexion->prepare("UPDATE resultado_pesca SET fecha = ?, peso_kg = ?, id_pasajero = ? WHERE id = ?");
    $stmt->bind_param("sdii", $fecha, $pesoKg, $idPasajero, $id);
    if (!$stmt->execute()) {
        throw new Exception('Error al actualizar la captura: ' . $stmt->error, 500);
    }
    $stmt->close();

    $conexion->commit();

    echo json_encode([
        'exito' => true,
        'mensaje' => 'Captura actualizada correctamente.',
        'id' => $id
    ]);
} catch (Exception $e) {
    $conexion->rollback();
    $code = $e->getCode();
    http_response_code(($code >= 400 && $code < 600) ? $code : 500);
    echo json_encode(['exito' => false, 'mensaje' => $e->getMessage()]);
}

$conexion->close();
?>