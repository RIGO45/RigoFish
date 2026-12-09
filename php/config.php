<?php
$envPath = dirname(__DIR__) . '/.env';
if (file_exists($envPath)) {
    $lineas = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lineas as $linea) {
        $linea = trim($linea);
        if ($linea === '' || str_starts_with($linea, '#') || !str_contains($linea, '=')) {
            continue;
        }
        [$clave, $valor] = explode('=', $linea, 2);
        $clave = trim($clave);
        $valor = trim($valor, " \t\n\r\0\x0B\"'");
        if (!isset($_ENV[$clave]) && getenv($clave) === false) {
            $_ENV[$clave] = $valor;
            putenv("{$clave}={$valor}");
        }
    }
}

$host = getenv('DB_HOST') ?: 'localhost';
$usuario = getenv('DB_USER') ?: '';
$password = getenv('DB_PASS') !== false ? getenv('DB_PASS') : '';
$nombreBD = getenv('DB_NAME') ?: 'rigofish2';

$conexion = new mysqli($host, $usuario, $password, $nombreBD);

if ($conexion->connect_error) {
    http_response_code(500);
    die(json_encode(['exito' => false, 'mensaje' => 'Error de conexión a la base de datos.']));
}

$conexion->set_charset("utf8mb4");