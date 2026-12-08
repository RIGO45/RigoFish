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

$nombres = isset($datos['nombres']) ? trim($datos['nombres']) : '';
$apellido_p = isset($datos['apellido_p']) ? trim($datos['apellido_p']) : '';
$apellido_m = isset($datos['apellido_m']) ? trim($datos['apellido_m']) : '';
$telefono = isset($datos['telefono']) ? trim($datos['telefono']) : '';
$id_grupo = !empty($datos['id_grupo']) ? (int)$datos['id_grupo'] : null;
$id_especie_favorita = !empty($datos['id_especie_favorita']) ? (int)$datos['id_especie_favorita'] : null;
$estado = isset($datos['estado']) ? (int)$datos['estado'] : 1;

if (empty($nombres) || empty($apellido_p) || empty($telefono) || $id_grupo === null) {
    http_response_code(400);
    echo json_encode(['exito' => false, 'mensaje' => 'Nombres, Apellido Paterno, Teléfono y Grupo son requeridos.']);
    $conexion->close();
    exit();
}

try {
    $conexion->begin_transaction();

    // Bloquear fila del grupo para validar cupo máximo sin carreras
    $stmtGrupo = $conexion->prepare("SELECT id, cantidad FROM grupo WHERE id = ? FOR UPDATE");
    $stmtGrupo->bind_param("i", $id_grupo);
    $stmtGrupo->execute();
    $resGrupo = $stmtGrupo->get_result();
    if ($resGrupo->num_rows === 0) {
        $stmtGrupo->close();
        throw new Exception("El Grupo #{$id_grupo} no existe.", 400);
    }
    $cupoGrupo = (int)$resGrupo->fetch_assoc()['cantidad'];
    $stmtGrupo->close();

    $stmtCount = $conexion->prepare("SELECT COUNT(*) AS inscritos FROM pasajero WHERE id_grupo = ? AND estado = 1");
    $stmtCount->bind_param("i", $id_grupo);
    $stmtCount->execute();
    $inscritos = (int)$stmtCount->get_result()->fetch_assoc()['inscritos'];
    $stmtCount->close();

    if ($estado === 1 && $inscritos >= $cupoGrupo) {
        throw new Exception("El Grupo #{$id_grupo} ya alcanzó su cupo máximo ({$cupoGrupo} personas).", 409);
    }

    $stmtTel = $conexion->prepare("SELECT id FROM pasajero WHERE telefono = ?");
    $stmtTel->bind_param("s", $telefono);
    $stmtTel->execute();
    if ($stmtTel->get_result()->num_rows > 0) {
        $stmtTel->close();
        throw new Exception('Ya existe un cliente con este número de teléfono.', 409);
    }
    $stmtTel->close();

    $stmt = $conexion->prepare("INSERT INTO pasajero (nombres, apellido_p, apellido_m, telefono, id_grupo, estado, id_especie_favorita) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $stmt->bind_param("ssssiii", $nombres, $apellido_p, $apellido_m, $telefono, $id_grupo, $estado, $id_especie_favorita);

    if (!$stmt->execute()) {
        throw new Exception('Error al registrar el cliente: ' . $stmt->error, 500);
    }
    $nuevoId = $stmt->insert_id;
    $stmt->close();

    $conexion->commit();
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Cliente registrado correctamente.',
        'id' => $nuevoId
    ]);
} catch (Exception $e) {
    $conexion->rollback();
    $code = $e->getCode();
    http_response_code(($code >= 400 && $code < 600) ? $code : 500);
    echo json_encode(['exito' => false, 'mensaje' => $e->getMessage()]);
}

$conexion->close();
?>