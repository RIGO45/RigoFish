<?php
class ClientesController {
    private mysqli $db;

    public function __construct(mysqli $conexion) {
        $this->db = $conexion;
    }

    public function listar(): void {
        $usuarioActual = obtenerUsuarioActual(); // 401 si no hay sesión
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
            array_push($params, $like, $like, $like);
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
            SELECT p.id, p.nombres, p.apellido_p, p.apellido_m, p.telefono, p.id_grupo, p.estado,
                   p.id_especie_favorita, esp_fav.nombre AS especie_favorita_nombre,
                   g.fecha_llegada, g.fecha_ida, e.nombre AS embarcacion_nombre, e.matricula AS embarcacion_matricula,
                   COALESCE(rp_acum.peso_total, 0) AS captura_peso
            FROM pasajero p
            LEFT JOIN especie esp_fav ON esp_fav.id = p.id_especie_favorita
            LEFT JOIN grupo g ON g.id = p.id_grupo
            LEFT JOIN embarcacion e ON e.id_pasajero = p.id OR e.id_pasajero2 = p.id OR e.id_pasajero3 = p.id
            LEFT JOIN (SELECT id_pasajero, SUM(peso_kg) AS peso_total FROM resultado_pesca GROUP BY id_pasajero) rp_acum
                ON rp_acum.id_pasajero = p.id
            $whereSQL
            ORDER BY p.estado DESC, g.fecha_llegada DESC, p.id ASC
        ";

        $stmt = $this->db->prepare($sql);
        if (!empty($params)) $stmt->bind_param($tipos, ...$params);
        $stmt->execute();
        $res = $stmt->get_result();

        $clientes = [];
        while ($fila = $res->fetch_assoc()) {
            $grupoInfo = !empty($fila['id_grupo']) ? 'Grupo #' . $fila['id_grupo'] : 'Sin grupo';
            $grupoFechas = (!empty($fila['fecha_llegada']) && !empty($fila['fecha_ida']))
                ? $fila['fecha_llegada'] . ' → ' . $fila['fecha_ida'] : '-';

            if ($usuarioActual['rol'] === 'capitan') {
                $fila['telefono'] = 'Confidencial';
                $grupoInfo = 'Privado';
                $grupoFechas = '-';
            }

            $peso = (float)$fila['captura_peso'];
            $clientes[] = [
                'id' => (int)$fila['id'],
                'nombres' => $fila['nombres'],
                'apellido_p' => $fila['apellido_p'],
                'apellido_m' => $fila['apellido_m'],
                'nombre_completo' => trim($fila['nombres'] . ' ' . $fila['apellido_p'] . ' ' . $fila['apellido_m']),
                'telefono' => $fila['telefono'] ?? '-',
                'id_grupo' => $fila['id_grupo'] ? (int)$fila['id_grupo'] : null,
                'estado' => (int)$fila['estado'],
                'id_especie_favorita' => $fila['id_especie_favorita'] ? (int)$fila['id_especie_favorita'] : null,
                'especie_favorita_nombre' => $fila['especie_favorita_nombre'] ?? 'Sin especificar',
                'grupo_info' => $grupoInfo,
                'grupo_fechas' => $grupoFechas,
                'embarcacion_nombre' => $fila['embarcacion_nombre'] ?? 'Sin asignar',
                'embarcacion_matricula' => $fila['embarcacion_matricula'] ?? '',
                'captura_peso' => $peso,
                'peso_acumulado' => $peso,
                'captura_porcentaje' => round(($peso / 120) * 100, 0)
            ];
        }
        $stmt->close();
        responderJson(['exito' => true, 'total' => count($clientes), 'clientes' => $clientes], 200);
    }

