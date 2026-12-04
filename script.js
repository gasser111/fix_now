const STORAGE_KEY = "fixNowBookings";
const bookingForm = document.getElementById("bookingForm");
const bookingList = document.getElementById("bookingList");
const providerList = document.getElementById("providerList");
const dashboardStats = document.getElementById("dashboardStats");
const serviceSelect = document.getElementById("serviceSelect");
const dateInput = document.getElementById("dateInput");

dateInput.min = new Date().toISOString().split("T")[0];

function getBookings() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveBookings(bookings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function formatDate(value) {
  if (!value) return "";
  return new Date(value + "T00:00:00").toLocaleDateString(undefined, {day:"numeric",month:"short",year:"numeric"});
}
function renderBookings() {
  const bookings = getBookings();
  if (!bookings.length) {
    bookingList.innerHTML = '<div class="empty-state">You don\\'t have any bookings yet. Your requests will appear here.</div>';
    providerList.innerHTML = '<div class="empty-state">No booking requests yet.</div>';
  } else {
    bookingList.innerHTML = bookings.slice().reverse().map(item => `
      <article class="booking-item">
        <div><h3>${escapeHTML(item.service)}</h3><div class="booking-meta">${escapeHTML(item.customer)} · ${escapeHTML(formatDate(item.date))} · ${escapeHTML(item.time)}<br>${escapeHTML(item.phone)}</div></div>
        <span class="status ${item.status}">${escapeHTML(item.status)}</span>
      </article>`).join("");
    providerList.innerHTML = bookings.slice().reverse().map(item => `
      <article class="booking-item">
        <div><h3>${escapeHTML(item.service)} <span class="status ${item.status}">${escapeHTML(item.status)}</span></h3>
          <div class="booking-meta">${escapeHTML(item.customer)} · ${escapeHTML(item.phone)}<br>${escapeHTML(formatDate(item.date))} · ${escapeHTML(item.time)}<br>${escapeHTML(item.description || "No extra details provided.")}</div>
        </div>
        <div class="provider-actions">
          <button class="small-action" data-id="${item.id}" data-status="accepted">Accept</button>
          <button class="small-action" data-id="${item.id}" data-status="completed">Complete</button>
          <button class="small-action" data-id="${item.id}" data-status="cancelled">Cancel</button>
        </div>
      </article>`).join("");
  }
  dashboardStats.innerHTML = [
    ["Total bookings", bookings.length],
    ["Pending", bookings.filter(x => x.status === "pending").length],
    ["Completed", bookings.filter(x => x.status === "completed").length]
  ].map(([label,value]) => `<div class="stat-card"><span>${label}</span><strong>${value}</strong></div>`).join("");
}
bookingForm.addEventListener("submit", event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(bookingForm).entries());
  if (data.date < new Date().toISOString().split("T")[0]) {
    document.getElementById("formMessage").textContent = "Please choose today or a future date.";
    return;
  }
  const bookings = getBookings();
  bookings.push({...data, id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), status:"pending", createdAt:new Date().toISOString()});
  saveBookings(bookings);
  bookingForm.reset();
  document.getElementById("formMessage").textContent = "Your booking request has been saved successfully!";
  renderBookings();
  document.getElementById("my-bookings").scrollIntoView({behavior:"smooth"});
});
providerList.addEventListener("click", event => {
  const button = event.target.closest("button[data-id]");
  if (!button) return;
  const bookings = getBookings();
  const target = bookings.find(item => item.id === button.dataset.id);
  if (!target) return;
  target.status = button.dataset.status;
  saveBookings(bookings);
  renderBookings();
});
document.querySelectorAll("[data-service]").forEach(button => {
  button.addEventListener("click", () => {
    serviceSelect.value = button.dataset.service;
    document.getElementById("book").scrollIntoView({behavior:"smooth"});
  });
});
document.getElementById("menuToggle").addEventListener("click", () => {
  document.querySelector(".topbar nav").classList.toggle("open");
});
document.querySelectorAll(".topbar nav a").forEach(link => link.addEventListener("click", () => {
  document.querySelector(".topbar nav").classList.remove("open");
}));
renderBookings();
