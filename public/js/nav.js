

fetch("/api/sesion")
  .then(res => res.ok)
  .catch(() => false)
  .then(conSesion => {
    document.querySelectorAll(".sesion-admin").forEach(el => {
      el.classList.toggle("d-none", !conSesion);
    });
    document.querySelectorAll(".sesion-anonimo").forEach(el => {
      el.classList.toggle("d-none", conSesion);
    });
  });
