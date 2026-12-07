<?php
// Endpoint API REST para estadísticas del Dashboard Operativo
// Devuelve múltiples métricas en una sola respuesta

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

$stats = [];

// 1. Capturas Hoy - Total kg pescados hoy
$sql1 = "SELECT COALESCE(SUM(peso_kg), 0) AS total_kg, COUNT(*) AS total_capturas 
         FROM resultado_pesca 
         WHERE DATE(fecha) = CURDATE()";
$res1 = $conexion->query($sql1);
$f1 = $res1->fetch_assoc();
$stats['capturas_hoy'] = [
    'valor' => (float)$f1['total_kg'],
    'unidad' => 'kg',
    'subtitulo' => $f1['total_capturas'] . ' capturas registradas'
];

// 2. Embarcaciones en Mar - Estado 'activa' con pasajeros
$sql2 = "SELECT COUNT(DISTINCT e.id) AS total 
         FROM embarcacion e 
         WHERE e.estado = 'activa'";
$res2 = $conexion->query($sql2);
$f2 = $res2->fetch_assoc();
$stats['embarcaciones_mar'] = [
    'valor' => (int)$f2['total'],
    'unidad' => 'barcos',
    'subtitulo' => 'Flota activa operando'
];

// 3. Clientes Activos - Pasajeros con captura hoy (o asignados a embarcación activa)
$sql3 = "SELECT COUNT(DISTINCT p.id) AS total 
         FROM pasajero p 
         LEFT JOIN embarcacion e ON e.id_pasajero = p.id OR e.id_pasajero2 = p.id OR e.id_pasajero3 = p.id
         WHERE e.estado = 'activa'";
$res3 = $conexion->query($sql3);
$f3 = $res3->fetch_assoc();
$stats['clientes_activos'] = [
    'valor' => (int)$f3['total'],
    'unidad' => 'huéspedes',
    'subtitulo' => 'En embarcaciones activas'
];

// 4. Peso Acumulado Mes - Total kg del mes actual
$sql4 = "SELECT COALESCE(SUM(peso_kg), 0) AS total_mes 
         FROM resultado_pesca 
         WHERE YEAR(fecha) = YEAR(CURDATE()) AND MONTH(fecha) = MONTH(CURDATE())";
$res4 = $conexion->query($sql4);
$f4 = $res4->fetch_assoc();
$stats['peso_mes'] = [
    'valor' => (float)$f4['total_mes'],
    'unidad' => 'kg',
    'subtitulo' => 'Peso acumulado este mes'
];

// 5. Especie Más Capturada - Especie con más peso
$sql5 = "SELECT esp.nombre, COALESCE(SUM(rp.peso_kg), 0) AS total_kg 
         FROM resultado_pesca rp
         LEFT JOIN pescado pes ON pes.id = rp.id_pescado
         LEFT JOIN especie esp ON esp.id = pes.id_especie
         GROUP BY esp.id
         ORDER BY total_kg DESC
         LIMIT 1";
$res5 = $conexion->query($sql5);
$f5 = $res5->fetch_assoc();
$stats['especie_top'] = [
    'valor' => !empty($f5['nombre']) ? $f5['nombre'] : 'N/A',
    'unidad' => (float)$f5['total_kg'] . ' kg',
    'subtitulo' => 'Especie más capturada'
];

// 6. Próximas Salidas - Embarcaciones activas con pasajeros (zarpe hoy)
$sql6 = "SELECT COUNT(DISTINCT e.id) AS total 
         FROM embarcacion e 
         WHERE e.estado = 'activa' 
           AND (e.id_pasajero IS NOT NULL OR e.id_pasajero2 IS NOT NULL OR e.id_pasajero3 IS NOT NULL)";
$res6 = $conexion->query($sql6);
$f6 = $res6->fetch_assoc();
$stats['salidas_hoy'] = [
    'valor' => (int)$f6['total'],
    'unidad' => 'salidas',
    'subtitulo' => 'Embarcaciones con pasajeros asignados'
];

// 7. Capitanes Disponibles - Capitanes no asignados a embarcación activa
$sql7 = "SELECT COUNT(c.id) AS total 
         FROM capitan c 
         LEFT JOIN embarcacion e ON e.id_capitan = c.id AND e.estado = 'activa'
         WHERE e.id IS NULL";
$res7 = $conexion->query($sql7);
$f7 = $res7->fetch_assoc();
$stats['capitanes_disponibles'] = [
    'valor' => (int)$f7['total'],
    'unidad' => 'capitanes',
    'subtitulo' => 'Sin embarcación asignada'
];

// 8. Límite de Peso - Clientes cerca del límite (120 kg)
// Clientes cuyo peso acumulado esté entre 80 y 120 kg
$sql8 = "SELECT COUNT(*) AS total 
         FROM (
             SELECT p.id, COALESCE(SUM(rp.peso_kg), 0) AS peso_total
             FROM pasajero p
             LEFT JOIN resultado_pesca rp ON rp.id_pasajero = p.id
             GROUP BY p.id
             HAVING peso_total >= 80 AND peso_total < 120
         ) subc";
$res8 = $conexion->query($sql8);
$f8 = $res8->fetch_assoc();
$stats['cerca_limite'] = [
    'valor' => (int)$f8['total'],
    'unidad' => 'clientes',
    'subtitulo' => 'Entre 80 y 120 kg acumulados'
];

echo json_encode([
    'exito' => true,
    'stats' => $stats
]);

$conexion->close();

?>
