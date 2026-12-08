<?php
// Endpoint API REST para listar clientes (tabla pasajero) con información relacionada
// Devuelve los registros de pasajero junto con embarcación y resultados de pesca en JSON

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
require_once 'auth.php';
$usuarioActual = obtenerUsuarioActual();

$filtroCapitan = "";
if ($usuarioActual['rol'] === 'capitan') {
    $idCap = (int)$usuarioActual['id_capitan'];
    $filtroCapitan = " WHERE e.id_capitan = $idCap ";
}

// Consulta con JOINs para obtener información relacionada
// Usamos subconsulta para obtener el peso acumulado sin duplicar filas por cada captura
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
    $filtroCapitan
    ORDER BY g.fecha_llegada DESC, p.id ASC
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
    // Información del grupo (en lugar de habitación simulada)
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

    // Si no hay embarcación asignada, marcar como sin asignar
    if (empty($fila['embarcacion_nombre'])) {
        $fila['embarcacion_nombre'] = 'Sin asignar';
        $fila['embarcacion_matricula'] = '';
    } else {
        $fila['embarcacion_matricula'] = $fila['embarcacion_matricula'] ?? 'Sin matrícula';
    }

    // Si no hay peso de captura, usar 0
    $fila['captura_peso'] = $fila['captura_peso'] ?? 0;
    $fila['captura_porcentaje'] = round(($fila['captura_peso'] / 120) * 100, 0);

    $clientes[] = [
        'id' => $fila['id'],
        'nombres' => $fila['nombres'],
        'apellido_p' => $fila['apellido_p'],
        'apellido_m' => $fila['apellido_m'],
        'nombre_completo' => trim($fila['nombres'] . ' ' . $fila['apellido_p'] . ' ' . $fila['apellido_m']),
        'telefono' => $fila['telefono'] ?? '-',
        'id_grupo' => $fila['id_grupo'],
        'estado' => $fila['estado'],
        'id_especie_favorita' => !empty($fila['id_especie_favorita']) ? (int)$fila['id_especie_favorita'] : null,
        'especie_favorita_nombre' => !empty($fila['especie_favorita_nombre']) ? $fila['especie_favorita_nombre'] : 'Sin especificar',
        'grupo_info' => $fila['grupo_info'],
        'grupo_fechas' => $fila['grupo_fechas'],
        'embarcacion_nombre' => $fila['embarcacion_nombre'],
        'embarcacion_matricula' => $fila['embarcacion_matricula'],
        'captura_peso' => (float)$fila['captura_peso'],
        'captura_porcentaje' => $fila['captura_porcentaje']
    ];

    if ($usuarioActual['rol'] === 'capitan') {
    $fila['telefono'] = 'Confidencial';
    $fila['grupo_info'] = 'Privado';
    $fila['grupo_fechas'] = '-';
    }
}

echo json_encode([
    'exito' => true,
    'total' => count($clientes),
    'clientes' => $clientes
]);

$resultado->free();
$conexion->close();

?>
