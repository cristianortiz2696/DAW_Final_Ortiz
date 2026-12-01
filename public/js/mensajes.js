const tabla = document.getElementById("tabla");
const usuarioActual = document.getElementById("usuarioActual");
const btnSalir = document.getElementById("btnSalir");

let mensajes = [];

function escapar(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function cargarMensajes() {
  try {
    const res = await fetch("/api/contactos");
    if (res.status === 401) { location.href = "login.html"; return; }
    if (!res.ok) throw new Error("No se pudieron cargar los mensajes");
    mensajes = await res.json();

    if (mensajes.length === 0) {
      tabla.innerHTML = '<tr><td colspan="6" class="text-center">No hay mensajes recibidos</td></tr>';
      return;
    }

    tabla.innerHTML = mensajes.map(m => `
      <tr>
        <td>${escapar(new Date(m.creado).toLocaleString("es-PE"))}</td>
        <td>${escapar(m.nombres)}</td>
        <td>${escapar(m.correo)}</td>
        <td>${escapar(m.direccion)}</td>
        <td style="white-space: pre-wrap;">${escapar(m.comentarios)}</td>
        <td><button class="btn btn-sm btn-danger" data-id="${m.id}">Eliminar</button></td>
      </tr>
    `).join("");
  } catch (error) {
    mostrarToast(error.message, "danger");
  }
}

tabla.addEventListener("click", async (e) => {
  const boton = e.target.closest("button[data-id]");
  if (!boton) return;

  const id = Number(boton.dataset.id);
  const mensaje = mensajes.find(m => m.id === id);
  const confirmado = await confirmarAccion(
    `¿Seguro que deseas eliminar el mensaje de ${mensaje ? mensaje.nombres : "este contacto"}?`
  );
  if (!confirmado) return;

  try {
    const res = await fetch(`/api/contactos/${id}`, { method: "DELETE" });
    if (res.status === 401) { location.href = "login.html"; return; }
    const respuesta = await res.json();
    if (!res.ok) throw new Error(respuesta.error || "No se pudo eliminar el mensaje");

    mostrarToast("Mensaje eliminado", "success");
    cargarMensajes();
  } catch (error) {
    mostrarToast(error.message, "danger");
  }
});

btnSalir.addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  location.href = "login.html";
});

async function iniciar() {
  const res = await fetch("/api/sesion");
  if (!res.ok) { location.href = "login.html"; return; }
  const { usuario } = await res.json();
  usuarioActual.textContent = `Hola, ${usuario.nombre}`;
  cargarMensajes();
}

iniciar();