    public function crear(): void {
        exigirAdmin();
        $d = leerJsonBody();
        $nombres = trim($d['nombres'] ?? '');
        $apellidoP = trim($d['apellido_p'] ?? '');
        $apellidoM = trim($d['apellido_m'] ?? '');
        $telefono = trim($d['telefono'] ?? '');
        $idGrupo = !empty($d['id_grupo']) ? (int)$d['id_grupo'] : null;
        $idEspecie = !empty($d['id_especie_favorita']) ? (int)$d['id_especie_favorita'] : null;
        $estado = isset($d['estado']) ? (int)$d['estado'] : 1;

        if ($nombres === '' || $apellidoP === '' || !preg_match('/^\d{10}$/', $telefono) || $idGrupo === null) {
            responderError('Nombres, Apellido Paterno, Teléfono (10 dígitos) y Grupo son requeridos.', 400);
        }

        try {
            $this->db->begin_transaction();

            $stmtG = $this->db->prepare("SELECT id, cantidad FROM grupo WHERE id = ? FOR UPDATE");
            $stmtG->bind_param("i", $idGrupo);
            $stmtG->execute();
            $resG = $stmtG->get_result();
            if ($resG->num_rows === 0) {
                $stmtG->close();
                throw new Exception("El Grupo #{$idGrupo} no existe.", 404);
            }
            $cupo = (int)$resG->fetch_assoc()['cantidad'];
            $stmtG->close();

            $stmtC = $this->db->prepare("SELECT COUNT(*) AS inscritos FROM pasajero WHERE id_grupo = ? AND estado = 1");
            $stmtC->bind_param("i", $idGrupo);
            $stmtC->execute();
            $inscritos = (int)$stmtC->get_result()->fetch_assoc()['inscritos'];
            $stmtC->close();

            if ($estado === 1 && $inscritos >= $cupo) {
                throw new Exception("El Grupo #{$idGrupo} ya alcanzó su cupo máximo ({$cupo} personas).", 409);
            }

            $stmtT = $this->db->prepare("SELECT id FROM pasajero WHERE telefono = ?");
            $stmtT->bind_param("s", $telefono);
            $stmtT->execute();
            if ($stmtT->get_result()->num_rows > 0) {
                $stmtT->close();
                throw new Exception('Ya existe un cliente con este número de teléfono.', 409);
            }
            $stmtT->close();

            $stmt = $this->db->prepare("INSERT INTO pasajero (nombres, apellido_p, apellido_m, telefono, id_grupo, estado, id_especie_favorita) VALUES (?, ?, ?, ?, ?, ?, ?)");
            $stmt->bind_param("ssssiii", $nombres, $apellidoP, $apellidoM, $telefono, $idGrupo, $estado, $idEspecie);
            $stmt->execute();
            $nuevoId = $stmt->insert_id;
            $stmt->close();

            $this->db->commit();
            responderJson(['exito' => true, 'mensaje' => 'Cliente registrado correctamente.', 'id' => $nuevoId], 201);
        } catch (Exception $e) {
            $this->db->rollback();
            $code = ($e->getCode() >= 400 && $e->getCode() < 600) ? $e->getCode() : 500;
            responderError($e->getMessage(), $code);
        }
    }

