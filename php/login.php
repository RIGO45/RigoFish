<?php
// Endpoint API REST para el login
// Recibe usuario y contraseña por POST (JSON) y valida contra la base de datos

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
session_start();

// Leer los datos JSON enviados desde JavaScript
$datos = json_decode(file_get_contents("php://input"), true);

$usuario = isset($datos['usuario']) ? trim($datos['usuario']) : '';
$password = isset($datos['password']) ? trim($datos['password']) : '';

// Validar que no estén vacíos
if (empty($usuario) || empty($password)) {
    http_response_code(400);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Por favor ingresa usuario y contraseña.'
    ]);
    $conexion->close();
    exit();
}

// Consulta preparada para evitar inyección SQL
$stmt = $conexion->prepare("SELECT id, usuario, password, rol, id_capitan FROM usuarios WHERE usuario = ?");
$stmt->bind_param("s", $usuario);
$stmt->execute();
$resultado = $stmt->get_result();

if ($resultado->num_rows === 1) {
    $fila = $resultado->fetch_assoc();

    // Verificar contraseña
    if ($password === $fila['password']) {
        // Guardar sesión en el servidor
        $_SESSION['usuario_id'] = $fila['id'];
        $_SESSION['usuario'] = $fila['usuario'];
        $_SESSION['rol'] = $fila['rol'];
        $_SESSION['id_capitan'] = $fila['id_capitan'];

        // Devolver rol e id_capitan al frontend
        echo json_encode([
            'exito' => true,
            'mensaje' => 'Inicio de sesión exitoso.',
            'usuario' => $fila['usuario'],
            'id' => $fila['id'],
            'rol' => $fila['rol'],
            'id_capitan' => $fila['id_capitan']
        ]);
    } else {
        http_response_code(401);
        echo json_encode([
            'exito' => false,
            'mensaje' => 'Contraseña incorrecta.'
        ]);
    }
} else {
    http_response_code(401);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Usuario no encontrado.'
    ]);
}

$stmt->close();
$conexion->close();

?>