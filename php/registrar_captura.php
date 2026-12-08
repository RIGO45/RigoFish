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

$idPasajero = isset($datos['id_pasajero']) ? (int)$datos['id_pasajero'] : 0;
$idEspecie = isset($datos['id_especie']) ? (int)$datos['id_especie'] : 0;
$pesoKg = isset($datos['peso_kg']) ? (float)$datos['peso_kg'] : 0;
$cantidad = isset($datos['cantidad']) ? (int)$datos['cantidad'] : 1;
$fecha = isset($datos['fecha']) && !empty($datos['fecha']) ? trim($datos['fecha']) : date('Y-m-d');
$idEmbarcacion = isset($datos['id_embarcacion']) && !empty($datos['id_embarcacion']) ? (int)$datos['id_embarcacion'] : null;

const LIMITE_KG_CLIENTE = 120.0;

if ($idPasajero <= 0 || $idEspecie <= 0 || $pesoKg <= 0 || $cantidad <= 0) {
    http_response_code(400);
    echo json_encode(['exito' => false, 'mensaje' => 'Datos inválidos. Verifica cliente, especie, peso (> 0) y cantidad (> 0).']);
    $conexion->close();
    exit();
}

if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha)) {
    http_response_code(400);
    echo json_encode(['exito' => false, 'mensaje' => 'Formato de fecha inválido (use YYYY-MM-DD).']);
    $conexion->close();
    exit();
}

try {
    $conexion->begin_transaction();

    // 1. Bloquear registro del pasajero para serializar capturas concurrentes
    $stmtCheck = $conexion->prepare("SELECT id, estado FROM pasajero WHERE id = ? FOR UPDATE");
    $stmtCheck->bind_param("i", $idPasajero);
    $stmtCheck->execute();
    $resPasajero = $stmtCheck->get_result();

    if ($resPasajero->num_rows === 0) {
        throw new Exception('El cliente seleccionado no existe.', 400);
    }
    $pasajero = $resPasajero->fetch_assoc();
    $stmtCheck->close();

    if ((int)$pasajero['estado'] !== 1) {
        throw new Exception('No se pueden registrar capturas para un cliente inactivo.', 400);
    }

    // 2. Validar existencia de la especie
    $stmtEspecie = $conexion->prepare("SELECT id FROM especie WHERE id = ?");
    $stmtEspecie->bind_param("i", $idEspecie);
    $stmtEspecie->execute();
    if ($stmtEspecie->get_result()->num_rows === 0) {
        $stmtEspecie->close();
        throw new Exception('La especie seleccionada no existe.', 400);
    }
    $stmtEspecie->close();

    // 3. Calcular peso acumulado real en servidor y validar límite de 120 kg
    $stmtPeso = $conexion->prepare("SELECT COALESCE(SUM(peso_kg), 0) AS acumulado FROM resultado_pesca WHERE id_pasajero = ?");
    $stmtPeso->bind_param("i", $idPasajero);
    $stmtPeso->execute();
    $acumuladoActual = (float)$stmtPeso->get_result()->fetch_assoc()['acumulado'];
    $stmtPeso->close();

    if (($acumuladoActual + $pesoKg) > LIMITE_KG_CLIENTE) {
        $disponible = max(0, round(LIMITE_KG_CLIENTE - $acumuladoActual, 2));
        throw new Exception("Límite reglamentario excedido (120 kg). Acumulado: {$acumuladoActual} kg. Cupo disponible: {$disponible} kg.", 400);
    }

    // 4. Obtener embarcación asignada al pasajero (en cualquiera de las 3 plazas)
    if ($idEmbarcacion === null) {
        $stmtEmb = $conexion->prepare("SELECT id FROM embarcacion WHERE id_pasajero = ? OR id_pasajero2 = ? OR id_pasajero3 = ? LIMIT 1");
        $stmtEmb->bind_param("iii", $idPasajero, $idPasajero, $idPasajero);
        $stmtEmb->execute();
        $resEmb = $stmtEmb->get_result();
        if ($resEmb->num_rows > 0) {
            $idEmbarcacion = (int)$resEmb->fetch_assoc()['id'];
        }
        $stmtEmb->close();
    }

    // 5. Insertar en pescado y resultado_pesca de forma atómica
    $stmtPescado = $conexion->prepare("INSERT INTO pescado (cantidad, id_especie) VALUES (?, ?)");
    $stmtPescado->bind_param("ii", $cantidad, $idEspecie);
    if (!$stmtPescado->execute()) {
        throw new Exception('Error al registrar pescado: ' . $stmtPescado->error, 500);
    }
    $idPescado = $stmtPescado->insert_id;
    $stmtPescado->close();

    $stmt = $conexion->prepare("INSERT INTO resultado_pesca (fecha, peso_kg, id_pescado, id_embarcacion, id_pasajero) VALUES (?, ?, ?, ?, ?)");
    $stmt->bind_param("sdiii", $fecha, $pesoKg, $idPescado, $idEmbarcacion, $idPasajero);
    if (!$stmt->execute()) {
        throw new Exception('Error al registrar la captura: ' . $stmt->error, 500);
    }
    $nuevoId = $stmt->insert_id;
    $stmt->close();

    $conexion->commit();

    echo json_encode([
        'exito' => true,
        'mensaje' => 'Captura registrada correctamente.',
        'id' => $nuevoId,
        'fecha' => $fecha,
        'peso_kg' => $pesoKg,
        'peso_acumulado_nuevo' => round($acumuladoActual + $pesoKg, 2),
        'id_pasajero' => $idPasajero,
        'id_embarcacion' => $idEmbarcacion,
        'id_pescado' => $idPescado
    ]);
} catch (Exception $e) {
    $conexion->rollback();
    $code = $e->getCode();
    http_response_code(($code >= 400 && $code < 600) ? $code : 500);
    echo json_encode(['exito' => false, 'mensaje' => $e->getMessage()]);
}

$conexion->close();
?>