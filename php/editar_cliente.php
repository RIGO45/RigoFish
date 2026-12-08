<?php
// Endpoint API REST para editar un cliente existente
// Recibe id, nombres, apellido_p, apellido_m, telefono, id_grupo, estado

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
$nombres = isset($datos['nombres']) ? trim($datos['nombres']) : '';
$apellido_p = isset($datos['apellido_p']) ? trim($datos['apellido_p']) : '';
$apellido_m = isset($datos['apellido_m']) ? trim($datos['apellido_m']) : '';
$telefono = isset($datos['telefono']) ? trim($datos['telefono']) : '';
$id_grupo = isset($datos['id_grupo']) && !empty($datos['id_grupo']) ? (int)$datos['id_grupo'] : null;
$estado = isset($datos['estado']) ? (int)$datos['estado'] : 1;
$id_especie_favorita = isset($datos['id_especie_favorita']) && !empty($datos['id_especie_favorita']) ? (int)$datos['id_especie_favorita'] : null;

// Validar campos requeridos
if ($id <= 0) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'ID de cliente no válido.'
    ]);
    $conexion->close();
    exit();
}

if (empty($nombres)) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'El campo Nombres es requerido.'
    ]);
    $conexion->close();
    exit();
}

if (empty($apellido_p)) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'El campo Apellido Paterno es requerido.'
    ]);
    $conexion->close();
    exit();
}

if (empty($telefono)) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'El campo Teléfono es requerido.'
    ]);
    $conexion->close();
    exit();
}

if ($id_grupo === null) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'El campo Grupo es requerido.'
    ]);
    $conexion->close();
    exit();
}

// Verificar que el cliente exista
$stmtCheck = $conexion->prepare("SELECT id FROM pasajero WHERE id = ?");
$stmtCheck->bind_param("i", $id);
$stmtCheck->execute();
$resultCheck = $stmtCheck->get_result();

if ($resultCheck->num_rows === 0) {
    http_response_code(404);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Cliente no encontrado.'
    ]);
    $stmtCheck->close();
    $conexion->close();
    exit();
}
$stmtCheck->close();

// Verificar que el teléfono no pertenezca a OTRO cliente (respetar UNIQUE)
$stmtTel = $conexion->prepare("SELECT id FROM pasajero WHERE telefono = ? AND id != ?");
$stmtTel->bind_param("si", $telefono, $id);
$stmtTel->execute();
$resultTel = $stmtTel->get_result();

if ($resultTel->num_rows > 0) {
    http_response_code(409);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Ya existe otro cliente con este número de teléfono.'
    ]);
    $stmtTel->close();
    $conexion->close();
    exit();
}
$stmtTel->close();

// Actualizar el cliente
$stmt = $conexion->prepare("UPDATE pasajero SET nombres = ?, apellido_p = ?, apellido_m = ?, telefono = ?, id_grupo = ?, estado = ?, id_especie_favorita = ? WHERE id = ?");
$stmt->bind_param("ssssiiii", $nombres, $apellido_p, $apellido_m, $telefono, $id_grupo, $estado, $id_especie_favorita, $id);

if ($stmt->execute()) {
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Cliente actualizado correctamente.',
        'id' => $id
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al actualizar el cliente: ' . $stmt->error
    ]);
}

$stmt->close();
$conexion->close();

?>