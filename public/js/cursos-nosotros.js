const contenedorCursosNosotros = document.getElementById("cursosNosotros");

function escapar(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

fetch("/api/cursos")
  .then(res => res.json())
  .then(cursos => {
    contenedorCursosNosotros.innerHTML = cursos.map(c => `
      <div class="col-md-4">
        <div class="card h-100 shadow-sm">
          <div class="card-body">
            <h5 class="card-title">${escapar(c.nombre)}</h5>
            <p class="card-text">${escapar(c.descripcion)}</p>
          </div>
        </div>
      </div>`).join("");
  })
  .catch(() => {
    contenedorCursosNosotros.innerHTML = '<p class="text-center text-muted">No se pudieron cargar los cursos.</p>';
  });
