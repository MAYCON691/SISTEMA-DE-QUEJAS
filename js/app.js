// ==============================
// CONFIG
// ==============================
const STORAGE_KEY = "quejas_v2";
const DEFAULT_CENTER = { lat: -16.5000, lng: -68.1500 }; // El Alto aprox.
const DEFAULT_ZOOM = 14;

// Límite recomendado para localStorage (por demo). Base64 crece rápido.
const MAX_FILE_SIZE_MB = 6;

// ==============================
// STATE
// ==============================
let mapa = null;
let marcador = null;
let selectedLatLng = null;

let evidenciaBase64 = null;
let evidenciaTipo = null;      // "image" | "video"
let evidenciaNombre = null;    // nombre del archivo
let evidenciaMime = null;      // mimetype

// ==============================
// HELPERS
// ==============================
function getQuejas() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
}

function setQuejas(arr) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
}

function actualizarContador() {
  const total = getQuejas().length;
  const el = document.getElementById("contadorQuejas");
  if (el) el.innerText = total;
}

function formatLatLng(latlng) {
  if (!latlng) return "No seleccionada";
  return `${latlng.lat.toFixed(6)}, ${latlng.lng.toFixed(6)}`;
}

function setLatLngText(latlng) {
  selectedLatLng = latlng;
  document.getElementById("latlngText").innerText = formatLatLng(latlng);
}

function ensureMap() {
  if (mapa) return;

  mapa = L.map("mapa", { zoomControl: true }).setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], DEFAULT_ZOOM);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap"
  }).addTo(mapa);

  // Click para seleccionar ubicación
  mapa.on("click", (e) => {
    placeMarker(e.latlng);
  });

  // Marcador inicial (opcional) en El Alto
  placeMarker(L.latLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng), false);
  setLatLngText(L.latLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng));
}

function placeMarker(latlng, pan = true) {
  ensureMap();

  if (!marcador) {
    marcador = L.marker([latlng.lat, latlng.lng], { draggable: true }).addTo(mapa);
    marcador.bindPopup("Ubicación del reporte").openPopup();

    marcador.on("dragend", () => {
      const pos = marcador.getLatLng();
      setLatLngText(pos);
    });
  } else {
    marcador.setLatLng([latlng.lat, latlng.lng]);
  }

  setLatLngText(latlng);

  if (pan) {
    mapa.setView([latlng.lat, latlng.lng], Math.max(mapa.getZoom(), 16), { animate: true });
  }
}

// ==============================
// GEOLOCATION
// ==============================
function obtenerUbicacion() {
  ensureMap();

  if (!navigator.geolocation) {
    Swal.fire("No soportado", "Tu navegador no soporta geolocalización.", "warning");
    return;
  }

  Swal.fire({
    title: "Obteniendo ubicación...",
    text: "Espera un momento.",
    allowOutsideClick: false,
    didOpen: () => Swal.showLoading()
  });

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      Swal.close();
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      placeMarker(L.latLng(lat, lng), true);
    },
    (err) => {
      Swal.close();
      Swal.fire(
        "No se pudo obtener la ubicación",
        "Puedes seleccionarla manualmente: haz click en el mapa o arrastra el pin.",
        "warning"
      );
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0
    }
  );
}

// ==============================
// FILE PREVIEW (IMAGE/VIDEO)
// ==============================
function clearPreview() {
  evidenciaBase64 = null;
  evidenciaTipo = null;
  evidenciaNombre = null;
  evidenciaMime = null;

  document.getElementById("previewContainer").innerHTML = "";
  document.getElementById("previewInfo").innerText = "No hay archivo seleccionado.";
  document.getElementById("archivo").value = "";
  document.getElementById("btnQuitarArchivo").disabled = true;
}

