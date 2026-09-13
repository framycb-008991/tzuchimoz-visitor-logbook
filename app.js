const config = window.APP_CONFIG || {};
const isConfigured = config.SUPABASE_URL?.startsWith("https://") && !config.SUPABASE_ANON_KEY?.startsWith("YOUR_");
const client = isConfigured ? window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY) : null;

const views = document.querySelectorAll(".view");
const navButtons = document.querySelectorAll(".nav-link");
const checkinForm = document.querySelector("#checkinForm");
const eventSelect = document.querySelector("#eventId");
const eventFilter = document.querySelector("#eventFilter");
const setupNotice = document.querySelector("#setupNotice");
const formMessage = document.querySelector("#formMessage");
let events = [];
let attendees = [];

function showView(id) {
  views.forEach((view) => view.classList.toggle("active", view.id === id));
  navButtons.forEach((button) => button.classList.toggle("active", button.dataset.view === id));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (id === "admin") refreshSession();
}

navButtons.forEach((button) => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelector("#newCheckin").addEventListener("click", () => showView("check-in"));

function safeText(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

function setEventsOptions() {
  eventSelect.innerHTML = '<option value="">Select an event</option>' + events.map((event) =>
    `<option value="${event.id}">${safeText(event.title)} — ${safeText(event.location)}</option>`
  ).join("");
  eventFilter.innerHTML = '<option value="">All events</option>' + events.map((event) =>
    `<option value="${event.id}">${safeText(event.title)}</option>`
  ).join("");
}

async function loadEvents() {
  if (!client) {
    setupNotice.hidden = false;
    eventSelect.innerHTML = '<option value="">Connect Supabase to load events</option>';
    document.querySelector("#submitButton").disabled = true;
    return;
  }
  const { data, error } = await client.from("events").select("id,title,date,location,category").order("date", { ascending: true });
  if (error) {
    formMessage.textContent = `Could not load events: ${error.message}`;
    return;
  }
  events = data || [];
  setEventsOptions();
}

checkinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!client) return;
  const submitButton = document.querySelector("#submitButton");
  const values = Object.fromEntries(new FormData(checkinForm));
  submitButton.disabled = true;
  submitButton.firstChild.textContent = "Saving… ";
  formMessage.textContent = "";
  const { error } = await client.from("attendees").insert(values);
  submitButton.disabled = false;
  submitButton.firstChild.textContent = "Complete check-in ";
  if (error) {
    formMessage.textContent = `Check-in was not saved: ${error.message}`;
    return;
  }
  const selectedEvent = events.find((item) => item.id === values.event_id);
  document.querySelector("#successDetails").textContent = selectedEvent
    ? `You are checked in for ${selectedEvent.title} at ${selectedEvent.location}.`
    : "Your visit has been recorded successfully.";
  checkinForm.reset();
  showView("success");
});

document.querySelector("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = document.querySelector("#loginMessage");
  if (!client) {
    message.textContent = "Connect Supabase before signing in.";
    return;
  }
  const values = Object.fromEntries(new FormData(event.currentTarget));
  message.textContent = "Signing in…";
  const { error } = await client.auth.signInWithPassword(values);
  if (error) {
    message.textContent = error.message;
    return;
  }
  message.textContent = "";
  await refreshSession();
});

document.querySelector("#signOutButton").addEventListener("click", async () => {
  await client?.auth.signOut();
  await refreshSession();
});

async function refreshSession() {
  const loginPanel = document.querySelector("#loginPanel");
  const dashboardPanel = document.querySelector("#dashboardPanel");
  const signOutButton = document.querySelector("#signOutButton");
  if (!client) {
    loginPanel.hidden = false;
    dashboardPanel.hidden = true;
    return;
  }
  const { data } = await client.auth.getSession();
  const signedIn = Boolean(data.session);
  loginPanel.hidden = signedIn;
  dashboardPanel.hidden = !signedIn;
  signOutButton.hidden = !signedIn;
  if (signedIn) await loadAttendees();
}

async function loadAttendees() {
  const { data, error } = await client.from("attendees").select("id,full_name,email,organization,visitor_type,check_in_time,event_id,events(title)").order("check_in_time", { ascending: false });
  if (error) {
    document.querySelector("#visitorRows").innerHTML = `<tr><td colspan="5" class="empty">${safeText(error.message)}</td></tr>`;
    return;
  }
  attendees = data || [];
  renderDashboard();
}

function renderDashboard() {
  const selectedEvent = eventFilter.value;
  const filtered = selectedEvent ? attendees.filter((item) => item.event_id === selectedEvent) : attendees;
  const organizations = new Set(filtered.map((item) => item.organization?.trim()).filter(Boolean));
  const typeCounts = filtered.reduce((counts, item) => ({ ...counts, [item.visitor_type]: (counts[item.visitor_type] || 0) + 1 }), {});
  const topType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";
  document.querySelector("#totalVisitors").textContent = filtered.length;
  document.querySelector("#totalOrganizations").textContent = organizations.size;
  document.querySelector("#topVisitorType").textContent = topType;
  document.querySelector("#recordCount").textContent = `${filtered.length} ${filtered.length === 1 ? "record" : "records"}`;
  document.querySelector("#visitorRows").innerHTML = filtered.length ? filtered.map((item) => `
    <tr><td><strong>${safeText(item.full_name)}</strong><small>${safeText(item.email)}</small></td>
    <td>${safeText(item.organization || "—")}</td><td>${safeText(item.visitor_type)}</td>
    <td>${safeText(item.events?.title || "—")}</td><td>${new Date(item.check_in_time).toLocaleString()}</td></tr>`).join("")
    : '<tr><td colspan="5" class="empty">No visitor records found.</td></tr>';
}

eventFilter.addEventListener("change", renderDashboard);
document.querySelector("#exportButton").addEventListener("click", () => {
  const filtered = eventFilter.value ? attendees.filter((item) => item.event_id === eventFilter.value) : attendees;
  const cells = [["Full name", "Email", "Organization", "Visitor type", "Event", "Check-in time"], ...filtered.map((item) => [item.full_name, item.email, item.organization, item.visitor_type, item.events?.title, item.check_in_time])];
  const csv = cells.map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = `visitor-log-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
});

loadEvents();
