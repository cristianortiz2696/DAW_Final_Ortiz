const API = "/api/alumnos";

const form = document.getElementById("formulario");
const inputId = document.getElementById("id");
const inputDni = document.getElementById("dni");
const inputNombres = document.getElementById("nombres");
const inputCorreo = document.getElementById("correo");
const inputCelular = document.getElementById("celular");
const contenedorCursos = document.getElementById("listaCursos");
const btnGuardar = document.getElementById("btnGuardar");
const btnCancelar = document.getElementById("btnCancelar");
const tabla = document.getElementById("tabla");
const usuarioActual = document.getElementById("usuarioActual");
const btnSalir = document.getElementById("btnSalir");
const buscar = document.getElementById("buscar");
const filtroCurso = document.getElementById("filtroCurso");

let alumnos = [];

function escapar(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cursosSeleccionados() {
  return [...contenedorCursos.querySelectorAll("input[type=checkbox]:checked")].map(c => Number(c.value));
}

function marcarCursos(ids) {
  contenedorCursos.querySelectorAll("input[type=checkbox]").forEach(c => {
    c.checked = ids.includes(Number(c.value));
  });
}

async function cargarCursosDisponibles() {
  try {
    const res = await fetch("/api/cursos");
    if (!res.ok) throw new Error("No se pudieron cargar los cursos");
    const cursos = await res.json();

    if (cursos.length === 0) {
      contenedorCursos.innerHTML = '<span class="text-muted small">No hay cursos registrados. Agrégalos primero en "Gestionar cursos".</span>';
    } else {
      contenedorCursos.innerHTML = cursos.map(c => `
        <div class="form-check form-check-inline">
          <input class="form-check-input" type="checkbox" id="curso-${c.id}" value="${c.id}">
          <label class="form-check-label" for="curso-${c.id}">${escapar(c.nombre)}</label>
        </div>
      `).join("");
    }

    filtroCurso.innerHTML = '<option value="">Todos los cursos</option>' +
      cursos.map(c => `<option value="${c.id}">${escapar(c.nombre)}</option>`).join("");
  } catch (error) {
    mostrarToast(error.message, "danger");
  }
}

function renderTabla() {
  const texto = buscar.value.trim().toLowerCase();
  const curso = filtroCurso.value;

  const visibles = alumnos.filter(a =>
    (!texto || a.nombres.toLowerCase().includes(texto) || a.dni.includes(texto)) &&
    (!curso || a.cursos.some(c => String(c.id) === curso))
  );

  if (alumnos.length === 0) {
    tabla.innerHTML = '<tr><td colspan="6" class="text-center">No hay alumnos registrados</td></tr>';
    return;
  }
  if (visibles.length === 0) {
    tabla.innerHTML = '<tr><td colspan="6" class="text-center">No se encontraron alumnos con ese criterio</td></tr>';
    return;
  }

  tabla.innerHTML = visibles.map(a => {
    const cursos = a.cursos.length
      ? a.cursos.map(c => escapar(c.nombre)).join(", ")
      : '<span class="text-muted">Sin cursos</span>';
    return `
    <tr>
      <td>${escapar(a.dni)}</td>
      <td>${escapar(a.nombres)}</td>
      <td>${escapar(a.correo)}</td>
      <td>${escapar(a.celular)}</td>
      <td>${cursos}</td>
      <td>
        <button class="btn btn-sm btn-primary me-1" data-accion="editar" data-id="${a.id}">Editar</button>
        <button class="btn btn-sm btn-danger" data-accion="eliminar" data-id="${a.id}">Eliminar</button>
      </td>
    </tr>`;
  }).join("");
}

async function cargarAlumnos() {
  try {
    const res = await fetch(API);
    if (res.status === 401) { location.href = "login.html"; return; }
    if (!res.ok) throw new Error("No se pudo obtener la lista de alumnos");
    alumnos = await res.json();
    renderTabla();
  } catch (error) {
    mostrarToast(error.message, "danger");
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const datos = {
    dni: inputDni.value.trim(),
    nombres: inputNombres.value.trim(),
    correo: inputCorreo.value.trim(),
    celular: inputCelular.value.trim(),
    cursos: cursosSeleccionados()
  };
  const id = inputId.value;

  try {
    const res = await fetch(id ? `${API}/${id}` : API, {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos)
    });
    if (res.status === 401) { location.href = "login.html"; return; }
    const respuesta = await res.json();
    if (!res.ok) throw new Error(respuesta.error || "Error al guardar");

    mostrarToast(id ? "Alumno actualizado correctamente" : "Alumno registrado correctamente", "success");
    limpiarFormulario();
    cargarAlumnos();
  } catch (error) {
    mostrarToast(error.message, "danger");
  }
});

tabla.addEventListener("click", (e) => {
  const boton = e.target.closest("button[data-accion]");
  if (!boton) return;

  const id = Number(boton.dataset.id);
  if (boton.dataset.accion === "editar") editarAlumno(id);
  if (boton.dataset.accion === "eliminar") eliminarAlumno(id);
});

function editarAlumno(id) {
  const alumno = alumnos.find(a => a.id === id);
  if (!alumno) return;

  inputId.value = alumno.id;
  inputDni.value = alumno.dni;
  inputNombres.value = alumno.nombres;
  inputCorreo.value = alumno.correo;
  inputCelular.value = alumno.celular ?? "";
  marcarCursos(alumno.cursos.map(c => c.id));

  btnGuardar.textContent = "Actualizar alumno";
  btnCancelar.classList.remove("d-none");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function eliminarAlumno(id) {
  const alumno = alumnos.find(a => a.id === id);
  const confirmado = await confirmarAccion(
    `¿Seguro que deseas eliminar a ${alumno ? alumno.nombres : "este alumno"}? Sus matrículas también se eliminarán.`
  );
  if (!confirmado) return;

  try {
    const res = await fetch(`${API}/${id}`, { method: "DELETE" });
    if (res.status === 401) { location.href = "login.html"; return; }
    const respuesta = await res.json();
    if (!res.ok) throw new Error(respuesta.error || "Error al eliminar");

    mostrarToast("Alumno eliminado", "success");
    cargarAlumnos();
  } catch (error) {
    mostrarToast(error.message, "danger");
  }
}

function limpiarFormulario() {
  form.reset();
  inputId.value = "";
  btnGuardar.textContent = "Registrar alumno";
  btnCancelar.classList.add("d-none");
}

btnCancelar.addEventListener("click", limpiarFormulario);
buscar.addEventListener("input", renderTabla);
filtroCurso.addEventListener("change", renderTabla);

inputCelular.addEventListener("input", () => {
  inputCelular.value = inputCelular.value.replace(/\D/g, "").slice(0, 9);
});

btnSalir.addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  location.href = "login.html";
});

async function iniciar() {
  const res = await fetch("/api/sesion");
  if (!res.ok) {
    location.href = "login.html";
    return;
  }
  const { usuario } = await res.json();
  usuarioActual.textContent = `Hola, ${usuario.nombre}`;
  await cargarCursosDisponibles();
  cargarAlumnos();
}

iniciar();