function showPreview(file) {
  const container = document.getElementById("previewContainer");
  const info = document.getElementById("previewInfo");
  container.innerHTML = "";

  const url = URL.createObjectURL(file);

  let el;
  if (file.type.startsWith("image/")) {
    evidenciaTipo = "image";
    el = document.createElement("img");
    el.src = url;
    el.className = "preview-media";
    el.alt = "Vista previa";
  } else if (file.type.startsWith("video/")) {
    evidenciaTipo = "video";
    el = document.createElement("video");
    el.src = url;
    el.className = "preview-media";
    el.controls = true;
    el.preload = "metadata";
  } else {
    evidenciaTipo = null;
    info.innerText = "Formato no soportado. Sube una imagen o video.";
    return;
  }

  evidenciaNombre = file.name;
  evidenciaMime = file.type;

  info.innerText = `Archivo: ${file.name} (${(file.size / (1024*1024)).toFixed(2)} MB)`;
  container.appendChild(el);

  document.getElementById("btnQuitarArchivo").disabled = false;
}

// Convierte a base64 para guardar en localStorage (demo)
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ==============================
// INIT
// ==============================
document.addEventListener("DOMContentLoaded", () => {
  actualizarContador();
  ensureMap();

  document.getElementById("btnUbicacion").addEventListener("click", obtenerUbicacion);

  document.getElementById("btnCentrarElAlto").addEventListener("click", () => {
    placeMarker(L.latLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng), true);
  });

  document.getElementById("archivo").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      clearPreview();
      return;
    }

    // Validación tamaño (demo)
    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > MAX_FILE_SIZE_MB) {
      Swal.fire(
        "Archivo muy grande",
        `Para esta demo, sube archivos de máximo ${MAX_FILE_SIZE_MB}MB (localStorage es limitado).`,
        "warning"
      );
      clearPreview();
      return;
    }

    showPreview(file);

    // Guardar base64 para persistencia en localStorage
    try {
      evidenciaBase64 = await fileToBase64(file);
    } catch (err) {
      Swal.fire("Error", "No se pudo leer el archivo.", "error");
      clearPreview();
    }
  });

  document.getElementById("btnQuitarArchivo").addEventListener("click", () => {
    clearPreview();
  });

  document.getElementById("formQueja").addEventListener("submit", async (e) => {
    e.preventDefault();

    const nombre = document.getElementById("nombre").value.trim();
    const tipo = document.getElementById("tipo").value.trim();
    const descripcion = document.getElementById("descripcion").value.trim();

    if (!nombre || !tipo || !descripcion) {
      Swal.fire("Faltan datos", "Completa nombre, tipo y descripción.", "warning");
      return;
    }

    if (!selectedLatLng) {
      Swal.fire(
        "Selecciona ubicación",
        "Haz click en el mapa o usa 'Mi ubicación actual'.",
        "warning"
      );
      return;
    }

    const quejas = getQuejas();

    const nuevaQueja = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      nombre,
      tipo,
      descripcion,
      ubicacion: {
        lat: selectedLatLng.lat,
        lng: selectedLatLng.lng
      },
      evidencia: evidenciaBase64
        ? {
            dataUrl: evidenciaBase64,
            tipo: evidenciaTipo,     // image | video
            nombre: evidenciaNombre,
            mime: evidenciaMime
          }
        : null,
      estado: "Pendiente",
      fechaISO: new Date().toISOString(),
      fechaTexto: new Date().toLocaleString()
    };

    quejas.unshift(nuevaQueja);
    setQuejas(quejas);
    actualizarContador();

    Swal.fire({
      icon: "success",
      title: "Reporte enviado correctamente",
      text: "La Alcaldía revisará su caso.",
      confirmButtonText: "Ok"
    });

    // Reset form
    document.getElementById("formQueja").reset();
    clearPreview();

    // Mantener ubicación (opcional). Si quieres reiniciar ubicación, descomenta:
    // selectedLatLng = null;
    // document.getElementById("latlngText").innerText = "No seleccionada";
  });
});