    public function actualizar(int $id): void {
        exigirAdmin();
        $d = leerJsonBody();
        $nombres = trim($d['nombres'] ?? '');
        $apellidoP = trim($d['apellido_p'] ?? '');
        $apellidoM = trim($d['apellido_m'] ?? '');
        $telefono = trim($d['telefono'] ?? '');
        $idGrupo = !empty($d['id_grupo']) ? (int)$d['id_grupo'] : null;
        $estado = isset($d['estado']) ? (int)$d['estado'] : 1;
        $idEspecie = !empty($d['id_especie_favorita']) ? (int)$d['id_especie_favorita'] : null;

        if ($id <= 0 || $nombres === '' || $apellidoP === '' || !preg_match('/^\d{10}$/', $telefono) || $idGrupo === null || !in_array($estado, [0, 1], true)) {
            responderError('Datos de actualización inválidos.', 400);
        }

        try {
            $this->db->begin_transaction();

            $stmtCheck = $this->db->prepare("SELECT id FROM pasajero WHERE id = ? FOR UPDATE");
            $stmtCheck->bind_param("i", $id);
            $stmtCheck->execute();
            if ($stmtCheck->get_result()->num_rows === 0) {
                $stmtCheck->close();
                throw new Exception('Cliente no encontrado.', 404);
            }
            $stmtCheck->close();

            $stmtG = $this->db->prepare("SELECT id, cantidad FROM grupo WHERE id = ? FOR UPDATE");
            $stmtG->bind_param("i", $idGrupo);
            $stmtG->execute();
            $resG = $stmtG->get_result();
            if ($resG->num_rows === 0) {
                $stmtG->close();
                throw new Exception("El Grupo #{$idGrupo} no existe.", 404);
            }
            $cupo = (int)$resG->fetch_assoc()['cantidad'];
            $stmtG->close();

            $stmtC = $this->db->prepare("SELECT COUNT(*) AS inscritos FROM pasajero WHERE id_grupo = ? AND estado = 1 AND id != ?");
            $stmtC->bind_param("ii", $idGrupo, $id);
            $stmtC->execute();
            $inscritos = (int)$stmtC->get_result()->fetch_assoc()['inscritos'];
            $stmtC->close();

            if ($estado === 1 && $inscritos >= $cupo) {
                throw new Exception("El Grupo #{$idGrupo} ya alcanzó su cupo máximo ({$cupo} personas).", 409);
            }

            $stmtTel = $this->db->prepare("SELECT id FROM pasajero WHERE telefono = ? AND id != ?");
            $stmtTel->bind_param("si", $telefono, $id);
            $stmtTel->execute();
            if ($stmtTel->get_result()->num_rows > 0) {
                $stmtTel->close();
                throw new Exception('Ya existe otro cliente con este número de teléfono.', 409);
            }
            $stmtTel->close();

            $stmt = $this->db->prepare("UPDATE pasajero SET nombres=?, apellido_p=?, apellido_m=?, telefono=?, id_grupo=?, estado=?, id_especie_favorita=? WHERE id=?");
            $stmt->bind_param("ssssiiii", $nombres, $apellidoP, $apellidoM, $telefono, $idGrupo, $estado, $idEspecie, $id);
            $stmt->execute();
            $stmt->close();

            $this->db->commit();
            responderJson(['exito' => true, 'mensaje' => 'Cliente actualizado correctamente.', 'id' => $id], 200);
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

            $stmtCheck = $this->db->prepare("SELECT id FROM pasajero WHERE id = ? FOR UPDATE");
            $stmtCheck->bind_param("i", $id);
            $stmtCheck->execute();
            if ($stmtCheck->get_result()->num_rows === 0) {
                $stmtCheck->close();
                throw new Exception('Cliente no encontrado.', 404);
            }
            $stmtCheck->close();

            foreach (['id_pasajero', 'id_pasajero2', 'id_pasajero3'] as $col) {
                $stmtE = $this->db->prepare("UPDATE embarcacion SET {$col} = NULL WHERE {$col} = ?");
                $stmtE->bind_param("i", $id);
                $stmtE->execute();
                $stmtE->close();
            }

            $stmtH = $this->db->prepare("SELECT COUNT(*) AS total FROM resultado_pesca WHERE id_pasajero = ?");
            $stmtH->bind_param("i", $id);
            $stmtH->execute();
            $tieneHistorial = (int)$stmtH->get_result()->fetch_assoc()['total'] > 0;
            $stmtH->close();

            if ($tieneHistorial) {
                // Baja lógica: conserva historial y devuelve 200 con detalle
                $stmt = $this->db->prepare("UPDATE pasajero SET estado = 0 WHERE id = ?");
                $stmt->bind_param("i", $id);
                $stmt->execute();
                $stmt->close();
                $this->db->commit();

                responderJson([
                    'exito' => true,
                    'baja_logica' => true,
                    'mensaje' => 'El cliente tiene historial de capturas, por lo que fue desactivado (baja lógica).',
                    'id' => $id
                ], 200);
            } else {
                // Baja física sin registros dependientes: responde 204 No Content
                $stmt = $this->db->prepare("DELETE FROM pasajero WHERE id = ?");
                $stmt->bind_param("i", $id);
                $stmt->execute();
                $stmt->close();
                $this->db->commit();

                responderSinContenido();
            }
        } catch (Exception $e) {
            $this->db->rollback();
            $code = ($e->getCode() >= 400 && $e->getCode() < 600) ? $e->getCode() : 500;
            responderError($e->getMessage(), $code);
        }
    }
}