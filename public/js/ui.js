function escaparHtml(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function mostrarToast(texto, tipo = "success") {
  const estilos = { success: "text-bg-success", danger: "text-bg-danger", warning: "text-bg-warning", info: "text-bg-info" };
  const titulos = { success: "Listo", danger: "Error", warning: "Atención", info: "Aviso" };
  const clave = estilos[tipo] ? tipo : "info";

  let contenedor = document.getElementById("contenedorToast");
  if (!contenedor) {
    contenedor = document.createElement("div");
    contenedor.id = "contenedorToast";
    contenedor.className = "toast-container position-fixed top-0 end-0 p-3";
    contenedor.style.zIndex = "1080";
    document.body.appendChild(contenedor);
  }

  const toast = document.createElement("div");
  toast.className = `toast align-items-center border-0 ${estilos[clave]}`;
  toast.setAttribute("role", "alert");
  toast.setAttribute("aria-live", "assertive");
  toast.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">
        <strong class="d-block">${titulos[clave]}</strong>
        ${escaparHtml(texto)}
      </div>
      <button type="button" class="btn-close ${clave === "warning" ? "" : "btn-close-white"} me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button>
    </div>`;
  contenedor.appendChild(toast);
  toast.addEventListener("hidden.bs.toast", () => toast.remove());
  new bootstrap.Toast(toast, { delay: 3500 }).show();
}

function confirmarAccion(mensaje, opciones = {}) {
  const titulo = opciones.titulo ?? "Confirmar eliminación";
  const textoBoton = opciones.textoBoton ?? "Eliminar";

  return new Promise(resolve => {
    const modal = document.createElement("div");
    modal.className = "modal fade";
    modal.tabIndex = -1;
    modal.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">${escaparHtml(titulo)}</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
          </div>
          <div class="modal-body">${escaparHtml(mensaje)}</div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" data-respuesta="no">Cancelar</button>
            <button type="button" class="btn btn-danger" data-respuesta="si">${escaparHtml(textoBoton)}</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const instancia = new bootstrap.Modal(modal);
    let respondido = false;

    modal.addEventListener("click", (e) => {
      const boton = e.target.closest("button[data-respuesta]");
      if (!boton) return;
      respondido = true;
      instancia.hide();
      resolve(boton.dataset.respuesta === "si");
    });

    modal.addEventListener("hidden.bs.modal", () => {
      if (!respondido) resolve(false);
      modal.remove();
    });

    instancia.show();
  });
}
