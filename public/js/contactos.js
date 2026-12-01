const formContacto = document.getElementById("formContacto");

formContacto.addEventListener("submit", async (e) => {
  e.preventDefault();

  const datos = {
    nombres: document.getElementById("nombres").value.trim(),
    direccion: document.getElementById("direccion").value.trim(),
    correo: document.getElementById("correo").value.trim(),
    comentarios: document.getElementById("comentarios").value.trim()
  };

  try {
    const res = await fetch("/api/contactos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos)
    });
    const respuesta = await res.json();
    if (!res.ok) throw new Error(respuesta.error || "No se pudo enviar el mensaje");

    mostrarToast("¡Gracias! Tu mensaje fue enviado correctamente.", "success");
    formContacto.reset();
  } catch (error) {
    mostrarToast(error.message, "danger");
  }
});
