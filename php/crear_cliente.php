<?php
// Endpoint API REST para crear nuevos clientes (pasajeros)
// Recibe nombres, apellido_p, apellido_m, telefono (requerido), id_grupo (requerido)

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

$nombres = isset($datos['nombres']) ? trim($datos['nombres']) : '';
$apellido_p = isset($datos['apellido_p']) ? trim($datos['apellido_p']) : '';
$apellido_m = isset($datos['apellido_m']) ? trim($datos['apellido_m']) : '';
$telefono = isset($datos['telefono']) ? trim($datos['telefono']) : '';
$id_grupo = isset($datos['id_grupo']) && !empty($datos['id_grupo']) ? (int)$datos['id_grupo'] : null;
$id_especie_favorita = isset($datos['id_especie_favorita']) && !empty($datos['id_especie_favorita']) ? (int)$datos['id_especie_favorita'] : null;

// Validar campos requeridos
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

// Verificar que el teléfono no exista ya (UNIQUE constraint)
$stmtTel = $conexion->prepare("SELECT id FROM pasajero WHERE telefono = ?");
$stmtTel->bind_param("s", $telefono);
$stmtTel->execute();
$resultTel = $stmtTel->get_result();

if ($resultTel->num_rows > 0) {
    http_response_code(409);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Ya existe un cliente con este número de teléfono.'
    ]);
    $stmtTel->close();
    $conexion->close();
    exit();
}
$stmtTel->close();

// Insertar el nuevo cliente (incluye estado: 1=activo por defecto, 0=inactivo)
$estado = isset($datos['estado']) && !empty($datos['estado']) ? (int)$datos['estado'] : 1;

// Insertar el nuevo cliente (incluye estado, sin id_paquete porque no existe en la tabla pasajero)
$stmt = $conexion->prepare("INSERT INTO pasajero (nombres, apellido_p, apellido_m, telefono, id_grupo, estado, id_especie_favorita) VALUES (?, ?, ?, ?, ?, ?, ?)");
$stmt->bind_param("ssssiii", $nombres, $apellido_p, $apellido_m, $telefono, $id_grupo, $estado, $id_especie_favorita);

if ($stmt->execute()) {
    $nuevoId = $stmt->insert_id;
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Cliente registrado correctamente.',
        'id' => $nuevoId
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al registrar el cliente: ' . $stmt->error
    ]);
}

$stmt->close();
$conexion->close();

?>
