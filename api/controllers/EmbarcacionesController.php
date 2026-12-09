<?php
class EmbarcacionesController {
    private mysqli $db;

    public function __construct(mysqli $conexion) {
        $this->db = $conexion;
    }

    public function listar(): void {
        $usuarioActual = obtenerUsuarioActual(); // 401 si no hay sesión
        $filtroCapitan = "";
        if ($usuarioActual['rol'] === 'capitan') {
            $idCap = (int)$usuarioActual['id_capitan'];
            $filtroCapitan = " WHERE e.id_capitan = $idCap ";
        }

        $sql = "
            SELECT e.id, e.nombre, e.matricula, e.estado, e.id_capitan,
                   e.id_pasajero, e.id_pasajero2, e.id_pasajero3,
                   p1.nombres AS pasajero1_nombres, p1.apellido_p AS pasajero1_apellido_p, p1.apellido_m AS pasajero1_apellido_m,
                   p2.nombres AS pasajero2_nombres, p2.apellido_p AS pasajero2_apellido_p, p2.apellido_m AS pasajero2_apellido_m,
                   p3.nombres AS pasajero3_nombres, p3.apellido_p AS pasajero3_apellido_p, p3.apellido_m AS pasajero3_apellido_m,
                   c.nombres AS capitan_nombres, c.apellido_p AS capitan_apellido_p, c.apellido_m AS capitan_apellido_m,
                   COALESCE(SUM(rp.peso_kg), 0) AS peso_acumulado
            FROM embarcacion e
            LEFT JOIN pasajero p1 ON p1.id = e.id_pasajero
            LEFT JOIN pasajero p2 ON p2.id = e.id_pasajero2
            LEFT JOIN pasajero p3 ON p3.id = e.id_pasajero3
            LEFT JOIN capitan c ON c.id = e.id_capitan
            LEFT JOIN resultado_pesca rp ON rp.id_embarcacion = e.id
            $filtroCapitan
            GROUP BY e.id, e.nombre, e.matricula, e.estado, e.id_capitan,
                     p1.nombres, p1.apellido_p, p1.apellido_m,
                     p2.nombres, p2.apellido_p, p2.apellido_m,
                     p3.nombres, p3.apellido_p, p3.apellido_m,
                     c.nombres, c.apellido_p, c.apellido_m
            ORDER BY e.id ASC
        ";

        $res = $this->db->query($sql);
        $embarcaciones = [];
        while ($fila = $res->fetch_assoc()) {
            $pasajeros = [];
            foreach ([1, 2, 3] as $n) {
                if (!empty($fila["pasajero{$n}_nombres"])) {
                    $pasajeros[] = trim($fila["pasajero{$n}_nombres"] . ' ' . $fila["pasajero{$n}_apellido_p"] . ' ' . $fila["pasajero{$n}_apellido_m"]);
                }
            }
            $capNombre = trim($fila['capitan_nombres'] . ' ' . $fila['capitan_apellido_p'] . ' ' . $fila['capitan_apellido_m']);
            $fila['capitan_nombre_completo'] = $capNombre !== '' ? $capNombre : 'Sin capitán';
            $fila['pasajeros_asignados'] = $pasajeros;
            $fila['total_pasajeros'] = count($pasajeros);
            $fila['capacidad_maxima'] = 3;
            $fila['peso_acumulado'] = (float)$fila['peso_acumulado'];
            $embarcaciones[] = $fila;
        }

        responderJson(['exito' => true, 'total' => count($embarcaciones), 'embarcaciones' => $embarcaciones], 200);
    }

    public function actualizarEstado(int $id): void {
        exigirAdmin();
        $d = leerJsonBody();
        $estado = trim($d['estado'] ?? '');

        if ($id <= 0 || !in_array($estado, ['activa', 'inactiva', 'mantenimiento'], true)) {
            responderError('Estado no válido. Use: activa, inactiva o mantenimiento.', 400);
        }

        $stmtCheck = $this->db->prepare("SELECT id FROM embarcacion WHERE id = ?");
        $stmtCheck->bind_param("i", $id);
        $stmtCheck->execute();
        if ($stmtCheck->get_result()->num_rows === 0) {
            $stmtCheck->close();
            responderError('Embarcación no encontrada.', 404);
        }
        $stmtCheck->close();

        $stmt = $this->db->prepare("UPDATE embarcacion SET estado = ? WHERE id = ?");
        $stmt->bind_param("si", $estado, $id);
        $stmt->execute();
        $stmt->close();

        responderJson(['exito' => true, 'mensaje' => 'Estado actualizado correctamente.', 'id' => $id, 'estado' => $estado], 200);
    }

