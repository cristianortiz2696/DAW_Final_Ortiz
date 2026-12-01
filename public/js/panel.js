const formClave = document.getElementById("formClave");
const usuarioActual = document.getElementById("usuarioActual");
const btnSalir = document.getElementById("btnSalir");

async function cargarResumen() {
  const res = await fetch("/api/resumen");
  if (res.status === 401) { location.href = "login.html"; return; }
  if (!res.ok) return;
  const datos = await res.json();
  document.getElementById("n-alumnos").textContent = datos.alumnos;
  document.getElementById("n-cursos").textContent = datos.cursos;
  document.getElementById("n-matriculas").textContent = datos.matriculas;
  document.getElementById("n-mensajes").textContent = datos.mensajes;
}

formClave.addEventListener("submit", async (e) => {
  e.preventDefault();
  const actual = document.getElementById("claveActual").value;
  const nueva = document.getElementById("claveNueva").value;
  const confirmar = document.getElementById("claveConfirmar").value;

  if (nueva !== confirmar) {
    mostrarToast("Las contraseñas nuevas no coinciden", "danger");
    return;
  }

  try {
    const res = await fetch("/api/cambiar-clave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actual, nueva })
    });
    const respuesta = await res.json();
    if (!res.ok) throw new Error(respuesta.error || "No se pudo cambiar la contraseña");

    mostrarToast(respuesta.mensaje, "success");
    formClave.reset();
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
  cargarResumen();
}

iniciar();
