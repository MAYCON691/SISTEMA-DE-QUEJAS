/* =========================================================
   SISTEMA OFICIAL DE QUEJAS - PANEL ADMIN PROFESIONAL
   VERSION COMPLETA FINAL 2026
========================================================= */

const STORAGE_KEY = "quejas_v2";

let modalInstance = null;
let currentId = null;
let mapaDetalle = null;
let markerDetalle = null;

/* =========================================================
   STORAGE
========================================================= */

function getQuejas(){
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function setQuejas(arr){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
}

/* =========================================================
   UTILIDADES
========================================================= */

function escapeHTML(str){
  return String(str ?? "")
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

function badgeEstado(estado){
  if (estado === "Resuelto")
    return `<span class="badge bg-success">${estado}</span>`;
  if (estado === "En proceso")
    return `<span class="badge bg-primary">${estado}</span>`;
  return `<span class="badge bg-warning text-dark">${estado}</span>`;
}

/* =========================================================
   KPIs
========================================================= */

function kpis(quejas){
  document.getElementById("kpiTotal").innerText = quejas.length;
  document.getElementById("kpiPendiente").innerText =
    quejas.filter(q => q.estado === "Pendiente").length;
  document.getElementById("kpiResuelto").innerText =
    quejas.filter(q => q.estado === "Resuelto").length;
}

/* =========================================================
   FILTRO
========================================================= */

function filtrarQuejas(quejas){
  const txt = document.getElementById("buscar").value.trim().toLowerCase();
  const estado = document.getElementById("filtroEstado").value;

  return quejas.filter(q => {

    const matchTxt =
      !txt ||
      (q.nombre || "").toLowerCase().includes(txt) ||
      (q.tipo || "").toLowerCase().includes(txt) ||
      (q.descripcion || "").toLowerCase().includes(txt);

    const matchEstado = estado === "Todos" ? true : q.estado === estado;

    return matchTxt && matchEstado;
  });
}

/* =========================================================
   RENDER CARDS
========================================================= */

function renderCards(quejas){

  const container = document.getElementById("cardsContainer");
  const empty = document.getElementById("emptyCards");

  container.innerHTML = "";

  if(!quejas.length){
    empty.innerText = "No hay reportes para mostrar.";
    return;
  }

  empty.innerText = "";

  quejas.slice(0,9).forEach(q => {

    const card = document.createElement("div");
    card.className = "ticket-card";

    card.innerHTML = `
      <div class="card p-3 shadow-sm">
        <div class="d-flex justify-content-between">
          <div>
            <strong>${escapeHTML(q.tipo)}</strong><br>
            <small>${escapeHTML(q.nombre)} • ${escapeHTML(q.fechaTexto || q.fechaISO)}</small>
          </div>
          <div>${badgeEstado(q.estado)}</div>
        </div>

        <p class="mt-2">${escapeHTML(q.descripcion)}</p>

        <div class="d-flex gap-2">
          <button class="btn btn-primary btn-sm ver-btn">Ver</button>
          <button class="btn btn-outline-secondary btn-sm estado-btn">Estado</button>
        </div>
      </div>
    `;

    card.querySelector(".ver-btn")
      .addEventListener("click", () => abrirDetalle(q.id));

    card.querySelector(".estado-btn")
      .addEventListener("click", () => toggleEstadoRapido(q.id));

    container.appendChild(card);
  });
}

/* =========================================================
   RENDER TABLE
========================================================= */

function renderTable(quejas){

  const tbody = document.getElementById("tablaQuejas");
  tbody.innerHTML = "";

  quejas.forEach(q => {

    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${escapeHTML(q.fechaTexto || q.fechaISO)}</td>
      <td>${escapeHTML(q.nombre)}</td>
      <td>${escapeHTML(q.tipo)}</td>
      <td>${escapeHTML(q.descripcion)}</td>
      <td>${badgeEstado(q.estado)}</td>
      <td>
        <button class="btn btn-primary btn-sm ver">Ver</button>
        <button class="btn btn-outline-secondary btn-sm estado">Estado</button>
        <button class="btn btn-outline-danger btn-sm eliminar">Eliminar</button>
      </td>
    `;

    tr.querySelector(".ver").onclick = () => abrirDetalle(q.id);
    tr.querySelector(".estado").onclick = () => toggleEstadoRapido(q.id);
    tr.querySelector(".eliminar").onclick = () => eliminar(q.id);

    tbody.appendChild(tr);
  });

  document.getElementById("totalFiltrado").innerText =
    `Mostrando: ${quejas.length}`;
}

/* =========================================================
   MODAL DETALLE
========================================================= */

function ensureModal(){
  const modalEl = document.getElementById("modalDetalle");
  modalInstance = new bootstrap.Modal(modalEl);
}

function abrirDetalle(id){

  const q = getQuejas().find(x => x.id === id);
  if(!q) return;

  currentId = id;

  document.getElementById("detalleTitulo").innerText =
    `Reporte: ${q.tipo}`;
  document.getElementById("detalleSub").innerText =
    q.fechaTexto || q.fechaISO;
  document.getElementById("dNombre").innerText = q.nombre;
  document.getElementById("dTipo").innerText = q.tipo;
  document.getElementById("dDesc").innerText = q.descripcion;
  document.getElementById("dEstado").innerHTML =
    badgeEstado(q.estado);

 /* ===== EVIDENCIA ===== */

const evid = document.getElementById("dEvidencia");
const evidInfo = document.getElementById("dEvidInfo");

evid.innerHTML = "";
evidInfo.innerHTML = "";

if(q.evidencia && q.evidencia.dataUrl){

  evidInfo.innerHTML = `
    <div><strong>Archivo:</strong> ${q.evidencia.nombre}</div>
    <div><strong>Tipo:</strong> ${q.evidencia.mime}</div>
  `;

  if(q.evidencia.tipo === "image"){
    evid.innerHTML = `<img src="${q.evidencia.dataUrl}">`;
  }

  if(q.evidencia.tipo === "video"){
    evid.innerHTML = `
      <video controls>
        <source src="${q.evidencia.dataUrl}" type="${q.evidencia.mime}">
      </video>
    `;
  }

}else{
  evid.innerHTML = `<div class="text-muted">Sin evidencia adjunta</div>`;
}

  /* ===== MAPA ===== */

  setTimeout(() => {

    if(!mapaDetalle){
      mapaDetalle = L.map("mapaDetalle")
        .setView([-16.5, -68.15], 13);

      L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        { attribution: "© OpenStreetMap" }
      ).addTo(mapaDetalle);
    }

    if(markerDetalle){
      mapaDetalle.removeLayer(markerDetalle);
    }

    if(q.lat && q.lng){
      mapaDetalle.setView([q.lat, q.lng], 16);
      markerDetalle = L.marker([q.lat, q.lng])
        .addTo(mapaDetalle);
    }

    mapaDetalle.invalidateSize();

  }, 300);

  modalInstance.show();
}

/* =========================================================
   CAMBIAR ESTADO DESDE MODAL
========================================================= */

function cambiarEstadoModal(nuevo){

  const quejas = getQuejas();
  const i = quejas.findIndex(q => q.id === currentId);
  if(i === -1) return;

  quejas[i].estado = nuevo;
  setQuejas(quejas);

  abrirDetalle(currentId);
  refrescar();
}

/* =========================================================
   ESTADO RAPIDO
========================================================= */

function toggleEstadoRapido(id){

  const quejas = getQuejas();
  const i = quejas.findIndex(q => q.id === id);
  if(i === -1) return;

  const actual = quejas[i].estado;

  quejas[i].estado =
    actual === "Pendiente"
      ? "En proceso"
      : actual === "En proceso"
        ? "Resuelto"
        : "Pendiente";

  setQuejas(quejas);
  refrescar();
}

/* =========================================================
   ELIMINAR
========================================================= */

function eliminar(id){

  Swal.fire({
    title: "¿Eliminar reporte?",
    icon: "warning",
    showCancelButton: true
  }).then(res => {

    if(!res.isConfirmed) return;

    const nuevas = getQuejas()
      .filter(q => q.id !== id);

    setQuejas(nuevas);
    refrescar();
    modalInstance.hide();
  });
}

/* =========================================================
   PDF PROFESIONAL
========================================================= */
function exportarPDF(){

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  const quejas = getQuejas();

  doc.setFontSize(18);
  doc.setTextColor(0,40,85);
  doc.text("GOBIERNO AUTÓNOMO MUNICIPAL DE EL ALTO",105,15,{align:"center"});

  doc.setFontSize(14);
  doc.text("REPORTE OFICIAL DE QUEJAS CIUDADANAS",105,22,{align:"center"});

  let y = 35;

  quejas.forEach((q,i)=>{

    if(y > 260){
      doc.addPage();
      y = 20;
    }

    doc.setDrawColor(200);
    doc.rect(14,y-5,182,40);

    doc.setFontSize(12);
    doc.setTextColor(0,0,0);

    doc.text(`Reporte Nº ${i+1}`,18,y);
    y+=6;
    doc.text(`Nombre: ${q.nombre}`,18,y);
    y+=6;
    doc.text(`Tipo: ${q.tipo}`,18,y);
    y+=6;
    doc.text(`Estado: ${q.estado}`,18,y);
    y+=6;

    const lines = doc.splitTextToSize(`Descripción: ${q.descripcion}`,170);
    doc.text(lines,18,y);
    y += lines.length*6 + 15;
  });

  doc.save("Reporte_Institucional_El_Alto.pdf");
}

/* =========================================================
   REFRESCAR
========================================================= */

function refrescar(){
  const quejas = getQuejas();
  kpis(quejas);
  const filtradas = filtrarQuejas(quejas);
  renderCards(filtradas);
  renderTable(filtradas);
}

/* =========================================================
   INIT
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

  ensureModal();
  refrescar();

  document.getElementById("btnRefrescar")
    .addEventListener("click", refrescar);

  document.getElementById("buscar")
    .addEventListener("input", refrescar);

  document.getElementById("filtroEstado")
    .addEventListener("change", refrescar);

  document.getElementById("btnBorrarTodo")
    .addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      refrescar();
    });

  document.getElementById("btnExportarPDF")
    .addEventListener("click", exportarPDF);

  /* BOTONES MODAL */
  document.getElementById("btnEstadoPendiente")
    .onclick = () => cambiarEstadoModal("Pendiente");

  document.getElementById("btnEstadoProceso")
    .onclick = () => cambiarEstadoModal("En proceso");

  document.getElementById("btnEstadoResuelto")
    .onclick = () => cambiarEstadoModal("Resuelto");

  document.getElementById("btnEliminar")
    .onclick = () => eliminar(currentId);

});