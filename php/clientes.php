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

$buscar = isset($_GET['buscar']) ? trim($_GET['buscar']) : '';
$estadoFiltro = isset($_GET['estado']) && $_GET['estado'] !== '' ? (int)$_GET['estado'] : null;
$grupoFiltro = isset($_GET['grupo']) && $_GET['grupo'] !== '' ? (int)$_GET['grupo'] : null;

$condiciones = [];
$tipos = '';
$params = [];

if ($usuarioActual['rol'] === 'capitan') {
    $condiciones[] = "e.id_capitan = ?";
    $tipos .= 'i';
    $params[] = (int)$usuarioActual['id_capitan'];
}

if ($buscar !== '') {
    $like = '%' . $buscar . '%';
    $condiciones[] = "(CONCAT_WS(' ', p.nombres, p.apellido_p, p.apellido_m) LIKE ? OR e.nombre LIKE ? OR CAST(p.id_grupo AS CHAR) LIKE ?)";
    $tipos .= 'sss';
    $params[] = $like;
    $params[] = $like;
    $params[] = $like;
}

if ($estadoFiltro !== null && ($estadoFiltro === 0 || $estadoFiltro === 1)) {
    $condiciones[] = "p.estado = ?";
    $tipos .= 'i';
    $params[] = $estadoFiltro;
}

if ($grupoFiltro !== null && $grupoFiltro > 0) {
    $condiciones[] = "p.id_grupo = ?";
    $tipos .= 'i';
    $params[] = $grupoFiltro;
}

$whereSQL = count($condiciones) > 0 ? ' WHERE ' . implode(' AND ', $condiciones) : '';

$sql = "
    SELECT
        p.id,
        p.nombres,
        p.apellido_p,
        p.apellido_m,
        p.telefono,
        p.id_grupo,
        p.estado,
        p.id_especie_favorita,
        esp_fav.nombre AS especie_favorita_nombre,
        g.cantidad AS grupo_cantidad,
        g.fecha_llegada,
        g.fecha_ida,
        e.nombre AS embarcacion_nombre,
        e.matricula AS embarcacion_matricula,
        COALESCE(rp_acumulado.peso_total, 0) AS captura_peso
    FROM pasajero p
    LEFT JOIN especie esp_fav ON esp_fav.id = p.id_especie_favorita
    LEFT JOIN grupo g ON g.id = p.id_grupo
    LEFT JOIN embarcacion e ON e.id_pasajero = p.id OR e.id_pasajero2 = p.id OR e.id_pasajero3 = p.id
    LEFT JOIN (
        SELECT id_pasajero, SUM(peso_kg) AS peso_total
        FROM resultado_pesca
        GROUP BY id_pasajero
    ) rp_acumulado ON rp_acumulado.id_pasajero = p.id
    $whereSQL
    ORDER BY p.estado DESC, g.fecha_llegada DESC, p.id ASC
";

$stmt = $conexion->prepare($sql);
if (!empty($params)) {
    $stmt->bind_param($tipos, ...$params);
}
$stmt->execute();
$resultado = $stmt->get_result();

if (!$resultado) {
    http_response_code(500);
    echo json_encode(['exito' => false, 'mensaje' => 'Error al consultar clientes: ' . $conexion->error]);
    $conexion->close();
    exit();
}

$clientes = [];
while ($fila = $resultado->fetch_assoc()) {
    if (!empty($fila['id_grupo'])) {
        $fila['grupo_info'] = 'Grupo #' . $fila['id_grupo'];
        if (!empty($fila['fecha_llegada']) && !empty($fila['fecha_ida'])) {
            $fila['grupo_fechas'] = $fila['fecha_llegada'] . ' → ' . $fila['fecha_ida'];
        } elseif (!empty($fila['fecha_llegada'])) {
            $fila['grupo_fechas'] = 'Llegada: ' . $fila['fecha_llegada'];
        } elseif (!empty($fila['fecha_ida'])) {
            $fila['grupo_fechas'] = 'Salida: ' . $fila['fecha_ida'];
        } else {
            $fila['grupo_fechas'] = 'Sin fechas';
        }
    } else {
        $fila['grupo_info'] = 'Sin grupo';
        $fila['grupo_fechas'] = '-';
    }

    if (empty($fila['embarcacion_nombre'])) {
        $fila['embarcacion_nombre'] = 'Sin asignar';
        $fila['embarcacion_matricula'] = '';
    } else {
        $fila['embarcacion_matricula'] = $fila['embarcacion_matricula'] ?? 'Sin matrícula';
    }

    $fila['captura_peso'] = (float)($fila['captura_peso'] ?? 0);
    $fila['captura_porcentaje'] = round(($fila['captura_peso'] / 120) * 100, 0);

    if ($usuarioActual['rol'] === 'capitan') {
        $fila['telefono'] = 'Confidencial';
        $fila['grupo_info'] = 'Privado';
        $fila['grupo_fechas'] = '-';
    }

    $clientes[] = [
        'id' => (int)$fila['id'],
        'nombres' => $fila['nombres'],
        'apellido_p' => $fila['apellido_p'],
        'apellido_m' => $fila['apellido_m'],
        'nombre_completo' => trim($fila['nombres'] . ' ' . $fila['apellido_p'] . ' ' . $fila['apellido_m']),
        'telefono' => $fila['telefono'] ?? '-',
        'id_grupo' => $fila['id_grupo'],
        'estado' => (int)$fila['estado'],
        'id_especie_favorita' => !empty($fila['id_especie_favorita']) ? (int)$fila['id_especie_favorita'] : null,
        'especie_favorita_nombre' => !empty($fila['especie_favorita_nombre']) ? $fila['especie_favorita_nombre'] : 'Sin especificar',
        'grupo_info' => $fila['grupo_info'],
        'grupo_fechas' => $fila['grupo_fechas'],
        'embarcacion_nombre' => $fila['embarcacion_nombre'],
        'embarcacion_matricula' => $fila['embarcacion_matricula'],
        'captura_peso' => $fila['captura_peso'],
        'captura_porcentaje' => $fila['captura_porcentaje']
    ];
}

echo json_encode([
    'exito' => true,
    'total' => count($clientes),
    'clientes' => $clientes
]);

$stmt->close();
$conexion->close();
?>