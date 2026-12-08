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

if ($id <= 0) {
    http_response_code(400);
    echo json_encode(['exito' => false, 'mensaje' => 'ID de captura inválido.']);
    $conexion->close();
    exit();
}

try {
    $conexion->begin_transaction();

    $stmtCheck = $conexion->prepare("SELECT id_pescado FROM resultado_pesca WHERE id = ? FOR UPDATE");
    $stmtCheck->bind_param("i", $id);
    $stmtCheck->execute();
    $resultCheck = $stmtCheck->get_result();

    if ($resultCheck->num_rows === 0) {
        $stmtCheck->close();
        throw new Exception('La captura no existe.', 404);
    }

    $idPescado = (int)$resultCheck->fetch_assoc()['id_pescado'];
    $stmtCheck->close();

    $stmt = $conexion->prepare("DELETE FROM resultado_pesca WHERE id = ?");
    $stmt->bind_param("i", $id);
    if (!$stmt->execute()) {
        throw new Exception('Error al eliminar la captura: ' . $stmt->error, 500);
    }
    $stmt->close();

    if ($idPescado > 0) {
        $stmtPescado = $conexion->prepare("DELETE FROM pescado WHERE id = ?");
        $stmtPescado->bind_param("i", $idPescado);
        if (!$stmtPescado->execute()) {
            throw new Exception('Error al eliminar el detalle de pescado: ' . $stmtPescado->error, 500);
        }
        $stmtPescado->close();
    }

    $conexion->commit();
    echo json_encode(['exito' => true, 'mensaje' => 'Captura eliminada correctamente.', 'id' => $id]);
} catch (Exception $e) {
    $conexion->rollback();
    $code = $e->getCode();
    http_response_code(($code >= 400 && $code < 600) ? $code : 500);
    echo json_encode(['exito' => false, 'mensaje' => $e->getMessage()]);
}

$conexion->close();
?>