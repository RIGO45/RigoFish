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
$idCapitan = isset($datos['id_capitan']) && $datos['id_capitan'] !== '' && $datos['id_capitan'] !== null
    ? (int)$datos['id_capitan']
    : null;

if ($id <= 0) {
    http_response_code(400);
    echo json_encode(['exito' => false, 'mensaje' => 'ID de embarcación no válido.']);
    $conexion->close();
    exit();
}

try {
    $conexion->begin_transaction();

    $resLock = $conexion->query("SELECT id, id_capitan FROM embarcacion FOR UPDATE");
    $embarcacionExiste = false;
    $capitanEnOtroBarco = false;

    while ($row = $resLock->fetch_assoc()) {
        if ((int)$row['id'] === $id) {
            $embarcacionExiste = true;
        } elseif ($idCapitan !== null && (int)$row['id_capitan'] === $idCapitan) {
            $capitanEnOtroBarco = true;
        }
    }
    $resLock->free();

    if (!$embarcacionExiste) {
        throw new Exception('Embarcación no encontrada.', 404);
    }

    if ($idCapitan !== null) {
        $stmtCap = $conexion->prepare("SELECT id FROM capitan WHERE id = ?");
        $stmtCap->bind_param("i", $idCapitan);
        $stmtCap->execute();
        if ($stmtCap->get_result()->num_rows === 0) {
            $stmtCap->close();
            throw new Exception('Capitán no válido.', 400);
        }
        $stmtCap->close();

        if ($capitanEnOtroBarco) {
            throw new Exception('El capitán ya está asignado a otra embarcación.', 409);
        }
    }

    $stmt = $conexion->prepare("UPDATE embarcacion SET id_capitan = ? WHERE id = ?");
    $stmt->bind_param("ii", $idCapitan, $id);
    if (!$stmt->execute()) {
        throw new Exception('Error al actualizar: ' . $stmt->error, 500);
    }
    $stmt->close();

    $conexion->commit();
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Capitán actualizado correctamente.',
        'id' => $id,
        'id_capitan' => $idCapitan
    ]);
} catch (Exception $e) {
    $conexion->rollback();
    $code = $e->getCode();
    http_response_code(($code >= 400 && $code < 600) ? $code : 500);
    echo json_encode(['exito' => false, 'mensaje' => $e->getMessage()]);
}

$conexion->close();
?>