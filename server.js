const express = require("express");
const session = require("express-session");
const MySQLStore = require("express-mysql-session")(session);
const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");
const XLSX = require("xlsx");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, "public");

app.set("trust proxy", 1);
app.use(express.json());

const dbConfig = {
  host: process.env.MYSQLHOST,
  port: Number(process.env.MYSQLPORT) || 3306,
  database: process.env.MYSQLDATABASE,
  user: process.env.MYSQLUSER,
  password: process.env.MYSQLPASSWORD
};

const pool = mysql.createPool({ ...dbConfig, waitForConnections: true, connectionLimit: 10 });

const sessionStore = new MySQLStore(dbConfig);

app.use(session({
  store: sessionStore,
  secret: process.env.SESSION_SECRET || "cambia-esta-clave-en-produccion",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 2
  }
}));

function requireAuth(req, res, next) {
  if (req.session.usuario) return next();
  res.status(401).json({ error: "Debes iniciar sesión" });
}

const paginasAdmin = ["alumnos.html", "gestion-cursos.html", "panel.html", "mensajes.html"];
for (const pagina of paginasAdmin) {
  app.get(`/${pagina}`, (req, res) => {
    if (!req.session.usuario) return res.redirect("/login.html");
    res.sendFile(path.join(PUBLIC, pagina));
  });
}

app.use(express.static(PUBLIC));

function idValido(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const MAX_INTENTOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;
const intentosFallidos = new Map();

function claveIntento(req, usuario) {
  return `${usuario.toLowerCase()}|${req.ip}`;
}

function registrarFallo(clave) {
  const estado = intentosFallidos.get(clave) || { fallos: 0, bloqueadoHasta: 0 };
  estado.fallos++;
  if (estado.fallos >= MAX_INTENTOS) {
    estado.bloqueadoHasta = Date.now() + BLOQUEO_MS;
    estado.fallos = 0;
  }
  intentosFallidos.set(clave, estado);
}

app.post("/api/login", async (req, res) => {
  const usuario = String(req.body.usuario ?? "").trim();
  const clave = String(req.body.clave ?? "");
  if (!usuario || !clave) {
    return res.status(400).json({ error: "Completa el usuario y la contraseña" });
  }

  const intentoKey = claveIntento(req, usuario);
  const estado = intentosFallidos.get(intentoKey);
  if (estado && estado.bloqueadoHasta > Date.now()) {
    const minutos = Math.ceil((estado.bloqueadoHasta - Date.now()) / 60000);
    return res.status(429).json({
      error: `Demasiados intentos fallidos. Intenta de nuevo en ${minutos} minuto(s)`
    });
  }

  try {
    const [filas] = await pool.execute(
      "SELECT id, usuario, nombre, clave_hash FROM usuarios WHERE usuario = ?",
      [usuario]
    );
    const registro = filas[0];
    const claveCorrecta = registro ? await bcrypt.compare(clave, registro.clave_hash) : false;

    if (!claveCorrecta) {
      registrarFallo(intentoKey);
      return res.status(401).json({ error: "Usuario o contraseña incorrectos" });
    }

    intentosFallidos.delete(intentoKey);
    req.session.regenerate((error) => {
      if (error) {
        console.error(error);
        return res.status(500).json({ error: "Error al iniciar sesión" });
      }
      req.session.usuario = { id: registro.id, usuario: registro.usuario, nombre: registro.nombre };
      res.json({ usuario: req.session.usuario });
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al iniciar sesión" });
  }
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ mensaje: "Sesión cerrada" });
  });
});

app.get("/api/sesion", (req, res) => {
  if (!req.session.usuario) return res.status(401).json({ error: "No hay sesión activa" });
  res.json({ usuario: req.session.usuario });
});

