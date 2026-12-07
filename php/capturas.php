<?php
// Endpoint API REST para listar capturas (resultado_pesca)
// Devuelve fecha, especie, peso, embarcación, pasajero y capitán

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

// Consulta con JOINs para obtener toda la información relacionada
$sql = "
    SELECT
        rp.id,
        rp.fecha,
        rp.peso_kg,
        e.nombre AS embarcacion_nombre,
        e.matricula AS embarcacion_matricula,
        p.nombres AS pasajero_nombres,
        p.apellido_p AS pasajero_apellido_p,
        p.apellido_m AS pasajero_apellido_m,
        esp.nombre AS especie_nombre,
        c.nombres AS capitan_nombres,
        c.apellido_p AS capitan_apellido_p,
        c.apellido_m AS capitan_apellido_m
    FROM resultado_pesca rp
    LEFT JOIN embarcacion e ON e.id = rp.id_embarcacion
    LEFT JOIN pasajero p ON p.id = rp.id_pasajero
    LEFT JOIN pescado pes ON pes.id = rp.id_pescado
    LEFT JOIN especie esp ON esp.id = pes.id_especie
    LEFT JOIN capitan c ON c.id = e.id_capitan
    ORDER BY rp.fecha DESC, rp.id DESC
";

$resultado = $conexion->query($sql);

if (!$resultado) {
    http_response_code(500);
    echo json_encode([
        'exito' => false,
        'mensaje' => 'Error al consultar capturas: ' . $conexion->error
    ]);
    $conexion->close();
    exit();
}

$capturas = [];
while ($fila = $resultado->fetch_assoc()) {
    // Nombre completo del pasajero
    $pasajeroCompleto = trim($fila['pasajero_nombres'] . ' ' . $fila['pasajero_apellido_p'] . ' ' . $fila['pasajero_apellido_m']);
    $fila['pasajero_nombre_completo'] = !empty($pasajeroCompleto) ? $pasajeroCompleto : 'Sin pasajero';

    // Nombre completo del capitán
    $capitanCompleto = trim($fila['capitan_nombres'] . ' ' . $fila['capitan_apellido_p'] . ' ' . $fila['capitan_apellido_m']);
    $fila['capitan_nombre_completo'] = !empty($capitanCompleto) ? $capitanCompleto : 'Sin capitán';

    // Nombre de la embarcación
    $fila['embarcacion_info'] = !empty($fila['embarcacion_nombre']) ? $fila['embarcacion_nombre'] : 'Sin asignar';

    // Especie
    $fila['especie_nombre'] = !empty($fila['especie_nombre']) ? $fila['especie_nombre'] : 'Sin especificar';

    $capturas[] = $fila;
}

echo json_encode([
    'exito' => true,
    'total' => count($capturas),
    'capturas' => $capturas
]);

$resultado->free();
$conexion->close();

?>
