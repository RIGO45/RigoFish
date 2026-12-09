<?php
require_once __DIR__ . '/php/auth.php';
iniciarSesionSegura();

if (!isset($_SESSION['usuario_id'])) {
    header('Location: index.html');
    exit();
}

readfile(__DIR__ . '/views/dashboard.html');