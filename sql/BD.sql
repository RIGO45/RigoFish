/*M!999999\- enable the sandbox mode */ 
-- MariaDB dump 10.19-11.8.8-MariaDB, for Linux (x86_64)
--
-- Host: 127.0.0.1    Database: rigofish2
-- ------------------------------------------------------
-- Server version	11.8.10-MariaDB-ubu2404

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*M!100616 SET @OLD_NOTE_VERBOSITY=@@NOTE_VERBOSITY, NOTE_VERBOSITY=0 */;

--
-- Table structure for table `capitan`
--

DROP TABLE IF EXISTS `capitan`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `capitan` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombres` varchar(100) NOT NULL,
  `apellido_p` varchar(100) NOT NULL,
  `apellido_m` varchar(100) DEFAULT NULL,
  `telefono` varchar(10) NOT NULL,
  `vencimiento_cartilla` date DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `telefono` (`telefono`)
) ENGINE=InnoDB AUTO_INCREMENT=26 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `capitan`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `capitan` WRITE;
/*!40000 ALTER TABLE `capitan` DISABLE KEYS */;
INSERT INTO `capitan` VALUES
(11,'Rigoberto','Benitez','Aguilar','6161194515','2026-12-16'),
(12,'Carlos','Mendoza','García','6461234567','2028-07-22'),
(13,'Fernando','Ríos','Castro','6462345678','2027-01-04'),
(14,'Roberto','Sánchez','','6463456789','2029-11-10'),
(15,'Guillermo','Navarro','López','6464567890','2027-04-18'),
(21,'Alejandro','Flores','Morales','6460001111','2030-02-28'),
(22,'Daniel','Castillo','Ortiz','6460002222','2026-12-28'),
(23,'Ricardo','Vargas','','6460003333','2026-08-15'),
(24,'Sergio','Romero','Domínguez','6460004444','2027-10-14'),
(25,'Gabriel','Medina','Silva','6460005555','2029-06-30');
/*!40000 ALTER TABLE `capitan` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `embarcacion`
--

DROP TABLE IF EXISTS `embarcacion`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `embarcacion` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `matricula` varchar(30) NOT NULL,
  `estado` enum('activa','inactiva','mantenimiento') NOT NULL DEFAULT 'activa',
  `id_pasajero` int(11) DEFAULT NULL,
  `id_capitan` int(11) DEFAULT NULL,
  `id_pasajero2` int(11) DEFAULT NULL,
  `id_pasajero3` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`),
  UNIQUE KEY `matricula` (`matricula`),
  KEY `fk_embarcacion_capitan` (`id_capitan`) USING BTREE,
  KEY `fk_embarcacion_pasajero` (`id_pasajero`) USING BTREE,
  KEY `fk_embarcacion_pasajero2` (`id_pasajero2`) USING BTREE,
  KEY `fk_embarcacion_pasajero3` (`id_pasajero3`) USING BTREE
) ENGINE=InnoDB AUTO_INCREMENT=23 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `embarcacion`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `embarcacion` WRITE;
/*!40000 ALTER TABLE `embarcacion` DISABLE KEYS */;
INSERT INTO `embarcacion` VALUES
(11,'Sushi Bar','MAT-011','activa',NULL,11,26,NULL),
(16,'Ceviche','MAT-016','activa',NULL,12,22,NULL),
(17,'Cabrilla','MAT-017','activa',24,13,25,NULL),
(18,'Chum Chum','MAT-018','activa',27,14,28,29),
(19,'Fish And Chips','MAT-019','activa',30,15,NULL,NULL),
(20,'Sol','MAT-020','activa',NULL,21,NULL,NULL),
(21,'Fresh One','MAT-021','inactiva',NULL,22,NULL,NULL),
(22,'Luna','MAT-022','inactiva',NULL,23,NULL,NULL);
/*!40000 ALTER TABLE `embarcacion` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `especie`
--

DROP TABLE IF EXISTS `especie`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `especie` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB AUTO_INCREMENT=24 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `especie`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `especie` WRITE;
/*!40000 ALTER TABLE `especie` DISABLE KEYS */;
INSERT INTO `especie` VALUES
(14,'Blanco'),
(19,'Bonita'),
(15,'Cabrilla'),
(20,'Cabrilla Pinta'),
(13,'Curvina'),
(16,'Dorado'),
(11,'Jurel'),
(17,'Lenguado'),
(12,'Mero'),
(21,'Rockot'),
(22,'Tuna'),
(23,'Verdillo'),
(18,'Vieja');
/*!40000 ALTER TABLE `especie` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `grupo`
--

DROP TABLE IF EXISTS `grupo`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `grupo` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `cantidad` int(11) NOT NULL,
  `fecha_llegada` date NOT NULL,
  `fecha_ida` date NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `grupo`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `grupo` WRITE;
/*!40000 ALTER TABLE `grupo` DISABLE KEYS */;
INSERT INTO `grupo` VALUES
(11,10,'2026-09-04','2026-09-07'),
(12,10,'2026-09-07','2026-09-11'),
(16,10,'2026-12-08','2026-12-09');
/*!40000 ALTER TABLE `grupo` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `pasajero`
--

DROP TABLE IF EXISTS `pasajero`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `pasajero` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombres` varchar(100) NOT NULL,
  `apellido_p` varchar(100) NOT NULL,
  `apellido_m` varchar(100) DEFAULT NULL,
  `telefono` varchar(10) NOT NULL,
  `id_grupo` int(11) NOT NULL,
  `estado` tinyint(1) NOT NULL DEFAULT 1,
  `id_especie_favorita` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `telefono` (`telefono`),
  KEY `fk_pasajero_grupo` (`id_grupo`) USING BTREE,
  KEY `fk_pasajero_especie_favorita` (`id_especie_favorita`),
  CONSTRAINT `fk_pasajero_especie_favorita` FOREIGN KEY (`id_especie_favorita`) REFERENCES `especie` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=39 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pasajero`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `pasajero` WRITE;
/*!40000 ALTER TABLE `pasajero` DISABLE KEYS */;
INSERT INTO `pasajero` VALUES
(11,'Juan','Hernández','Pérez','6465550101',11,0,16),
(12,'María','González','Rojas','6465550102',11,0,17),
(13,'Pedro','Sánchez','Torres','6465550103',11,0,22),
(14,'Ana','Martínez','','6465550104',11,0,15),
(15,'Luis','Ramírez','Castro','6465550105',11,0,11),
(16,'Carlos','Flores','Gómez','6465550106',11,0,12),
(17,'Laura','Acosta','Vega','6465550107',11,0,19),
(18,'Jorge','Reyes','','6465550108',11,0,21),
(19,'Patricia','Mendoza','Jiménez','6465550109',11,0,13),
(20,'Gabriel','Aguilar','Silva','6465550110',11,0,23),
(21,'Alejandro','López','Díaz','6465550111',12,1,20),
(22,'Sofía','Morales','García','6465550112',12,1,20),
(23,'Diego','Vázquez','','6465550113',12,1,22),
(24,'Camila','Fernández','Ortiz','6465550114',12,1,14),
(25,'Javier','Ruiz','Mendoza','6465550115',12,1,11),
(26,'Daniela','Castillo','Moreno','6465550116',12,1,18),
(27,'Ricardo','Romero','Navarro','6465550117',12,1,15),
(28,'Valeria','Guerrero','','6465550118',12,1,17),
(29,'Manuel','Medina','Soto','6465550119',12,1,12),
(30,'Elena','Delgado','Vargas','6465550120',12,1,21),
(38,'edede','edede','eded','4432356765',16,1,21);
/*!40000 ALTER TABLE `pasajero` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `pescado`
--

DROP TABLE IF EXISTS `pescado`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `pescado` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `cantidad` int(11) NOT NULL,
  `id_especie` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_pescado_especie` (`id_especie`) USING BTREE
) ENGINE=InnoDB AUTO_INCREMENT=47 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pescado`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `pescado` WRITE;
/*!40000 ALTER TABLE `pescado` DISABLE KEYS */;
INSERT INTO `pescado` VALUES
(11,1,11),
(12,16,11),
(13,8,11),
(14,3,22),
(15,15,11),
(16,7,11),
(17,4,16),
(18,10,11),
(19,6,11),
(20,9,11),
(21,2,15),
(22,14,11),
(23,11,11),
(24,1,19),
(25,8,11),
(26,13,11),
(27,5,11),
(28,3,21),
(29,10,11),
(30,7,11),
(31,1,19),
(32,5,14),
(33,1,19),
(34,1,19),
(35,15,19),
(36,15,19),
(37,15,19),
(38,1,14),
(39,1,14),
(40,1,14),
(41,16,15),
(43,10,11),
(45,15,20);
/*!40000 ALTER TABLE `pescado` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `resultado_pesca`
--

DROP TABLE IF EXISTS `resultado_pesca`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `resultado_pesca` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `fecha` date NOT NULL,
  `peso_kg` int(11) NOT NULL,
  `id_pescado` int(11) NOT NULL,
  `id_embarcacion` int(11) DEFAULT NULL,
  `id_pasajero` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_resultado_pescado` (`id_pescado`) USING BTREE,
  KEY `fk_resultado_pesca_embarcacion` (`id_embarcacion`),
  KEY `fk_resultado_pesca_pasajero` (`id_pasajero`),
  CONSTRAINT `fk_resultado_pesca_embarcacion` FOREIGN KEY (`id_embarcacion`) REFERENCES `embarcacion` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_resultado_pesca_pasajero` FOREIGN KEY (`id_pasajero`) REFERENCES `pasajero` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=47 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `resultado_pesca`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `resultado_pesca` WRITE;
/*!40000 ALTER TABLE `resultado_pesca` DISABLE KEYS */;
INSERT INTO `resultado_pesca` VALUES
(40,'2026-12-07',6,40,16,21),
(41,'2026-12-07',25,41,16,21),
(43,'2026-12-08',25,43,17,24),
(45,'2026-12-08',95,45,17,24);
/*!40000 ALTER TABLE `resultado_pesca` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;

--
-- Table structure for table `usuarios`
--

DROP TABLE IF EXISTS `usuarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `usuarios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `fecha_registro` timestamp NULL DEFAULT current_timestamp(),
  `rol` enum('admin','consultor','capitan') NOT NULL DEFAULT 'consultor',
  `id_capitan` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `usuario` (`usuario`),
  KEY `fk_usuario_capitan` (`id_capitan`),
  CONSTRAINT `fk_usuario_capitan` FOREIGN KEY (`id_capitan`) REFERENCES `capitan` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `usuarios`
--

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
LOCK TABLES `usuarios` WRITE;
/*!40000 ALTER TABLE `usuarios` DISABLE KEYS */;
INSERT INTO `usuarios` VALUES
(3,'admin','$2y$12$bVwcWbyEI8dPWiXupJRgAeCyP41QqlVX4w9SWodtEILu/tY.fY10m','2026-12-08 06:22:26','admin',NULL),
(4,'con','$2y$12$MuNtcysm5QCvigXmvN2zIuk/3q4e3zbP2.m1BR20wnKZ8GNTjTyFa','2026-12-08 06:26:02','consultor',NULL),
(5,'Rigoberto','$2y$12$sKtyIVULABo3.8JcRtzxT.dZPk4.mFXPwDAxvl5Sl3cT0qEtqpcTm','2026-12-08 06:27:00','capitan',11);
/*!40000 ALTER TABLE `usuarios` ENABLE KEYS */;
UNLOCK TABLES;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*M!100616 SET NOTE_VERBOSITY=@OLD_NOTE_VERBOSITY */;

-- Dump completed on 2026-12-08 22:13:55
