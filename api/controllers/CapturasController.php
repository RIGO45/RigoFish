<?php
class CapturasController {
    private mysqli $db;
    private const LIMITE_KG = 120.0;

    public function __construct(mysqli $conexion) {
        $this->db = $conexion;
    }

    public function listar(): void {
        $usuarioActual = obtenerUsuarioActual(); // 401 si no hay sesión
        $condiciones = [];
        $tipos = '';
        $params = [];

        if ($usuarioActual['rol'] === 'capitan') {
            $condiciones[] = "e.id_capitan = ?";
            $tipos .= 'i';
            $params[] = (int)$usuarioActual['id_capitan'];
        }

        $whereSQL = count($condiciones) > 0 ? ' WHERE ' . implode(' AND ', $condiciones) : '';
        $sql = "
            SELECT rp.id, rp.fecha, rp.peso_kg, rp.id_pasajero, rp.id_embarcacion, rp.id_pescado,
                   pes.cantidad AS pescado_cantidad, pes.id_especie,
                   e.nombre AS embarcacion_nombre, p.nombres AS pasajero_nombres,
                   p.apellido_p AS pasajero_apellido_p, p.apellido_m AS pasajero_apellido_m,
                   esp.nombre AS especie_nombre
            FROM resultado_pesca rp
            LEFT JOIN embarcacion e ON e.id = rp.id_embarcacion
            LEFT JOIN pasajero p ON p.id = rp.id_pasajero
            LEFT JOIN pescado pes ON pes.id = rp.id_pescado
            LEFT JOIN especie esp ON esp.id = pes.id_especie
            $whereSQL
            ORDER BY rp.fecha DESC, rp.id DESC
        ";

        $stmt = $this->db->prepare($sql);
        if (!empty($params)) $stmt->bind_param($tipos, ...$params);
        $stmt->execute();
        $res = $stmt->get_result();

        $capturas = [];
        while ($fila = $res->fetch_assoc()) {
            $nombre = trim($fila['pasajero_nombres'] . ' ' . $fila['pasajero_apellido_p'] . ' ' . $fila['pasajero_apellido_m']);
            $fila['pasajero_nombre_completo'] = $nombre !== '' ? $nombre : 'Sin pasajero';
            $fila['embarcacion_info'] = $fila['embarcacion_nombre'] ?? 'Sin asignar';
            $fila['especie_nombre'] = $fila['especie_nombre'] ?? 'Sin especificar';
            $fila['pescado_cantidad'] = (int)($fila['pescado_cantidad'] ?? 0);
            $capturas[] = $fila;
        }
        $stmt->close();
        responderJson(['exito' => true, 'total' => count($capturas), 'capturas' => $capturas], 200);
    }

    public function crear(): void {
        exigirAdmin();
        $d = leerJsonBody();
        $idPasajero = (int)($d['id_pasajero'] ?? 0);
        $idEspecie = (int)($d['id_especie'] ?? 0);
        $pesoKg = (float)($d['peso_kg'] ?? 0);
        $cantidad = (int)($d['cantidad'] ?? 1);
        $fecha = !empty($d['fecha']) ? trim($d['fecha']) : date('Y-m-d');
        $idEmbarcacion = !empty($d['id_embarcacion']) ? (int)$d['id_embarcacion'] : null;

        if ($idPasajero <= 0 || $idEspecie <= 0 || $pesoKg <= 0 || $cantidad <= 0 || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha)) {
            responderError('Datos inválidos. Verifica cliente, especie, peso (> 0), cantidad (> 0) y fecha (YYYY-MM-DD).', 400);
        }