    public function actualizarCapitan(int $id): void {
        exigirAdmin();
        $d = leerJsonBody();
        $idCapitan = (isset($d['id_capitan']) && $d['id_capitan'] !== '' && $d['id_capitan'] !== null)
            ? (int)$d['id_capitan'] : null;

        try {
            $this->db->begin_transaction();
            $resLock = $this->db->query("SELECT id, id_capitan FROM embarcacion FOR UPDATE");
            $existe = false;
            $ocupado = false;

            while ($row = $resLock->fetch_assoc()) {
                if ((int)$row['id'] === $id) $existe = true;
                elseif ($idCapitan !== null && (int)$row['id_capitan'] === $idCapitan) $ocupado = true;
            }
            $resLock->free();

            if (!$existe) throw new Exception('Embarcación no encontrada.', 404);

            if ($idCapitan !== null) {
                $stmtCap = $this->db->prepare("SELECT id FROM capitan WHERE id = ?");
                $stmtCap->bind_param("i", $idCapitan);
                $stmtCap->execute();
                if ($stmtCap->get_result()->num_rows === 0) {
                    $stmtCap->close();
                    throw new Exception('Capitán no encontrado.', 404);
                }
                $stmtCap->close();
                if ($ocupado) throw new Exception('El capitán ya está asignado a otra embarcación.', 409);
            }

            $stmt = $this->db->prepare("UPDATE embarcacion SET id_capitan = ? WHERE id = ?");
            $stmt->bind_param("ii", $idCapitan, $id);
            $stmt->execute();
            $stmt->close();

            $this->db->commit();
            responderJson(['exito' => true, 'mensaje' => 'Capitán actualizado correctamente.', 'id' => $id, 'id_capitan' => $idCapitan], 200);
        } catch (Exception $e) {
            $this->db->rollback();
            $code = ($e->getCode() >= 400 && $e->getCode() < 600) ? $e->getCode() : 500;
            responderError($e->getMessage(), $code);
        }
    }

    public function actualizarPasajeros(int $id): void {
        exigirAdmin();
        $d = leerJsonBody();
        $p1 = !empty($d['id_pasajero']) ? (int)$d['id_pasajero'] : null;
        $p2 = !empty($d['id_pasajero2']) ? (int)$d['id_pasajero2'] : null;
        $p3 = !empty($d['id_pasajero3']) ? (int)$d['id_pasajero3'] : null;

        $pasajeros = array_filter([$p1, $p2, $p3]);
        if (count($pasajeros) !== count(array_unique($pasajeros))) {
            responderError('No se puede asignar el mismo pasajero dos veces.', 400);
        }

        try {
            $this->db->begin_transaction();
            $resLock = $this->db->query("SELECT id, nombre, id_pasajero, id_pasajero2, id_pasajero3 FROM embarcacion FOR UPDATE");
            $existe = false;
            $ocupados = [];

            while ($row = $resLock->fetch_assoc()) {
                if ((int)$row['id'] === $id) {
                    $existe = true;
                } else {
                    foreach (['id_pasajero', 'id_pasajero2', 'id_pasajero3'] as $col) {
                        if (!empty($row[$col])) $ocupados[(int)$row[$col]] = $row['nombre'];
                    }
                }
            }
            $resLock->free();

            if (!$existe) throw new Exception('Embarcación no encontrada.', 404);

            foreach ($pasajeros as $pid) {
                $stmtP = $this->db->prepare("SELECT estado FROM pasajero WHERE id = ?");
                $stmtP->bind_param("i", $pid);
                $stmtP->execute();
                $resP = $stmtP->get_result();
                if ($resP->num_rows === 0) {
                    $stmtP->close();
                    throw new Exception("El pasajero ID #{$pid} no existe.", 404);
                }
                if ((int)$resP->fetch_assoc()['estado'] !== 1) {
                    $stmtP->close();
                    throw new Exception("El pasajero ID #{$pid} está inactivo.", 409);
                }
                $stmtP->close();

                if (isset($ocupados[$pid])) {
                    throw new Exception("El pasajero ID #{$pid} ya está asignado a \"{$ocupados[$pid]}\".", 409);
                }
            }

            $stmt = $this->db->prepare("UPDATE embarcacion SET id_pasajero = ?, id_pasajero2 = ?, id_pasajero3 = ? WHERE id = ?");
            $stmt->bind_param("iiii", $p1, $p2, $p3, $id);
            $stmt->execute();
            $stmt->close();

            $this->db->commit();
            responderJson(['exito' => true, 'mensaje' => 'Pasajeros actualizados correctamente.', 'id' => $id], 200);
        } catch (Exception $e) {
            $this->db->rollback();
            $code = ($e->getCode() >= 400 && $e->getCode() < 600) ? $e->getCode() : 500;
            responderError($e->getMessage(), $code);
        }
    }
}