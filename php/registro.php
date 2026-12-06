<?php
// Endpoint API REST para crear nuevos usuarios (registro)
// Recibe usuario y contraseña por POST (JSON) y los inserta en la base de datos

// Permitir peticiones desde cualquier origen (útil para desarrollo local)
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

// Leer los datos JSON enviados desde JavaScript
$datos = json_decode(file_get_contents("php://input"), true);

$usuario = isset($datos['usuario']) ? trim($datos['usuario']) : '';
$password = isset($datos['password']) ? trim($datos['password']) : '';

// Validar que no estén vacíos
if (empty($usuario) || empty($password)) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Por favor completa usuario y contraseña.'
    ]);
    $conexion->close();
    exit();
}

// Validar longitud mínima del usuario y contraseña (opcional, simple)
if (strlen($usuario) < 3) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'El usuario debe tener al menos 3 caracteres.'
    ]);
    $conexion->close();
    exit();
}

if (strlen($password) < 4) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'La contraseña debe tener al menos 4 caracteres.'
    ]);
    $conexion->close();
    exit();
}

// Verificar si el usuario ya existe
$stmt = $conexion->prepare("SELECT id FROM usuarios WHERE usuario = ?");
$stmt->bind_param("s", $usuario);
$stmt->execute();
$resultado = $stmt->get_result();

if ($resultado->num_rows > 0) {
    http_response_code(409); // Conflicto: usuario ya existe
    echo json_encode([
        'exito' => false,
        'mensaje' => 'El usuario ya existe. Elige otro nombre.'
    ]);
    $stmt->close();
    $conexion->close();
    exit();
}

// Insertar el nuevo usuario
// NOTA: En este ejemplo simple guardamos la contraseña en texto plano.
// En producción usa password_hash($password, PASSWORD_DEFAULT)
$stmt = $conexion->prepare("INSERT INTO usuarios (usuario, password) VALUES (?, ?)");
$stmt->bind_param("ss", $usuario, $password);

if ($stmt->execute()) {
    echo json_encode([
        'exito' => true,
        'mensaje' => 'Cuenta creada correctamente. Ya puedes iniciar sesión.',
        'usuario' => $usuario
    ]);
    http_response_code(201); // Created
} else {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al crear la cuenta. Intenta de nuevo.'
    ]);
}

$stmt->close();
$conexion->close();

?>
