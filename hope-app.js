"use strict";

const SESSION_KEY = "hopeERPUser";
const PROFILE_KEY = "hopeERPProfile";
const SETTINGS_KEY = "hopeERPSettings";

let currentUser;
try {
  currentUser = JSON.parse(window.sessionStorage.getItem(SESSION_KEY) || "null");
} catch {
  currentUser = null;
}

if (!currentUser || !currentUser.email) {
  window.location.replace("index.html#login");
} else {
  startApplication();
}

function startApplication() {
  const pageHost = document.querySelector("#page-host");
  const appFrame = document.querySelector(".app-frame");
  const searchInput = document.querySelector("#global-search");
  const dialog = document.querySelector("#action-dialog");
  const dialogContent = document.querySelector("#dialog-content");
  const toastRegion = document.querySelector("#toast-region");

  const customers = [
    { name: "Northline Studio", contact: "Maya Chen", email: "maya@northline.example", date: "Dec 08, 2026", orders: 14, value: 12840, status: "Active" },
    { name: "Fieldwork Supply Co.", contact: "Owen Patel", email: "owen@fieldwork.example", date: "Dec 06, 2026", orders: 9, value: 9460, status: "Active" },
    { name: "Goodwell Market", contact: "Elena Ruiz", email: "elena@goodwell.example", date: "Dec 04, 2026", orders: 7, value: 7350, status: "Active" },
    { name: "Common Ground Office", contact: "Sam Brooks", email: "sam@commonground.example", date: "Nov 29, 2026", orders: 4, value: 4280, status: "Review" },
    { name: "Pine & Parcel", contact: "Avery Kim", email: "avery@pineparcel.example", date: "Nov 25, 2026", orders: 3, value: 3190, status: "Active" },
    { name: "Everyday Objects", contact: "Nina Shah", email: "nina@everyday.example", date: "Nov 21, 2026", orders: 2, value: 1880, status: "Inactive" }
  ];
  const orders = [
    { id: "HO-2841", customer: "Northline Studio", date: "Dec 10, 2026", items: 6, total: 1240, status: "Processing" },
    { id: "HO-2840", customer: "Fieldwork Supply Co.", date: "Dec 10, 2026", items: 3, total: 860, status: "Pending" },
    { id: "HO-2839", customer: "Goodwell Market", date: "Dec 09, 2026", items: 8, total: 2160, status: "Shipped" },
    { id: "HO-2838", customer: "Pine & Parcel", date: "Dec 09, 2026", items: 2, total: 485, status: "Delivered" },
    { id: "HO-2837", customer: "Common Ground Office", date: "Dec 08, 2026", items: 5, total: 1390, status: "Pending" },
    { id: "HO-2836", customer: "Northline Studio", date: "Dec 07, 2026", items: 4, total: 720, status: "Delivered" },
    { id: "HO-2835", customer: "Everyday Objects", date: "Dec 06, 2026", items: 3, total: 540, status: "Cancelled" }
  ];
  const inventory = [
    { sku: "HB-104", name: "Recycled paper notebook", category: "Stationery", stock: 18, threshold: 25, updated: "Today, 9:42 AM" },
    { sku: "HB-208", name: "Everyday carry tote", category: "Accessories", stock: 7, threshold: 20, updated: "Today, 8:16 AM" },
    { sku: "HB-311", name: "Desk organizer, oak", category: "Workspace", stock: 42, threshold: 15, updated: "Yesterday" },
    { sku: "HB-415", name: "Ceramic travel mug", category: "Drinkware", stock: 12, threshold: 18, updated: "Yesterday" },
    { sku: "HB-502", name: "Cotton market bag", category: "Accessories", stock: 63, threshold: 20, updated: "Dec 08, 2026" },
    { sku: "HB-607", name: "Weekly planner set", category: "Stationery", stock: 4, threshold: 16, updated: "Dec 07, 2026" }
  ];
  const notifications = [
    { title: "Order HO-2841 is ready for review", text: "Northline Studio placed a new order with 6 line items. Confirm availability before dispatch.", date: "12 minutes ago", category: "Orders", icon: "bag", unread: true },
    { title: "Stock is running low", text: "Everyday carry tote is below its reorder point. There are 7 units remaining.", date: "1 hour ago", category: "Inventory", icon: "box", unread: true },
    { title: "New customer added", text: "Common Ground Office was added to your customer list by your team.", date: "Yesterday, 3:18 PM", category: "Customers", icon: "users", unread: true },
    { title: "Monthly summary is available", text: "Your November operations summary is ready to review in Reports.", date: "Dec 01, 2026", category: "Reports", icon: "chart", unread: false },
    { title: "Workspace update", text: "Scheduled maintenance is planned for Saturday, Dec 12, from 10:00 PM to 11:00 PM.", date: "Nov 28, 2026", category: "Updates", icon: "bell", unread: false }
  ];
  let pageName = "dashboard";
  let activeNotificationTab = "All activity";
  let activeSearch = "";
  let activeStatus = "All statuses";
  let editingProfile = false;

  let savedProfile = {};
  try { savedProfile = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}"); } catch { savedProfile = {}; }
  const profile = {
    name: savedProfile.name || currentUser.name || "Workspace member",
    email: currentUser.email,
    role: savedProfile.role || "Operations manager",
    phone: savedProfile.phone || "",
    company: savedProfile.company || "Hope workspace",
    location: savedProfile.location || ""
  };

  const settingsDefaults = { orderUpdates: true, stockAlerts: true, weeklyDigest: false, compactTables: false };
  let settings = { ...settingsDefaults };
  try { settings = { ...settingsDefaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch { settings = { ...settingsDefaults }; }
  if (settings.compactTables) document.body.classList.add("compact-tables");

  const titles = {
    dashboard: "Overview", customers: "Customers", orders: "Orders", inventory: "Inventory",
    reports: "Reports", notifications: "Notifications", profile: "My profile", settings: "Settings"
  };

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function initials(name) {
    return String(name || "U").trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
  }

  function money(value) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
  }

  function setIdentity() {
    document.querySelectorAll("[data-user-name]").forEach((element) => { element.textContent = profile.name; });
    document.querySelectorAll("[data-user-email]").forEach((element) => { element.textContent = profile.email; });
    document.querySelectorAll("[data-user-initials]").forEach((element) => { element.textContent = initials(profile.name); });
  }

  function toast(message) {
    const element = document.createElement("div");
    element.className = "toast";
    element.innerHTML = `<span class="toast-mark"><svg><use href="#i-check"></use></svg></span><span>${escapeHTML(message)}</span>`;
    toastRegion.append(element);
    window.setTimeout(() => element.remove(), 3300);
  }

  function icon(name) {
    const icons = { grid: "grid", users: "users", bag: "bag", box: "box", chart: "chart", bell: "bell", user: "user", settings: "settings", plus: "plus", download: "download", clock: "clock", check: "check", search: "search", more: "more" };
    return `<svg aria-hidden="true"><use href="#i-${icons[name] || "grid"}"></use></svg>`;
  }

  function pageHeading(title, description, actions = "") {
    return `<div class="page-heading"><div><p class="eyebrow">Hope ERP / Workspace</p><h1>${title}</h1><p>${description}</p></div><div class="heading-actions">${actions}</div></div>`;
  }

  function demoBanner(text = "This workspace is showing sample operational data. Connect your ERP data source to replace it with live records.") {
    return `<div class="demo-banner"><span class="banner-mark">i</span><span><strong>Sample data</strong> ${text}</span><button class="banner-dismiss" type="button" aria-label="Dismiss sample data notice" data-action="dismiss-banner">&times;</button></div>`;
  }

  function badge(status) {
    const classMap = { Active: "", Delivered: "", Processing: "", Pending: "--pending", Shipped: "--shipped", Cancelled: "--cancelled", Inactive: "--cancelled", Review: "--pending", Low: "--low", Overdue: "--overdue" };
    return `<span class="status-badge${classMap[status] ? ` status-badge${classMap[status]}` : ""}">${escapeHTML(status)}</span>`;
  }

  function pageTableSearch(placeholder = "Search records...") {
    return `<label class="table-search">${icon("search")}<input type="search" data-table-search placeholder="${placeholder}" value="${escapeHTML(activeSearch)}" aria-label="${placeholder}"></label>`;
  }

  function filterSelect(statuses = ["All statuses", "Active", "Inactive"]) {
    return `<select class="filter-select" data-status-filter aria-label="Filter by status">${statuses.map((status) => `<option${activeStatus === status ? " selected" : ""}>${status}</option>`).join("")}</select>`;
  }

  function customersTable(records, compact = false) {
    const rows = records.map((customer, index) => `<tr data-searchable="${escapeHTML(`${customer.name} ${customer.contact} ${customer.email} ${customer.status}`.toLowerCase())}" data-status="${escapeHTML(customer.status)}">
      <td><div class="customer-cell"><span class="mini-avatar mini-avatar--${(index % 4) + 1}">${escapeHTML(initials(customer.name))}</span><span><strong>${escapeHTML(customer.name)}</strong><small class="cell-sub">${escapeHTML(customer.contact)}</small></span></div></td>
      <td>${escapeHTML(customer.email)}</td><td>${escapeHTML(customer.date)}</td><td>${customer.orders}</td><td>${money(customer.value)}</td><td>${badge(customer.status)}</td>
      ${compact ? "" : `<td><button class="row-action" type="button" aria-label="View ${escapeHTML(customer.name)}" data-action="view-customer" data-name="${escapeHTML(customer.name)}">${icon("more")}</button></td>`}
    </tr>`).join("");
    return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Customer</th><th>Email</th><th>Added</th><th>Orders</th><th>Lifetime value</th><th>Status</th>${compact ? "" : "<th></th>"}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function ordersTable(records, compact = false) {
    const rows = records.map((order) => `<tr data-searchable="${escapeHTML(`${order.id} ${order.customer} ${order.status}`.toLowerCase())}" data-status="${escapeHTML(order.status)}">
      <td><strong>${escapeHTML(order.id)}</strong></td><td>${escapeHTML(order.customer)}</td><td>${escapeHTML(order.date)}</td><td>${order.items} items</td><td><strong>${money(order.total)}</strong></td><td>${badge(order.status)}</td>
      ${compact ? "" : `<td><button class="row-action" type="button" aria-label="View ${escapeHTML(order.id)}" data-action="view-order" data-name="${escapeHTML(order.id)}">${icon("more")}</button></td>`}
    </tr>`).join("");
    return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th>${compact ? "" : "<th></th>"}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function filteredRows() {
    const query = activeSearch.trim().toLowerCase();
    pageHost.querySelectorAll("[data-searchable]").forEach((row) => {
      const matchesQuery = !query || row.dataset.searchable.includes(query);
      const matchesStatus = activeStatus === "All statuses" || row.dataset.status === activeStatus;
      row.hidden = !(matchesQuery && matchesStatus);
    });
  }

  function dashboardPage() {
    const now = new Date();
    const today = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(now);
    const firstName = profile.name.split(/\s+/)[0] || "there";
    return `${demoBanner()}<section class="welcome-panel"><div class="welcome-copy"><p class="eyebrow">Your operations at a glance</p><h1>Good ${now.getHours() < 12 ? "morning" : now.getHours() < 17 ? "afternoon" : "evening"}, ${escapeHTML(firstName)}.</h1><p>Here is what is happening across your workspace today.</p></div><div class="welcome-side"><span class="welcome-date">${today}</span><div class="welcome-actions"><button class="button button-secondary" type="button" data-action="go-page" data-page="reports">View reports ${icon("chart")}</button><button class="button button-primary" type="button" data-action="new-order">${icon("plus")} New order</button></div></div></section>
      <section class="stats-grid" aria-label="Workspace overview">
        <article class="stat-card"><div class="stat-top"><span>Revenue this month</span><span class="stat-icon">${icon("chart")}</span></div><div class="stat-value">$48,290 <span class="stat-delta">+8.4%</span></div><div class="stat-foot">Compared with last month</div></article>
        <article class="stat-card"><div class="stat-top"><span>Open orders</span><span class="stat-icon stat-icon--coral">${icon("bag")}</span></div><div class="stat-value">18 <span class="stat-delta stat-delta--muted">6 to review</span></div><div class="stat-foot">Across 12 active customers</div></article>
        <article class="stat-card"><div class="stat-top"><span>Active customers</span><span class="stat-icon stat-icon--blue">${icon("users")}</span></div><div class="stat-value">24 <span class="stat-delta">+3 this month</span></div><div class="stat-foot">2 accounts need follow-up</div></article>
        <article class="stat-card"><div class="stat-top"><span>Items to replenish</span><span class="stat-icon stat-icon--amber">${icon("box")}</span></div><div class="stat-value">4 <span class="stat-delta stat-delta--muted">of 86 SKUs</span></div><div class="stat-foot">Below the reorder threshold</div></article>
      </section>
      <div class="dashboard-grid"><div class="dashboard-column">
        <section class="panel"><header class="panel-header"><div><h2 class="panel-title">Order activity</h2><p class="panel-subtitle">Orders processed over the past 8 months</p></div><span class="chart-caption"><i></i> Orders</span></header><div class="panel-body"><div class="activity-chart"><div class="chart-y"><span>120</span><span>80</span><span>40</span><span>0</span></div><div class="chart-area"><div class="chart-guides"><i></i><i></i><i></i><i></i></div><div class="chart-columns">${[34, 48, 41, 58, 46, 69, 62, 83].map((height, index) => `<div class="chart-month"><i class="chart-bar${index === 7 ? " chart-bar--accent" : ""}" style="height:${height}%"></i></div>`).join("")}</div><div class="chart-labels"><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span></div></div></div></div></section>
        <section class="panel"><header class="panel-header"><div><h2 class="panel-title">Recent orders</h2><p class="panel-subtitle">A quick look at the latest activity</p></div><button class="panel-link" type="button" data-action="go-page" data-page="orders">All orders &rarr;</button></header>${ordersTable(orders.slice(0, 4), true)}</section>
      </div><div class="dashboard-column dashboard-column--side">
        <section class="panel"><header class="panel-header"><h2 class="panel-title">Quick actions</h2></header><div class="panel-body"><div class="quick-actions"><button class="quick-action" type="button" data-action="new-customer"><span class="quick-action-icon">${icon("users")}</span><span class="quick-action-copy"><strong>Add customer</strong><small>Grow your contacts</small></span></button><button class="quick-action" type="button" data-action="new-order"><span class="quick-action-icon quick-action-icon--coral">${icon("bag")}</span><span class="quick-action-copy"><strong>Create order</strong><small>Start a new sale</small></span></button><button class="quick-action" type="button" data-action="go-page" data-page="inventory"><span class="quick-action-icon">${icon("box")}</span><span class="quick-action-copy"><strong>Check stock</strong><small>Review inventory</small></span></button><button class="quick-action" type="button" data-action="go-page" data-page="reports"><span class="quick-action-icon quick-action-icon--coral">${icon("chart")}</span><span class="quick-action-copy"><strong>View reports</strong><small>See performance</small></span></button></div></div></section>
        <section class="panel"><header class="panel-header"><div><h2 class="panel-title">Needs attention</h2><p class="panel-subtitle">Keep today's work moving</p></div></header><div class="list-stack"><div class="list-row"><span class="stat-icon stat-icon--amber">${icon("box")}</span><div class="list-row-content"><strong>4 items running low</strong><p>Review before the next order cycle.</p></div><button class="panel-link" type="button" data-action="go-page" data-page="inventory">Review</button></div><div class="list-row"><span class="stat-icon stat-icon--coral">${icon("bag")}</span><div class="list-row-content"><strong>6 orders to review</strong><p>Two orders have been waiting since yesterday.</p></div><button class="panel-link" type="button" data-action="go-page" data-page="orders">Open</button></div></div></section>
        <section class="panel"><header class="panel-header"><h2 class="panel-title">Workspace note</h2></header><div class="announcement"><span class="announcement-mark">i</span><div><strong>Month-end is coming up</strong><p>Check outstanding orders and stock levels before December close.</p><time>Posted Dec 08, 2026</time></div></div></section>
      </div></div>`;
  }

  function customersPage() {
    return `${demoBanner("Customer records here are example data and are not connected to a shared database.")}${pageHeading("Customers", "Keep account details and customer activity organized in one place.", `<button class="button button-primary" type="button" data-action="new-customer">${icon("plus")} Add customer</button>`)}<div class="page-toolbar"><div class="toolbar-start">${pageTableSearch("Search customers...")}${filterSelect(["All statuses", "Active", "Review", "Inactive"])}</div><div class="toolbar-end"><span class="cell-sub">${customers.length} sample records</span></div></div><section class="panel">${customersTable(customers)}<div class="table-meta"><span>Showing <strong>${customers.length}</strong> example customers</span><span>Customer records are stored in the connected business system</span></div></section>`;
  }

  function ordersPage() {
    return `${demoBanner("Orders created here are temporary examples until a business data service is connected.")}${pageHeading("Orders", "Track incoming requests, fulfillment progress, and customer order history.", `<button class="button button-primary" type="button" data-action="new-order">${icon("plus")} Create order</button>`)}<div class="page-toolbar"><div class="toolbar-start">${pageTableSearch("Search order or customer...")}${filterSelect(["All statuses", "Processing", "Pending", "Shipped", "Delivered", "Cancelled"])}</div><div class="toolbar-end"><span class="cell-sub">${orders.length} sample records</span></div></div><section class="panel">${ordersTable(orders)}<div class="table-meta"><span>Showing <strong>${orders.length}</strong> example orders</span><span>Totals shown in USD</span></div></section>`;
  }

  function inventoryTable(records) {
    return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Item</th><th>SKU</th><th>Category</th><th>In stock</th><th>Reorder point</th><th>Stock level</th><th>Updated</th><th></th></tr></thead><tbody>${records.map((item) => {
      const percentage = Math.min(100, Math.round(item.stock / Math.max(item.threshold * 2, 1) * 100));
      const low = item.stock < item.threshold;
      return `<tr data-searchable="${escapeHTML(`${item.name} ${item.sku} ${item.category}`.toLowerCase())}" data-status="${low ? "Low" : "Healthy"}"><td><strong>${escapeHTML(item.name)}</strong></td><td>${escapeHTML(item.sku)}</td><td>${escapeHTML(item.category)}</td><td><strong>${item.stock}</strong> ${low ? badge("Low") : ""}</td><td>${item.threshold}</td><td><div class="inventory-level"><span class="inventory-track"><i class="${low ? "is-low" : ""}" style="width:${percentage}%"></i></span><small>${low ? "Reorder" : "Healthy"}</small></div></td><td>${escapeHTML(item.updated)}</td><td><button class="row-action" type="button" aria-label="Adjust ${escapeHTML(item.name)} stock" data-action="adjust-stock" data-sku="${escapeHTML(item.sku)}">${icon("more")}</button></td></tr>`;
    }).join("")}</tbody></table></div>`;
  }

  function inventoryPage() {
    const lowCount = inventory.filter((item) => item.stock < item.threshold).length;
    return `${demoBanner("Inventory counts and reorder thresholds are sample values; updates remain local to this page.")}${pageHeading("Inventory", "Monitor stock levels and identify products that need replenishment.", `<button class="button button-secondary" type="button" data-action="export-inventory">${icon("download")} Export list</button>`)}<section class="stats-grid"><article class="stat-card"><div class="stat-top"><span>Active SKUs</span><span class="stat-icon">${icon("box")}</span></div><div class="stat-value">86</div><div class="stat-foot">Across 5 categories</div></article><article class="stat-card"><div class="stat-top"><span>Below reorder point</span><span class="stat-icon stat-icon--amber">${icon("clock")}</span></div><div class="stat-value">${lowCount}</div><div class="stat-foot">Requires a stock check</div></article><article class="stat-card"><div class="stat-top"><span>Units on hand</span><span class="stat-icon stat-icon--blue">${icon("chart")}</span></div><div class="stat-value">1,248</div><div class="stat-foot">Sample count across all items</div></article><article class="stat-card"><div class="stat-top"><span>Stock value</span><span class="stat-icon stat-icon--coral">${icon("bag")}</span></div><div class="stat-value">$32,680</div><div class="stat-foot">Estimated sample value</div></article></section><div class="page-toolbar"><div class="toolbar-start">${pageTableSearch("Search items or SKU...")}${filterSelect(["All statuses", "Low", "Healthy"])}</div></div><section class="panel">${inventoryTable(inventory)}<div class="table-meta"><span>Showing <strong>${inventory.length}</strong> sample items</span><span>Reorder alerts are based on example thresholds</span></div></section>`;
  }

  function reportsPage() {
    return `${demoBanner("Report summaries are static sample data and will need to be sourced from your business database.")}${pageHeading("Reports", "Review a simple operational snapshot across sales, orders, and customers.", `<button class="button button-primary" type="button" data-action="export-report">${icon("download")} Export CSV</button>`)}<div class="report-grid"><article class="panel report-card"><span class="stat-top">Revenue this month <span class="stat-icon">${icon("chart")}</span></span><div class="stat-value">$48,290</div><p>Sample total · 8.4% above last month</p></article><article class="panel report-card"><span class="stat-top">Orders completed <span class="stat-icon stat-icon--coral">${icon("bag")}</span></span><div class="stat-value">112</div><p>Sample total · 19 awaiting action</p></article><article class="panel report-card"><span class="stat-top">New customers <span class="stat-icon stat-icon--blue">${icon("users")}</span></span><div class="stat-value">7</div><p>Sample total · this month to date</p></article></div><section class="panel"><header class="panel-header"><div><h2 class="panel-title">Monthly order volume</h2><p class="panel-subtitle">Sample orders compared with the previous period</p></div><div class="report-legend"><span><i></i> Previous</span><span><i></i> Current</span></div></header><div class="panel-body"><div class="report-chart">${[48, 62, 54, 72, 60, 82, 70, 91].map((height) => `<div class="report-chart-group"><i style="height:${Math.max(20, height - 19)}%"></i><i style="height:${height}%"></i></div>`).join("")}</div><div class="report-labels"><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span></div></div></section><div class="dashboard-grid" style="margin-top:14px"><section class="panel"><header class="panel-header"><h2 class="panel-title">Top customer accounts</h2><button class="panel-link" type="button" data-action="go-page" data-page="customers">Customer list &rarr;</button></header>${customersTable(customers.slice(0, 3), true)}</section><aside class="integration-note"><strong>Reporting integration</strong><p>Connect order totals, returns, costs, and customer records to calculate reliable live metrics. These example figures should not be used for business decisions.</p></aside></div>`;
  }

  function notificationsPage() {
    const visible = notifications.filter((item) => activeNotificationTab === "All activity" || (activeNotificationTab === "Unread" ? item.unread : !item.unread));
    const items = visible.map((item, index) => `<article class="notification-item${item.unread ? " is-unread" : ""}"><span class="notification-icon notification-icon--${item.icon}">${icon(item.icon)}</span><div class="notification-content"><strong>${escapeHTML(item.title)} ${item.unread ? '<span class="status-badge status-badge--unread">New</span>' : ""}</strong><p>${escapeHTML(item.text)}</p><time>${escapeHTML(item.date)}<span class="category">${escapeHTML(item.category)}</span></time></div>${item.unread ? `<button class="inline-action" type="button" data-action="mark-read" data-index="${notifications.indexOf(item)}">Mark read</button>` : ""}</article>`).join("");
    return `${pageHeading("Notifications", "Updates about orders, customers, and stock that need your attention.", `<button class="button button-secondary" type="button" data-action="mark-all-read">${icon("check")} Mark all as read</button>`)}<section class="panel"><div class="tabs" role="tablist" aria-label="Notification filters">${["All activity", "Unread", "Read"].map((tab) => `<button class="tab-button${activeNotificationTab === tab ? " is-active" : ""}" type="button" role="tab" aria-selected="${activeNotificationTab === tab}" data-action="notification-tab" data-tab="${tab}">${tab}${tab === "Unread" ? ` (${notifications.filter((item) => item.unread).length})` : ""}</button>`).join("")}</div><div class="list-stack">${items || `<div class="empty-state"><span class="empty-state-mark">${icon("bell")}</span><strong>You're all caught up</strong><p>No ${activeNotificationTab.toLowerCase()} notifications to show right now.</p></div>`}</div></section>`;
  }

  function profilePage() {
    const disabled = editingProfile ? "" : " disabled";
    return `${pageHeading("My profile", "Manage your personal information for this Hope ERP workspace.", editingProfile ? "" : `<button class="button button-secondary" type="button" data-action="edit-profile">Edit profile</button>`)}${demoBanner("Profile edits are saved in this browser session only and are not synced to a user directory.")}<div class="profile-layout"><section class="panel"><div class="profile-hero"><span class="profile-avatar" data-profile-initials>${escapeHTML(initials(profile.name))}</span><div><h2>${escapeHTML(profile.name)}</h2><p>${escapeHTML(profile.role)} · ${escapeHTML(profile.company)}</p>${badge("Active")}</div></div><form id="profile-form"><div class="profile-fields"><div class="field-group"><label for="profile-name">Full name</label><input id="profile-name" name="name" value="${escapeHTML(profile.name)}" required${disabled}></div><div class="field-group"><label for="profile-email">Work email</label><input id="profile-email" type="email" value="${escapeHTML(profile.email)}" disabled><small class="field-note">Email is managed by your account provider.</small></div><div class="field-group"><label for="profile-role">Role</label><input id="profile-role" name="role" value="${escapeHTML(profile.role)}"${disabled}></div><div class="field-group"><label for="profile-phone">Phone</label><input id="profile-phone" name="phone" type="tel" placeholder="Add a phone number" value="${escapeHTML(profile.phone)}"${disabled}></div><div class="field-group"><label for="profile-company">Workspace</label><input id="profile-company" name="company" value="${escapeHTML(profile.company)}" disabled></div><div class="field-group"><label for="profile-location">Location</label><input id="profile-location" name="location" placeholder="Add your location" value="${escapeHTML(profile.location)}"${disabled}></div></div>${editingProfile ? `<div class="form-actions"><button class="button button-secondary" type="button" data-action="cancel-profile">Cancel</button><button class="button button-primary" type="submit">Save changes</button></div>` : ""}</form></section><aside class="panel"><header class="panel-header"><h2 class="panel-title">Account details</h2></header><div class="account-details"><div class="detail-line"><span>Account status</span>${badge("Active")}</div><div class="detail-line"><span>Member since</span><strong>${new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(new Date(currentUser.createdAt || Date.now()))}</strong></div><div class="detail-line"><span>Sign-in email</span><strong>${escapeHTML(profile.email)}</strong></div><div class="detail-line"><span>Access</span><strong>Workspace member</strong></div></div></aside></div>`;
  }

  function settingsPage() {
    const toggle = (key, title, description) => `<div class="setting-row"><div class="setting-copy"><strong>${title}</strong><small>${description}</small></div><label class="switch"><input type="checkbox" data-setting="${key}"${settings[key] ? " checked" : ""}><span></span></label></div>`;
    return `${pageHeading("Settings", "Set your workspace preferences and notification defaults.")}<div class="settings-layout"><section class="panel"><div class="settings-section"><h2>Notifications</h2><p>Choose which operational updates appear in your workspace.</p>${toggle("orderUpdates", "Order updates", "Receive updates when an order needs review or changes status.")}${toggle("stockAlerts", "Inventory alerts", "Be notified when stock falls below reorder thresholds.")}${toggle("weeklyDigest", "Weekly activity digest", "Receive a weekly summary of workspace activity.")}</div><div class="settings-section"><h2>Display preferences</h2><p>Adjust how information is presented on this device.</p>${toggle("compactTables", "Compact tables", "Use tighter rows when reviewing long lists.")}</div><div class="settings-section"><h2>Security</h2><p>Password management is not connected in this local prototype.</p><form id="password-form" class="profile-fields" style="padding:0"><div class="field-group"><label for="current-password">Current password</label><input id="current-password" type="password" autocomplete="current-password" placeholder="Current password" required></div><div class="field-group"><label for="new-password">New password</label><input id="new-password" type="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters" required></div><div class="field-group"><label for="confirm-new-password">Confirm new password</label><input id="confirm-new-password" type="password" autocomplete="new-password" minlength="8" placeholder="Repeat new password" required></div><div class="field-group" style="align-content:end"><button class="button button-secondary" type="submit">Update password</button></div></form></div></section><aside><div class="integration-note"><strong>Workspace preferences</strong><p>Notification and display preferences are saved in local browser storage on this device. They are not synced to other devices.</p></div><div class="integration-note" style="margin-top:10px"><strong>Backend connection</strong><p>For shared users, roles, password updates, and synced preferences, connect these settings to your authentication and workspace API.</p></div></aside></div>`;
  }

  const renderers = { dashboard: dashboardPage, customers: customersPage, orders: ordersPage, inventory: inventoryPage, reports: reportsPage, notifications: notificationsPage, profile: profilePage, settings: settingsPage };

  function render() {
    const nextPage = window.location.hash.slice(1).split("?")[0] || "dashboard";
    const resolvedPage = renderers[nextPage] ? nextPage : "dashboard";
    if (resolvedPage !== pageName) {
      activeSearch = "";
      activeStatus = "All statuses";
    }
    pageName = resolvedPage;
    document.title = `${titles[pageName]} | Hope ERP`;
    document.querySelector("#topbar-title").textContent = titles[pageName];
    document.querySelectorAll("[data-page-link]").forEach((link) => {
      const active = link.dataset.pageLink === pageName;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    pageHost.innerHTML = renderers[pageName]();
    searchInput.value = activeSearch;
    filteredRows();
    setIdentity();
    const hasUnread = notifications.some((notification) => notification.unread);
    document.querySelectorAll(".unread-dot, .notification-button i").forEach((indicator) => { indicator.hidden = !hasUnread; });
    appFrame.classList.remove("mobile-nav-open");
  }

  function openDialog(title, body, kind) {
    dialogContent.innerHTML = `<div class="dialog-content"><p class="eyebrow">Hope ERP</p><h2 id="dialog-title">${title}</h2><p>${body}</p><form class="dialog-form" data-dialog-form="${kind}"></form></div>`;
    dialog.showModal();
  }

  function openCustomerDialog() {
    openDialog("Add a customer", "Create a customer record in this demo view. The entry will be lost when you leave or reload this page.", "customer");
    dialogContent.querySelector("form").innerHTML = `<div class="field-group"><label for="customer-company">Company or customer name</label><input id="customer-company" name="name" required autofocus></div><div class="field-group"><label for="customer-contact">Primary contact</label><input id="customer-contact" name="contact" required></div><div class="field-group"><label for="customer-email">Email address</label><input id="customer-email" name="email" type="email" required></div><div class="form-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Cancel</button><button class="button button-primary" type="submit">Add sample record</button></div>`;
  }

  function openOrderDialog() {
    openDialog("Create an order", "Add a temporary sample order. A connected order service is required for persistent records or fulfillment.", "order");
    dialogContent.querySelector("form").innerHTML = `<div class="field-group"><label for="order-customer">Customer</label><select id="order-customer" name="customer" required>${customers.map((customer) => `<option>${escapeHTML(customer.name)}</option>`).join("")}</select></div><div class="field-group"><label for="order-total">Order total (USD)</label><input id="order-total" name="total" type="number" min="1" step="0.01" required></div><div class="field-group"><label for="order-items">Number of items</label><input id="order-items" name="items" type="number" min="1" value="1" required></div><div class="form-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Cancel</button><button class="button button-primary" type="submit">Create sample order</button></div>`;
  }

  function openStockDialog(sku) {
    const item = inventory.find((record) => record.sku === sku);
    if (!item) return;
    openDialog("Adjust stock", `Update the sample on-hand count for ${escapeHTML(item.name)} (${escapeHTML(item.sku)}).`, "stock");
    dialogContent.querySelector("form").innerHTML = `<input type="hidden" name="sku" value="${escapeHTML(item.sku)}"><div class="field-group"><label for="stock-count">Units on hand</label><input id="stock-count" name="stock" type="number" min="0" value="${item.stock}" required></div><div class="form-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Cancel</button><button class="button button-primary" type="submit">Save sample count</button></div>`;
  }

  function exportCSV(filename, rows) {
    const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    toast("CSV export downloaded.");
  }

  function handleAction(button) {
    const action = button.dataset.action;
    if (action === "toggle-sidebar") {
      document.body.classList.toggle("sidebar-collapsed");
      localStorage.setItem("hopeSidebarCollapsed", String(document.body.classList.contains("sidebar-collapsed")));
    } else if (action === "toggle-mobile-nav") appFrame.classList.add("mobile-nav-open");
    else if (action === "close-mobile-nav") appFrame.classList.remove("mobile-nav-open");
    else if (action === "go-notifications") window.location.hash = "notifications";
    else if (action === "go-page") window.location.hash = button.dataset.page;
    else if (action === "new-customer") openCustomerDialog();
    else if (action === "new-order") openOrderDialog();
    else if (action === "adjust-stock") openStockDialog(button.dataset.sku);
    else if (action === "close-dialog") dialog.close();
    else if (action === "toggle-profile-menu" || action === "user-menu") {
      const menu = document.querySelector("#profile-menu");
      menu.hidden = !menu.hidden;
      document.querySelector("[data-action='toggle-profile-menu']").setAttribute("aria-expanded", String(!menu.hidden));
    } else if (action === "logout") {
      window.sessionStorage.removeItem(SESSION_KEY);
      window.location.replace("index.html#login");
    } else if (action === "dismiss-banner") button.closest(".demo-banner").remove();
    else if (action === "notification-tab") {
      activeNotificationTab = button.dataset.tab;
      render();
    } else if (action === "mark-read") {
      notifications[Number(button.dataset.index)].unread = false;
      render();
      toast("Notification marked as read.");
    } else if (action === "mark-all-read") {
      notifications.forEach((notification) => { notification.unread = false; });
      render();
      toast("All notifications marked as read.");
    } else if (action === "edit-profile") {
      editingProfile = true;
      render();
      document.querySelector("#profile-name").focus();
    } else if (action === "cancel-profile") {
      editingProfile = false;
      render();
    } else if (action === "view-customer") {
      const customer = customers.find((record) => record.name === button.dataset.name);
      if (customer) {
        openDialog(escapeHTML(customer.name), "Customer overview · Sample record", "info");
        dialogContent.querySelector("form").innerHTML = `<div class="account-details"><div class="detail-line"><span>Primary contact</span><strong>${escapeHTML(customer.contact)}</strong></div><div class="detail-line"><span>Email</span><strong>${escapeHTML(customer.email)}</strong></div><div class="detail-line"><span>Orders</span><strong>${customer.orders}</strong></div><div class="detail-line"><span>Lifetime value</span><strong>${money(customer.value)}</strong></div></div><div class="form-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Close</button></div>`;
      }
    } else if (action === "view-order") {
      const order = orders.find((record) => record.id === button.dataset.name);
      if (order) {
        openDialog(`Order ${escapeHTML(order.id)}`, "Order overview · Sample record", "info");
        dialogContent.querySelector("form").innerHTML = `<div class="account-details"><div class="detail-line"><span>Customer</span><strong>${escapeHTML(order.customer)}</strong></div><div class="detail-line"><span>Order date</span><strong>${escapeHTML(order.date)}</strong></div><div class="detail-line"><span>Items</span><strong>${order.items}</strong></div><div class="detail-line"><span>Total</span><strong>${money(order.total)}</strong></div><div class="detail-line"><span>Status</span>${badge(order.status)}</div></div><div class="form-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Close</button></div>`;
      }
    } else if (action === "export-report") {
      exportCSV("hope-erp-monthly-report.csv", [["Metric", "Sample value"], ["Revenue this month", "48290"], ["Orders completed", "112"], ["New customers", "7"], ["Data status", "Sample data"]]);
    } else if (action === "export-inventory") {
      exportCSV("hope-erp-inventory-sample.csv", [["SKU", "Item", "Category", "Stock", "Reorder point"], ...inventory.map((item) => [item.sku, item.name, item.category, item.stock, item.threshold])]);
    }
  }

  pageHost.addEventListener("input", (event) => {
    if (event.target.matches("[data-table-search]")) {
      activeSearch = event.target.value;
      searchInput.value = activeSearch;
      filteredRows();
    }
  });
  pageHost.addEventListener("change", (event) => {
    if (event.target.matches("[data-status-filter]")) {
      activeStatus = event.target.value;
      filteredRows();
    }
  });
  searchInput.addEventListener("input", () => {
    activeSearch = searchInput.value;
    const localSearch = pageHost.querySelector("[data-table-search]");
    if (localSearch) localSearch.value = activeSearch;
    filteredRows();
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (button) handleAction(button);
    if (!event.target.closest(".topbar-profile") && !event.target.closest(".profile-menu") && !event.target.closest(".sidebar-user")) {
      document.querySelector("#profile-menu").hidden = true;
      document.querySelector("[data-action='toggle-profile-menu']").setAttribute("aria-expanded", "false");
    }
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-dialog-form]");
    if (!form) return;
    event.preventDefault();
    const values = new FormData(form);
    if (form.dataset.dialogForm === "customer") {
      customers.unshift({ name: values.get("name").trim(), contact: values.get("contact").trim(), email: values.get("email").trim(), date: "Just now", orders: 0, value: 0, status: "Active" });
      activeSearch = "";
      render();
      toast("Sample customer added for this page session.");
    } else if (form.dataset.dialogForm === "order") {
      const nextId = `HO-${2842 + orders.length - 7}`;
      orders.unshift({ id: nextId, customer: values.get("customer"), date: "Today", items: Number(values.get("items")), total: Number(values.get("total")), status: "Pending" });
      activeSearch = "";
      render();
      toast("Sample order created for this page session.");
    } else if (form.dataset.dialogForm === "stock") {
      const item = inventory.find((record) => record.sku === values.get("sku"));
      if (item) { item.stock = Number(values.get("stock")); item.updated = "Just now"; }
      activeSearch = "";
      render();
      toast("Sample stock count updated for this page session.");
    }
    dialog.close();
  });

  pageHost.addEventListener("submit", (event) => {
    if (event.target.id === "profile-form") {
      event.preventDefault();
      const formData = new FormData(event.target);
      profile.name = String(formData.get("name")).trim();
      profile.role = String(formData.get("role")).trim();
      profile.phone = String(formData.get("phone")).trim();
      profile.location = String(formData.get("location")).trim();
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      currentUser.name = profile.name;
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
      editingProfile = false;
      render();
      toast("Profile saved in this browser.");
    } else if (event.target.id === "password-form") {
      event.preventDefault();
      const password = event.target.querySelector("#new-password").value;
      const confirm = event.target.querySelector("#confirm-new-password").value;
      if (password !== confirm) {
        event.target.querySelector("#confirm-new-password").setCustomValidity("Passwords do not match.");
        event.target.reportValidity();
        return;
      }
      event.target.querySelector("#confirm-new-password").setCustomValidity("");
      toast("Password changes are not connected. Link this form to the authentication service.");
      event.target.reset();
    }
  });

  pageHost.addEventListener("change", (event) => {
    const input = event.target.closest("[data-setting]");
    if (!input) return;
    settings[input.dataset.setting] = input.checked;
    document.body.classList.toggle("compact-tables", settings.compactTables);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    toast("Preference saved on this device.");
  });

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      searchInput.focus();
    }
    if (event.key === "Escape") appFrame.classList.remove("mobile-nav-open");
  });

  window.addEventListener("hashchange", render);
  if (localStorage.getItem("hopeSidebarCollapsed") === "true") document.body.classList.add("sidebar-collapsed");
  render();
}