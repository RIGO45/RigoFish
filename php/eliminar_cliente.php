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
    echo json_encode(['exito' => false, 'mensaje' => 'ID de cliente no válido.']);
    $conexion->close();
    exit();
}

try {
    $conexion->begin_transaction();

    $stmtCheck = $conexion->prepare("SELECT id FROM pasajero WHERE id = ? FOR UPDATE");
    $stmtCheck->bind_param("i", $id);
    $stmtCheck->execute();
    if ($stmtCheck->get_result()->num_rows === 0) {
        $stmtCheck->close();
        throw new Exception('Cliente no encontrado.', 404);
    }
    $stmtCheck->close();

    // Liberar plazas en embarcaciones si el cliente estaba asignado
    $stmtEmb1 = $conexion->prepare("UPDATE embarcacion SET id_pasajero = NULL WHERE id_pasajero = ?");
    $stmtEmb1->bind_param("i", $id);
    $stmtEmb1->execute();
    $stmtEmb1->close();

    $stmtEmb2 = $conexion->prepare("UPDATE embarcacion SET id_pasajero2 = NULL WHERE id_pasajero2 = ?");
    $stmtEmb2->bind_param("i", $id);
    $stmtEmb2->execute();
    $stmtEmb2->close();

    $stmtEmb3 = $conexion->prepare("UPDATE embarcacion SET id_pasajero3 = NULL WHERE id_pasajero3 = ?");
    $stmtEmb3->bind_param("i", $id);
    $stmtEmb3->execute();
    $stmtEmb3->close();

    // Verificar si el historial depende de este registro
    $stmtHist = $conexion->prepare("SELECT COUNT(*) AS total FROM resultado_pesca WHERE id_pasajero = ?");
    $stmtHist->bind_param("i", $id);
    $stmtHist->execute();
    $tieneHistorial = (int)$stmtHist->get_result()->fetch_assoc()['total'] > 0;
    $stmtHist->close();

    if ($tieneHistorial) {
        // Baja lógica: conservar integridad del historial de capturas
        $stmt = $conexion->prepare("UPDATE pasajero SET estado = 0 WHERE id = ?");
        $stmt->bind_param("i", $id);
        if (!$stmt->execute()) {
            throw new Exception('Error al desactivar el cliente: ' . $stmt->error, 500);
        }
        $stmt->close();

        $conexion->commit();
        echo json_encode([
            'exito' => true,
            'baja_logica' => true,
            'mensaje' => 'El cliente tiene historial de capturas, por lo que fue desactivado (baja lógica) para conservar los registros.',
            'id' => $id
        ]);
    } else {
        // Baja física segura cuando no existen registros dependientes
        $stmt = $conexion->prepare("DELETE FROM pasajero WHERE id = ?");
        $stmt->bind_param("i", $id);
        if (!$stmt->execute()) {
            throw new Exception('Error al eliminar el cliente: ' . $stmt->error, 500);
        }
        $stmt->close();

        $conexion->commit();
        echo json_encode([
            'exito' => true,
            'baja_logica' => false,
            'mensaje' => 'Cliente eliminado correctamente.',
            'id' => $id
        ]);
    }
} catch (Exception $e) {
    $conexion->rollback();
    $code = $e->getCode();
    http_response_code(($code >= 400 && $code < 600) ? $code : 500);
    echo json_encode(['exito' => false, 'mensaje' => $e->getMessage()]);
}

$conexion->close();
?>