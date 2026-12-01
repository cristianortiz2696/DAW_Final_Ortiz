const lista = document.getElementById("listaCursos");

function escapar(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function cargarCursos() {
  try {
    const res = await fetch("/api/cursos");
    if (!res.ok) throw new Error("No se pudieron cargar los cursos");
    const cursos = await res.json();

    if (cursos.length === 0) {
      lista.innerHTML = '<p class="text-center">Por el momento no hay cursos disponibles.</p>';
      return;
    }

    lista.innerHTML = cursos.map(c => `
      <div class="col-md-6 col-lg-4">
        <div class="card h-100 shadow-sm">
          <div class="card-body">
            <h5 class="card-title">${escapar(c.nombre)}</h5>
            <p class="card-text">${escapar(c.descripcion)}</p>
          </div>
        </div>
      </div>
    `).join("");
  } catch (error) {
    lista.innerHTML = `<p class="text-center text-danger">${escapar(error.message)}</p>`;
  }
}

cargarCursos();
