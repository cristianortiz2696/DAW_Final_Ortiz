

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS matriculas;
DROP TABLE IF EXISTS alumnos;
DROP TABLE IF EXISTS cursos;
DROP TABLE IF EXISTS contactos;
DROP TABLE IF EXISTS usuarios;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE alumnos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dni VARCHAR(8) NOT NULL UNIQUE,
  nombres VARCHAR(100) NOT NULL,
  correo VARCHAR(120) NOT NULL,
  celular VARCHAR(15),
  creado TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE cursos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE,
  descripcion VARCHAR(255),
  creado TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE matriculas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  alumno_id INT NOT NULL,
  curso_id INT NOT NULL,
  fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_alumno_curso (alumno_id, curso_id),
  FOREIGN KEY (alumno_id) REFERENCES alumnos(id) ON DELETE CASCADE,
  FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE RESTRICT
);

CREATE TABLE contactos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombres VARCHAR(100) NOT NULL,
  direccion VARCHAR(150),
  correo VARCHAR(120) NOT NULL,
  comentarios TEXT NOT NULL,
  creado TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario VARCHAR(50) NOT NULL UNIQUE,
  nombre VARCHAR(100) NOT NULL,
  clave_hash VARCHAR(255) NOT NULL,
  creado TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO cursos (nombre, descripcion) VALUES
  ('Programación Web', 'Aprende HTML, CSS y JavaScript para crear páginas web interactivas.'),
  ('Diseño Gráfico', 'Creación de logotipos, piezas publicitarias y edición de imágenes.'),
  ('Ofimática Básica', 'Manejo de Word, Excel y PowerPoint para el trabajo y los estudios.');

SHOW TABLES;
SELECT id, nombre FROM cursos;
