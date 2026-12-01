const API = "/api/cursos";

const form = document.getElementById("formulario");
const inputId = document.getElementById("id");
const inputNombre = document.getElementById("nombre");
const inputDescripcion = document.getElementById("descripcion");
const btnGuardar = document.getElementById("btnGuardar");
const btnCancelar = document.getElementById("btnCancelar");
const tabla = document.getElementById("tabla");
const usuarioActual = document.getElementById("usuarioActual");
const btnSalir = document.getElementById("btnSalir");

let cursos = [];

function escapar(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function cargarCursos() {
  try {
    const res = await fetch(API);
    if (res.status === 401) { location.href = "login.html"; return; }
    if (!res.ok) throw new Error("No se pudo obtener la lista de cursos");
    cursos = await res.json();

    if (cursos.length === 0) {
      tabla.innerHTML = '<tr><td colspan="3" class="text-center">No hay cursos registrados</td></tr>';
      return;
    }

    tabla.innerHTML = cursos.map(c => `
      <tr>
        <td>${escapar(c.nombre)}</td>
        <td>${escapar(c.descripcion)}</td>
        <td>
          <button class="btn btn-sm btn-primary me-1" data-accion="editar" data-id="${c.id}">Editar</button>
          <button class="btn btn-sm btn-danger" data-accion="eliminar" data-id="${c.id}">Eliminar</button>
        </td>
      </tr>
    `).join("");
  } catch (error) {
    mostrarToast(error.message, "danger");
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const datos = {
    nombre: inputNombre.value.trim(),
    descripcion: inputDescripcion.value.trim()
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

    mostrarToast(id ? "Curso actualizado correctamente" : "Curso registrado correctamente", "success");
    limpiarFormulario();
    cargarCursos();
  } catch (error) {
    mostrarToast(error.message, "danger");
  }
});

tabla.addEventListener("click", (e) => {
  const boton = e.target.closest("button[data-accion]");
  if (!boton) return;

  const id = Number(boton.dataset.id);
  if (boton.dataset.accion === "editar") editarCurso(id);
  if (boton.dataset.accion === "eliminar") eliminarCurso(id);
});

function editarCurso(id) {
  const curso = cursos.find(c => c.id === id);
  if (!curso) return;

  inputId.value = curso.id;
  inputNombre.value = curso.nombre;
  inputDescripcion.value = curso.descripcion ?? "";

  btnGuardar.textContent = "Actualizar curso";
  btnCancelar.classList.remove("d-none");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function eliminarCurso(id) {
  const curso = cursos.find(c => c.id === id);
  const confirmado = await confirmarAccion(
    `¿Seguro que deseas eliminar el curso "${curso ? curso.nombre : ""}"? Solo se permite si no tiene alumnos inscritos.`
  );
  if (!confirmado) return;

  try {
    const res = await fetch(`${API}/${id}`, { method: "DELETE" });
    if (res.status === 401) { location.href = "login.html"; return; }
    const respuesta = await res.json();
    if (!res.ok) throw new Error(respuesta.error || "Error al eliminar");

    mostrarToast("Curso eliminado", "success");
    cargarCursos();
  } catch (error) {
    mostrarToast(error.message, "danger");
  }
}

function limpiarFormulario() {
  form.reset();
  inputId.value = "";
  btnGuardar.textContent = "Agregar curso";
  btnCancelar.classList.add("d-none");
}

btnCancelar.addEventListener("click", limpiarFormulario);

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
  cargarCursos();
}

iniciar();
