<?php
// Endpoint API REST para obtener clientes con su peso acumulado de capturas
// Devuelve lista de pasajeros con su peso total acumulado en resultado_pesca

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=UTF-8");

// Manejar preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Solo permitir método GET
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Método no permitido. Usa GET.'
    ]);
    exit();
}

// Incluir configuración de la base de datos
require_once 'config.php';

// Consulta para obtener pasajeros ACTIVOS con su peso acumulado
$sql = "
    SELECT
        p.id,
        p.nombres,
        p.apellido_p,
        p.apellido_m,
        p.telefono,
        COALESCE(SUM(rp.peso_kg), 0) AS peso_acumulado
    FROM pasajero p
    LEFT JOIN resultado_pesca rp ON rp.id_pasajero = p.id
    WHERE p.estado = 1
    GROUP BY p.id, p.nombres, p.apellido_p, p.apellido_m, p.telefono
    ORDER BY p.nombres ASC, p.apellido_p ASC
";

$resultado = $conexion->query($sql);

if (!$resultado) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al consultar clientes: ' . $conexion->error
    ]);
    $conexion->close();
    exit();
}

$clientes = [];
while ($fila = $resultado->fetch_assoc()) {
    $nombreCompleto = trim($fila['nombres'] . ' ' . $fila['apellido_p'] . ' ' . $fila['apellido_m']);
    $clientes[] = [
        'id' => $fila['id'],
        'nombre_completo' => $nombreCompleto,
        'telefono' => $fila['telefono'] ?? '-',
        'peso_acumulado' => (float) $fila['peso_acumulado']
    ];
}

echo json_encode([
    'exito' => true,
    'total' => count($clientes),
    'clientes' => $clientes
]);

$resultado->free();
$conexion->close();

?>
