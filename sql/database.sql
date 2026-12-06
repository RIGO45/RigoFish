-- Script SQL para crear la base de datos y la tabla de usuarios
-- Ejecutar este archivo en phpMyAdmin o desde la consola de MariaDB

-- Crear base de datos
CREATE DATABASE IF NOT EXISTS proyecto_login
CHARACTER SET utf8mb4
COLLATE utf8mb4_spanish_ci;

USE proyecto_login;

-- Crear tabla de usuarios
CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Insertar un usuario de prueba (usuario: admin, contraseña: 1234)
-- NOTA: En un proyecto real usa password_hash() para guardar contraseñas seguras
INSERT INTO usuarios (usuario, password) VALUES ('admin', '1234');

-- Mostrar los datos creados
SELECT * FROM usuarios;
