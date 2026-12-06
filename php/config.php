<?php
// Configuración de la conexión a la base de datos MariaDB/MySQL
// Archivo para proyecto escolar simple

$host = 'lerd-mariadb-11-8';       // Servidor de la base de datos
$usuario = 'root';         // Usuario de MariaDB (por defecto en XAMPP es root)
$password = 'lerd';            // Contraseña de MariaDB (por defecto en XAMPP está vacía)
$nombreBD = 'rigofish2'; // Nombre de la base de datos

// Crear conexión
$conexion = new mysqli($host, $usuario, $password, $nombreBD);

// Verificar si hubo error en la conexión
if ($conexion->connect_error) {
    die("Error de conexión: " . $conexion->connect_error);
}

// Establecer codificación UTF-8 para evitar problemas con acentos y ñ
$conexion->set_charset("utf8");

?>