app.post("/api/cambiar-clave", requireAuth, async (req, res) => {
  const actual = String(req.body.actual ?? "");
  const nueva = String(req.body.nueva ?? "");
  if (!actual || !nueva) return res.status(400).json({ error: "Completa ambos campos" });
  if (nueva.length < 6) {
    return res.status(400).json({ error: "La nueva contraseña debe tener al menos 6 caracteres" });
  }

  try {
    const [filas] = await pool.execute("SELECT clave_hash FROM usuarios WHERE id = ?", [req.session.usuario.id]);
    const correcta = filas[0] ? await bcrypt.compare(actual, filas[0].clave_hash) : false;
    if (!correcta) return res.status(401).json({ error: "La contraseña actual no es correcta" });

    const hash = await bcrypt.hash(nueva, 10);
    await pool.execute("UPDATE usuarios SET clave_hash = ? WHERE id = ?", [hash, req.session.usuario.id]);
    res.json({ mensaje: "Contraseña actualizada correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al cambiar la contraseña" });
  }
});

async function crearAdminInicial() {
  const usuario = process.env.ADMIN_USUARIO;
  const clave = process.env.ADMIN_CLAVE;
  const nombre = process.env.ADMIN_NOMBRE || "Administrador";
  if (!usuario || !clave) {
    console.log("ADMIN_USUARIO y ADMIN_CLAVE no están definidos: no se creó ningún administrador");
    return;
  }

  const [filas] = await pool.execute("SELECT id FROM usuarios WHERE usuario = ?", [usuario]);
  if (filas.length > 0) return;

  const hash = await bcrypt.hash(clave, 10);
  await pool.execute(
    "INSERT INTO usuarios (usuario, nombre, clave_hash) VALUES (?, ?, ?)",
    [usuario, nombre, hash]
  );
  console.log(`Administrador "${usuario}" creado`);
}

