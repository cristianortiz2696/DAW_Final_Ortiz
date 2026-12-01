const formLogin = document.getElementById("formLogin");
const btnIngresar = document.getElementById("btnIngresar");

fetch("/api/sesion").then(res => {
  if (res.ok) location.href = "panel.html";
});

formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  btnIngresar.disabled = true;

  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usuario: document.getElementById("usuario").value.trim(),
        clave: document.getElementById("clave").value
      })
    });
    const respuesta = await res.json();
    if (!res.ok) throw new Error(respuesta.error || "No se pudo iniciar sesión");

    location.href = "panel.html";
  } catch (error) {
    mostrarToast(error.message, "danger");
    btnIngresar.disabled = false;
  }
});
