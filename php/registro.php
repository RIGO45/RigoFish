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
session_start();

$datos = json_decode(file_get_contents("php://input"), true);

$usuario = isset($datos['usuario']) ? trim($datos['usuario']) : '';
$password = isset($datos['password']) ? trim($datos['password']) : '';
$rol = isset($datos['rol']) ? trim($datos['rol']) : 'consultor';
$idCapitan = ($rol === 'capitan' && !empty($datos['id_capitan'])) ? (int)$datos['id_capitan'] : null;

if (empty($usuario) || empty($password)) {
    http_response_code(400);
    echo json_encode(['exito' => false, 'mensaje' => 'Por favor completa usuario y contraseña.']);
    $conexion->close();
    exit();
}

if (strlen($usuario) < 3 || strlen($password) < 4) {
    http_response_code(400);
    echo json_encode(['exito' => false, 'mensaje' => 'El usuario debe tener mínimo 3 caracteres y la contraseña 4.']);
    $conexion->close();
    exit();
}

$rolesPermitidos = ['admin', 'consultor', 'capitan'];
if (!in_array($rol, $rolesPermitidos)) {
    $rol = 'consultor';
}

// Evitar escalada de privilegios pública
if ($rol === 'admin' && (!isset($_SESSION['rol']) || $_SESSION['rol'] !== 'admin')) {
    http_response_code(403);
    echo json_encode(['exito' => false, 'mensaje' => 'Solo un administrador activo puede registrar cuentas con rol de Administrador.']);
    $conexion->close();
    exit();
}

if ($rol === 'capitan') {
    if ($idCapitan === null) {
        http_response_code(400);
        echo json_encode(['exito' => false, 'mensaje' => 'Debes seleccionar un capitán válido.']);
        $conexion->close();
        exit();
    }
    $stmtCap = $conexion->prepare("SELECT id FROM capitan WHERE id = ?");
    $stmtCap->bind_param("i", $idCapitan);
    $stmtCap->execute();
    if ($stmtCap->get_result()->num_rows === 0) {
        $stmtCap->close();
        http_response_code(400);
        echo json_encode(['exito' => false, 'mensaje' => 'El capitán seleccionado no existe.']);
        $conexion->close();
        exit();
    }
    $stmtCap->close();
}

$stmt = $conexion->prepare("SELECT id FROM usuarios WHERE usuario = ?");
$stmt->bind_param("s", $usuario);
$stmt->execute();
if ($stmt->get_result()->num_rows > 0) {
    $stmt->close();
    http_response_code(409);
    echo json_encode(['exito' => false, 'mensaje' => 'El usuario ya existe. Elige otro nombre.']);
    $conexion->close();
    exit();
}
$stmt->close();

$stmt = $conexion->prepare("INSERT INTO usuarios (usuario, password, rol, id_capitan) VALUES (?, ?, ?, ?)");
$stmt->bind_param("sssi", $usuario, $password, $rol, $idCapitan);

if ($stmt->execute()) {
    http_response_code(201);
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Cuenta creada correctamente. Ya puedes iniciar sesión.',
        'usuario' => $usuario,
        'rol' => $rol
    ]);
} else {
    http_response_code(500);
    echo json_encode(['exito' => false, 'mensaje' => 'Error al crear la cuenta: ' . $stmt->error]);
}

$stmt->close();
$conexion->close();
?>