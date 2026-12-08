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
$id_pasajero = !empty($datos['id_pasajero']) ? (int)$datos['id_pasajero'] : null;
$id_pasajero2 = !empty($datos['id_pasajero2']) ? (int)$datos['id_pasajero2'] : null;
$id_pasajero3 = !empty($datos['id_pasajero3']) ? (int)$datos['id_pasajero3'] : null;

if ($id <= 0) {
    http_response_code(400);
    echo json_encode(['exito' => false, 'mensaje' => 'ID de embarcación no válido.']);
    $conexion->close();
    exit();
}

$pasajeros = array_filter([$id_pasajero, $id_pasajero2, $id_pasajero3]);
if (count($pasajeros) !== count(array_unique($pasajeros))) {
    http_response_code(400);
    echo json_encode(['exito' => false, 'mensaje' => 'No se puede asignar el mismo pasajero dos veces.']);
    $conexion->close();
    exit();
}

try {
    $conexion->begin_transaction();

    // Bloquear toda la tabla embarcacion en lectura para evitar asignaciones cruzadas simultáneas
    $resLock = $conexion->query("SELECT id, nombre, id_pasajero, id_pasajero2, id_pasajero3 FROM embarcacion FOR UPDATE");
    $embarcacionExiste = false;
    $ocupados = [];

    while ($row = $resLock->fetch_assoc()) {
        if ((int)$row['id'] === $id) {
            $embarcacionExiste = true;
        } else {
            foreach (['id_pasajero', 'id_pasajero2', 'id_pasajero3'] as $col) {
                if (!empty($row[$col])) {
                    $ocupados[(int)$row[$col]] = $row['nombre'];
                }
            }
        }
    }
    $resLock->free();

    if (!$embarcacionExiste) {
        throw new Exception('Embarcación no encontrada.', 404);
    }

    foreach ($pasajeros as $pasajeroId) {
        $stmtP = $conexion->prepare("SELECT id, estado FROM pasajero WHERE id = ?");
        $stmtP->bind_param("i", $pasajeroId);
        $stmtP->execute();
        $resP = $stmtP->get_result();
        if ($resP->num_rows === 0) {
            $stmtP->close();
            throw new Exception("El pasajero ID #{$pasajeroId} no existe.", 400);
        }
        if ((int)$resP->fetch_assoc()['estado'] !== 1) {
            $stmtP->close();
            throw new Exception("El pasajero ID #{$pasajeroId} está inactivo.", 400);
        }
        $stmtP->close();

        if (isset($ocupados[$pasajeroId])) {
            throw new Exception("El pasajero ID #{$pasajeroId} ya está asignado a la embarcación \"{$ocupados[$pasajeroId]}\".", 409);
        }
    }

    $stmt = $conexion->prepare("UPDATE embarcacion SET id_pasajero = ?, id_pasajero2 = ?, id_pasajero3 = ? WHERE id = ?");
    $stmt->bind_param("iiii", $id_pasajero, $id_pasajero2, $id_pasajero3, $id);
    if (!$stmt->execute()) {
        throw new Exception('Error al actualizar pasajeros: ' . $stmt->error, 500);
    }
    $stmt->close();

    $conexion->commit();
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Pasajeros de la embarcación actualizados correctamente.',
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