app.get("/api/resumen", requireAuth, async (req, res) => {
  try {
    const [[resumen]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM alumnos) AS alumnos,
        (SELECT COUNT(*) FROM cursos) AS cursos,
        (SELECT COUNT(*) FROM matriculas) AS matriculas,
        (SELECT COUNT(*) FROM contactos) AS mensajes
    `);
    res.json(resumen);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al obtener el resumen" });
  }
});

function limpiarAlumno(datos) {
  return {
    dni: String(datos.dni ?? "").trim(),
    nombres: String(datos.nombres ?? "").trim(),
    correo: String(datos.correo ?? "").trim(),
    celular: String(datos.celular ?? "").trim(),
    cursos: Array.isArray(datos.cursos)
      ? [...new Set(datos.cursos.map(Number))].filter(n => Number.isInteger(n) && n > 0)
      : []
  };
}

function validarAlumno(d) {
  if (!/^\d{8}$/.test(d.dni)) return "El DNI debe tener 8 dígitos";
  if (!d.nombres) return "El nombre es obligatorio";
  if (!/^\S+@\S+\.\S+$/.test(d.correo)) return "El correo no es válido";
  if (d.celular && !/^\d{9}$/.test(d.celular)) return "El celular debe tener exactamente 9 números";
  if (d.cursos.length === 0) return "Selecciona al menos un curso";
  return null;
}

async function guardarMatriculas(conexion, alumnoId, cursos) {
  await conexion.query(
    "INSERT INTO matriculas (alumno_id, curso_id) VALUES ?",
    [cursos.map(cursoId => [alumnoId, cursoId])]
  );
}

function responderErrorAlumno(error, res) {
  if (error.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ error: "Ya existe un alumno con ese DNI" });
  }
  if (error.code === "ER_NO_REFERENCED_ROW_2") {
    return res.status(400).json({ error: "Uno de los cursos seleccionados no existe" });
  }
  console.error(error);
  res.status(500).json({ error: "Error al guardar el alumno" });
}

async function obtenerAlumnosConCursos() {
  const [alumnos] = await pool.query(
    "SELECT id, dni, nombres, correo, celular FROM alumnos ORDER BY id DESC"
  );
  const [matriculas] = await pool.query(
    "SELECT m.alumno_id, c.id, c.nombre FROM matriculas m JOIN cursos c ON c.id = m.curso_id ORDER BY c.nombre"
  );

  const cursosPorAlumno = new Map();
  for (const m of matriculas) {
    if (!cursosPorAlumno.has(m.alumno_id)) cursosPorAlumno.set(m.alumno_id, []);
    cursosPorAlumno.get(m.alumno_id).push({ id: m.id, nombre: m.nombre });
  }
  return alumnos.map(a => ({ ...a, cursos: cursosPorAlumno.get(a.id) ?? [] }));
}

app.get("/api/alumnos", requireAuth, async (req, res) => {
  try {
    res.json(await obtenerAlumnosConCursos());
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al obtener los alumnos" });
  }
});

app.get("/api/alumnos/exportar", requireAuth, async (req, res) => {
  try {
    const alumnos = await obtenerAlumnosConCursos();
    const filas = alumnos.map(a => ({
      DNI: a.dni,
      "Apellidos y Nombres": a.nombres,
      Correo: a.correo,
      Celular: a.celular ?? "",
      Cursos: a.cursos.map(c => c.nombre).join(", ")
    }));

    const hoja = XLSX.utils.json_to_sheet(filas, {
      header: ["DNI", "Apellidos y Nombres", "Correo", "Celular", "Cursos"]
    });
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Alumnos");
    const archivo = XLSX.write(libro, { type: "buffer", bookType: "xlsx" });

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", 'attachment; filename="alumnos.xlsx"');
    res.send(archivo);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al exportar los alumnos" });
  }
});

app.post("/api/alumnos", requireAuth, async (req, res) => {
  const datos = limpiarAlumno(req.body);
  const error = validarAlumno(datos);
  if (error) return res.status(400).json({ error });

  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    const [resultado] = await conexion.execute(
      "INSERT INTO alumnos (dni, nombres, correo, celular) VALUES (?, ?, ?, ?)",
      [datos.dni, datos.nombres, datos.correo, datos.celular]
    );
    await guardarMatriculas(conexion, resultado.insertId, datos.cursos);
    await conexion.commit();
    res.status(201).json({ id: resultado.insertId, ...datos });
  } catch (error) {
    await conexion.rollback();
    responderErrorAlumno(error, res);
  } finally {
    conexion.release();
  }
});

app.put("/api/alumnos/:id", requireAuth, async (req, res) => {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ error: "ID no válido" });

  const datos = limpiarAlumno(req.body);
  const error = validarAlumno(datos);
  if (error) return res.status(400).json({ error });

  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    const [resultado] = await conexion.execute(
      "UPDATE alumnos SET dni = ?, nombres = ?, correo = ?, celular = ? WHERE id = ?",
      [datos.dni, datos.nombres, datos.correo, datos.celular, id]
    );
    if (resultado.affectedRows === 0) {
      await conexion.rollback();
      return res.status(404).json({ error: "Alumno no encontrado" });
    }
    await conexion.execute("DELETE FROM matriculas WHERE alumno_id = ?", [id]);
    await guardarMatriculas(conexion, id, datos.cursos);
    await conexion.commit();
    res.json({ id, ...datos });
  } catch (error) {
    await conexion.rollback();
    responderErrorAlumno(error, res);
  } finally {
    conexion.release();
  }
});

app.delete("/api/alumnos/:id", requireAuth, async (req, res) => {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ error: "ID no válido" });

  try {
    const [resultado] = await pool.execute("DELETE FROM alumnos WHERE id = ?", [id]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Alumno no encontrado" });
    }
    res.json({ mensaje: "Alumno eliminado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al eliminar el alumno" });
  }
});

function limpiarCurso(datos) {
  return {
    nombre: String(datos.nombre ?? "").trim(),
    descripcion: String(datos.descripcion ?? "").trim()
  };
}

function validarCurso(c) {
  if (!c.nombre) return "El nombre del curso es obligatorio";
  if (c.nombre.length > 100) return "El nombre no puede tener más de 100 caracteres";
  if (c.descripcion.length > 255) return "La descripción no puede tener más de 255 caracteres";
  return null;
}

app.get("/api/cursos", async (req, res) => {
  try {
    const [filas] = await pool.query("SELECT id, nombre, descripcion FROM cursos ORDER BY nombre");
    res.json(filas);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al obtener los cursos" });
  }
});

app.post("/api/cursos", requireAuth, async (req, res) => {
  const datos = limpiarCurso(req.body);
  const error = validarCurso(datos);
  if (error) return res.status(400).json({ error });

  try {
    const [resultado] = await pool.execute(
      "INSERT INTO cursos (nombre, descripcion) VALUES (?, ?)",
      [datos.nombre, datos.descripcion]
    );
    res.status(201).json({ id: resultado.insertId, ...datos });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Ya existe un curso con ese nombre" });
    }
    console.error(error);
    res.status(500).json({ error: "Error al registrar el curso" });
  }
});

app.put("/api/cursos/:id", requireAuth, async (req, res) => {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ error: "ID no válido" });

  const datos = limpiarCurso(req.body);
  const error = validarCurso(datos);
  if (error) return res.status(400).json({ error });

  try {
    const [resultado] = await pool.execute(
      "UPDATE cursos SET nombre = ?, descripcion = ? WHERE id = ?",
      [datos.nombre, datos.descripcion, id]
    );
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Curso no encontrado" });
    }
    res.json({ id, ...datos });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Ya existe un curso con ese nombre" });
    }
    console.error(error);
    res.status(500).json({ error: "Error al actualizar el curso" });
  }
});

app.delete("/api/cursos/:id", requireAuth, async (req, res) => {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ error: "ID no válido" });

  try {
    const [[{ total }]] = await pool.execute(
      "SELECT COUNT(*) AS total FROM matriculas WHERE curso_id = ?",
      [id]
    );
    if (total > 0) {
      return res.status(409).json({
        error: `No se puede eliminar: el curso tiene ${total} alumno(s) inscrito(s)`
      });
    }

    const [resultado] = await pool.execute("DELETE FROM cursos WHERE id = ?", [id]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Curso no encontrado" });
    }
    res.json({ mensaje: "Curso eliminado" });
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({ error: "No se puede eliminar: el curso tiene alumnos inscritos" });
    }
    console.error(error);
    res.status(500).json({ error: "Error al eliminar el curso" });
  }
});

app.post("/api/contactos", async (req, res) => {
  const nombres = String(req.body.nombres ?? "").trim();
  const direccion = String(req.body.direccion ?? "").trim();
  const correo = String(req.body.correo ?? "").trim();
  const comentarios = String(req.body.comentarios ?? "").trim();

  if (!nombres) return res.status(400).json({ error: "El nombre es obligatorio" });
  if (!/^\S+@\S+\.\S+$/.test(correo)) return res.status(400).json({ error: "El correo no es válido" });
  if (!comentarios) return res.status(400).json({ error: "Escribe un comentario" });

  try {
    await pool.execute(
      "INSERT INTO contactos (nombres, direccion, correo, comentarios) VALUES (?, ?, ?, ?)",
      [nombres, direccion, correo, comentarios]
    );
    res.status(201).json({ mensaje: "Mensaje enviado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al enviar el mensaje" });
  }
});

app.get("/api/contactos", requireAuth, async (req, res) => {
  try {
    const [filas] = await pool.query(
      "SELECT id, nombres, direccion, correo, comentarios, creado FROM contactos ORDER BY creado DESC, id DESC"
    );
    res.json(filas);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al obtener los mensajes" });
  }
});

app.delete("/api/contactos/:id", requireAuth, async (req, res) => {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ error: "ID no válido" });

  try {
    const [resultado] = await pool.execute("DELETE FROM contactos WHERE id = ?", [id]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Mensaje no encontrado" });
    }
    res.json({ mensaje: "Mensaje eliminado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al eliminar el mensaje" });
  }
});

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "Ruta no encontrada" });
  }
  res.status(404).sendFile(path.join(PUBLIC, "404.html"));
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
  crearAdminInicial().catch((error) => console.error("Error al crear el administrador:", error));
});