        try {
            $this->db->begin_transaction();

            $stmtP = $this->db->prepare("SELECT id, estado FROM pasajero WHERE id = ? FOR UPDATE");
            $stmtP->bind_param("i", $idPasajero);
            $stmtP->execute();
            $resP = $stmtP->get_result();
            if ($resP->num_rows === 0) throw new Exception('El cliente seleccionado no existe.', 404);
            if ((int)$resP->fetch_assoc()['estado'] !== 1) throw new Exception('No se pueden registrar capturas para un cliente inactivo.', 409);
            $stmtP->close();

            $stmtPeso = $this->db->prepare("SELECT COALESCE(SUM(peso_kg), 0) AS acumulado FROM resultado_pesca WHERE id_pasajero = ?");
            $stmtPeso->bind_param("i", $idPasajero);
            $stmtPeso->execute();
            $acumulado = (float)$stmtPeso->get_result()->fetch_assoc()['acumulado'];
            $stmtPeso->close();

            if (($acumulado + $pesoKg) > self::LIMITE_KG) {
                $disp = max(0, round(self::LIMITE_KG - $acumulado, 2));
                throw new Exception("Límite reglamentario excedido (120 kg). Acumulado: {$acumulado} kg. Disponible: {$disp} kg.", 409);
            }

            if ($idEmbarcacion === null) {
                $stmtE = $this->db->prepare("SELECT id FROM embarcacion WHERE id_pasajero = ? OR id_pasajero2 = ? OR id_pasajero3 = ? LIMIT 1");
                $stmtE->bind_param("iii", $idPasajero, $idPasajero, $idPasajero);
                $stmtE->execute();
                $resE = $stmtE->get_result();
                if ($resE->num_rows > 0) $idEmbarcacion = (int)$resE->fetch_assoc()['id'];
                $stmtE->close();
            }

            $stmtPesc = $this->db->prepare("INSERT INTO pescado (cantidad, id_especie) VALUES (?, ?)");
            $stmtPesc->bind_param("ii", $cantidad, $idEspecie);
            $stmtPesc->execute();
            $idPescado = $stmtPesc->insert_id;
            $stmtPesc->close();

            $stmt = $this->db->prepare("INSERT INTO resultado_pesca (fecha, peso_kg, id_pescado, id_embarcacion, id_pasajero) VALUES (?, ?, ?, ?, ?)");
            $stmt->bind_param("sdiii", $fecha, $pesoKg, $idPescado, $idEmbarcacion, $idPasajero);
            $stmt->execute();
            $nuevoId = $stmt->insert_id;
            $stmt->close();

            $this->db->commit();
            responderJson([
                'exito' => true,
                'mensaje' => 'Captura registrada correctamente.',
                'id' => $nuevoId,
                'peso_acumulado_nuevo' => round($acumulado + $pesoKg, 2)
            ], 201);
        } catch (Exception $e) {
            $this->db->rollback();
            $code = ($e->getCode() >= 400 && $e->getCode() < 600) ? $e->getCode() : 500;
            responderError($e->getMessage(), $code);
        }
    }

    public function actualizar(int $id): void {
        exigirAdmin();
        $d = leerJsonBody();
        $idPasajero = (int)($d['id_pasajero'] ?? 0);
        $idEspecie = (int)($d['id_especie'] ?? 0);
        $pesoKg = (float)($d['peso_kg'] ?? 0);
        $cantidad = (int)($d['cantidad'] ?? 1);
        $fecha = !empty($d['fecha']) ? trim($d['fecha']) : date('Y-m-d');

        if ($id <= 0 || $idPasajero <= 0 || $idEspecie <= 0 || $pesoKg <= 0 || $cantidad <= 0) {
            responderError('Datos inválidos para actualizar la captura.', 400);
        }

        try {
            $this->db->begin_transaction();

            $stmtCheck = $this->db->prepare("SELECT id_pescado FROM resultado_pesca WHERE id = ? FOR UPDATE");
            $stmtCheck->bind_param("i", $id);
            $stmtCheck->execute();
            $resCheck = $stmtCheck->get_result();
            if ($resCheck->num_rows === 0) throw new Exception('La captura no existe.', 404);
            $idPescado = (int)$resCheck->fetch_assoc()['id_pescado'];
            $stmtCheck->close();

            $stmtPeso = $this->db->prepare("SELECT COALESCE(SUM(peso_kg), 0) AS acumulado FROM resultado_pesca WHERE id_pasajero = ? AND id != ?");
            $stmtPeso->bind_param("ii", $idPasajero, $id);
            $stmtPeso->execute();
            $acumOtros = (float)$stmtPeso->get_result()->fetch_assoc()['acumulado'];
            $stmtPeso->close();

            if (($acumOtros + $pesoKg) > self::LIMITE_KG) {
                $disp = max(0, round(self::LIMITE_KG - $acumOtros, 2));
                throw new Exception("Límite excedido (120 kg). Acumulado en otras capturas: {$acumOtros} kg. Disponible: {$disp} kg.", 409);
            }

            $stmtPesc = $this->db->prepare("UPDATE pescado SET cantidad = ?, id_especie = ? WHERE id = ?");
            $stmtPesc->bind_param("iii", $cantidad, $idEspecie, $idPescado);
            $stmtPesc->execute();
            $stmtPesc->close();

            $stmt = $this->db->prepare("UPDATE resultado_pesca SET fecha = ?, peso_kg = ?, id_pasajero = ? WHERE id = ?");
            $stmt->bind_param("sdii", $fecha, $pesoKg, $idPasajero, $id);
            $stmt->execute();
            $stmt->close();

            $this->db->commit();
            responderJson(['exito' => true, 'mensaje' => 'Captura actualizada correctamente.', 'id' => $id], 200);
        } catch (Exception $e) {
            $this->db->rollback();
            $code = ($e->getCode() >= 400 && $e->getCode() < 600) ? $e->getCode() : 500;
            responderError($e->getMessage(), $code);
        }
    }

    public function eliminar(int $id): void {
        exigirAdmin();
        try {
            $this->db->begin_transaction();

            $stmtCheck = $this->db->prepare("SELECT id_pescado FROM resultado_pesca WHERE id = ? FOR UPDATE");
            $stmtCheck->bind_param("i", $id);
            $stmtCheck->execute();
            $resCheck = $stmtCheck->get_result();
            if ($resCheck->num_rows === 0) throw new Exception('La captura no existe.', 404);
            $idPescado = (int)$resCheck->fetch_assoc()['id_pescado'];
            $stmtCheck->close();

            $stmt = $this->db->prepare("DELETE FROM resultado_pesca WHERE id = ?");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $stmt->close();

            if ($idPescado > 0) {
                $stmtP = $this->db->prepare("DELETE FROM pescado WHERE id = ?");
                $stmtP->bind_param("i", $idPescado);
                $stmtP->execute();
                $stmtP->close();
            }

            $this->db->commit();
            responderSinContenido(); // 204 No Content
        } catch (Exception $e) {
            $this->db->rollback();
            $code = ($e->getCode() >= 400 && $e->getCode() < 600) ? $e->getCode() : 500;
            responderError($e->getMessage(), $code);
        }
    }
}