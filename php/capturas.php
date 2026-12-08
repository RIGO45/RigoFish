<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(['exito' => false, 'mensaje' => 'Método no permitido. Usa GET.']);
    exit();
}

require_once 'config.php';
require_once 'auth.php';
$usuarioActual = obtenerUsuarioActual();

$fechaInicio = isset($_GET['fecha_inicio']) ? trim($_GET['fecha_inicio']) : '';
$fechaFin = isset($_GET['fecha_fin']) ? trim($_GET['fecha_fin']) : '';
$idEspecie = isset($_GET['id_especie']) && $_GET['id_especie'] !== '' ? (int)$_GET['id_especie'] : null;

$condiciones = [];
$tipos = '';
$params = [];

if ($usuarioActual['rol'] === 'capitan') {
    $condiciones[] = "e.id_capitan = ?";
    $tipos .= 'i';
    $params[] = (int)$usuarioActual['id_capitan'];
}

if ($fechaInicio !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $fechaInicio)) {
    $condiciones[] = "rp.fecha >= ?";
    $tipos .= 's';
    $params[] = $fechaInicio;
}

if ($fechaFin !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $fechaFin)) {
    $condiciones[] = "rp.fecha <= ?";
    $tipos .= 's';
    $params[] = $fechaFin;
}

if ($idEspecie !== null && $idEspecie > 0) {
    $condiciones[] = "pes.id_especie = ?";
    $tipos .= 'i';
    $params[] = $idEspecie;
}

$whereSQL = count($condiciones) > 0 ? ' WHERE ' . implode(' AND ', $condiciones) : '';

$sql = "
    SELECT
        rp.id,
        rp.fecha,
        rp.peso_kg,
        rp.id_pasajero,
        rp.id_embarcacion,
        rp.id_pescado,
        pes.cantidad AS pescado_cantidad,
        pes.id_especie,
        e.nombre AS embarcacion_nombre,
        e.matricula AS embarcacion_matricula,
        p.nombres AS pasajero_nombres,
        p.apellido_p AS pasajero_apellido_p,
        p.apellido_m AS pasajero_apellido_m,
        esp.nombre AS especie_nombre
    FROM resultado_pesca rp
    LEFT JOIN embarcacion e ON e.id = rp.id_embarcacion
    LEFT JOIN pasajero p ON p.id = rp.id_pasajero
    LEFT JOIN pescado pes ON pes.id = rp.id_pescado
    LEFT JOIN especie esp ON esp.id = pes.id_especie
    $whereSQL
    ORDER BY rp.fecha DESC, rp.id DESC
";

$stmt = $conexion->prepare($sql);
if (!empty($params)) {
    $stmt->bind_param($tipos, ...$params);
}
$stmt->execute();
$resultado = $stmt->get_result();

if (!$resultado) {
    http_response_code(500);
    echo json_encode(['exito' => false, 'mensaje' => 'Error al consultar capturas: ' . $conexion->error]);
    $conexion->close();
    exit();
}

$capturas = [];
while ($fila = $resultado->fetch_assoc()) {
    $pasajeroCompleto = trim($fila['pasajero_nombres'] . ' ' . $fila['pasajero_apellido_p'] . ' ' . $fila['pasajero_apellido_m']);
    $fila['pasajero_nombre_completo'] = !empty($pasajeroCompleto) ? $pasajeroCompleto : 'Sin pasajero';
    $fila['embarcacion_info'] = !empty($fila['embarcacion_nombre']) ? $fila['embarcacion_nombre'] : 'Sin asignar';
    $fila['especie_nombre'] = !empty($fila['especie_nombre']) ? $fila['especie_nombre'] : 'Sin especificar';
    $fila['pescado_cantidad'] = !empty($fila['pescado_cantidad']) ? (int)$fila['pescado_cantidad'] : 0;
    $capturas[] = $fila;
}

echo json_encode([
    'exito' => true,
    'total' => count($capturas),
    'capturas' => $capturas
]);

$stmt->close();
$conexion->close();
?>