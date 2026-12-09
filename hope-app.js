"use strict";

const PROFILE_KEY = "hopeERPProfile";
const SETTINGS_KEY = "hopeERPSettings";
const DATA_KEY = "hopeERPData";
const NOTIFICATIONS_KEY = "hopeERPNotifications";

window.HopeERPAuth.getCurrentUser().then((user) => {
  if (!user) throw new Error("Your session has expired. Please sign in again.");
  window.sessionStorage.setItem(window.HopeERPAuth.sessionKey, JSON.stringify(user));
  return window.HopeERPAuth.hasAdminAccess().then(
    (isAdmin) => startApplication(user, isAdmin, null),
    (error) => startApplication(user, false, error)
  );
}).catch((error) => {
  const message = window.HopeERPAuth.getErrorMessage(
    error,
    "Could not verify your session. Please sign in again."
  );
  try {
    window.sessionStorage.removeItem(window.HopeERPAuth.sessionKey);
  } catch (storageError) {
    window.location.replace(`index.html?authError=${encodeURIComponent(`${message} ${storageError.message}`)}#login`);
    return;
  }
  window.location.replace(`index.html?authError=${encodeURIComponent(message)}#login`);
});

function startApplication(currentUser, isAdmin, adminAccessError) {
  const pageHost = document.querySelector("#page-host");
  const appFrame = document.querySelector(".app-frame");
  const searchInput = document.querySelector("#global-search");
  const dialog = document.querySelector("#action-dialog");
  const dialogContent = document.querySelector("#dialog-content");
  const toastRegion = document.querySelector("#toast-region");
  const userScope = encodeURIComponent(String(currentUser.id ?? currentUser.email).toLowerCase());
  const profileKey = `${PROFILE_KEY}:${userScope}`;
  const settingsKey = `${SETTINGS_KEY}:${userScope}`;
  const dataKey = `${DATA_KEY}:${userScope}`;
  const notificationsKey = `${NOTIFICATIONS_KEY}:${userScope}`;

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

  const savedProfile = readLocalValue(profileKey, {}, (value) => value && typeof value === "object" && !Array.isArray(value)
    && ["name", "role", "phone", "company", "location"].every((key) => value[key] === undefined || typeof value[key] === "string"));
  const profile = {
    name: savedProfile.name || currentUser.name || "Workspace member",
    email: currentUser.email,
    role: savedProfile.role || "Operations manager",
    phone: savedProfile.phone || "",
    company: savedProfile.company || "Hope workspace",
    location: savedProfile.location || ""
  };

  const settingsDefaults = { orderUpdates: true, stockAlerts: true, weeklyDigest: false, compactTables: false };
  const savedSettings = readLocalValue(settingsKey, {}, (value) => value && typeof value === "object" && !Array.isArray(value)
    && Object.keys(settingsDefaults).every((key) => value[key] === undefined || typeof value[key] === "boolean"));
  let settings = { ...settingsDefaults, ...savedSettings };
  if (settings.compactTables) document.body.classList.add("compact-tables");

  const titles = {
    dashboard: "Overview", customers: "Customers", orders: "Orders", inventory: "Inventory",
    reports: "Reports", notifications: "Notifications", profile: "My profile", settings: "Settings",
    admin: "Admin dashboard"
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
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value);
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

  function toastError(message) {
    const element = document.createElement("div");
    element.className = "toast toast--error";
    element.setAttribute("role", "alert");
    element.textContent = message;
    toastRegion.append(element);
    window.setTimeout(() => element.remove(), 5000);
  }

  function readLocalValue(key, fallback, isValid) {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved === null) return fallback;
      const value = JSON.parse(saved);
      if (!isValid(value)) throw new Error("Saved data has an invalid format.");
      return value;
    } catch (error) {
      toastError(`Could not read saved workspace data: ${error.message || "storage is unavailable."}`);
      return fallback;
    }
  }

  function saveLocalValue(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      toastError(`Could not save this change in browser storage: ${error.message || "storage is unavailable."}`);
      return false;
    }
  }

  function persistCollections() {
    return saveLocalValue(dataKey, { customers, orders, inventory });
  }

  const savedCollections = readLocalValue(dataKey, null, (value) => (
    value && Array.isArray(value.customers) && value.customers.every((customer) => (
      customer && typeof customer.name === "string" && typeof customer.contact === "string"
      && typeof customer.email === "string" && typeof customer.date === "string"
      && Number.isFinite(customer.orders) && Number.isFinite(customer.value)
      && typeof customer.status === "string"
    )) && Array.isArray(value.orders) && value.orders.every((order) => (
      order && typeof order.id === "string" && typeof order.customer === "string"
      && typeof order.date === "string" && Number.isFinite(order.items)
      && Number.isFinite(order.total) && typeof order.status === "string"
    )) && Array.isArray(value.inventory) && value.inventory.every((item) => (
      item && typeof item.sku === "string" && typeof item.name === "string"
      && typeof item.category === "string" && Number.isFinite(item.stock)
      && Number.isFinite(item.threshold) && typeof item.updated === "string"
    ))
  ));
  if (savedCollections) {
    customers.splice(0, customers.length, ...savedCollections.customers);
    orders.splice(0, orders.length, ...savedCollections.orders);
    inventory.splice(0, inventory.length, ...savedCollections.inventory);
  }
  const savedNotifications = readLocalValue(notificationsKey, null, (value) => Array.isArray(value) && value.every((notification) => (
    notification && typeof notification.title === "string" && typeof notification.text === "string"
    && typeof notification.date === "string" && typeof notification.category === "string"
    && typeof notification.icon === "string" && typeof notification.unread === "boolean"
  )));
  if (savedNotifications) notifications.splice(0, notifications.length, ...savedNotifications);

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
    pageHost.querySelectorAll(".data-table").forEach((table) => {
      const body = table.tBodies[0];
      if (!body) return;
      const rows = Array.from(body.querySelectorAll("tr[data-searchable]"));
      let emptyRow = body.querySelector("[data-empty-row]");
      if (!emptyRow) {
        emptyRow = document.createElement("tr");
        emptyRow.dataset.emptyRow = "true";
        emptyRow.className = "table-empty";
        const cell = document.createElement("td");
        cell.colSpan = table.tHead.rows[0].cells.length;
        cell.textContent = "No matching records.";
        emptyRow.append(cell);
        body.append(emptyRow);
      }
      emptyRow.hidden = rows.some((row) => !row.hidden);
    });
  }

  function isNotificationEnabled(notification) {
    if (notification.category === "Orders") return settings.orderUpdates;
    if (notification.category === "Inventory") return settings.stockAlerts;
    return true;
  }

  function persistNotifications() {
    return saveLocalValue(notificationsKey, notifications);
  }

  function addNotification(title, text, category, notificationIcon) {
    notifications.unshift({ title, text, date: "Just now", category, icon: notificationIcon, unread: true });
    persistNotifications();
  }

  function monthlyOrderCounts(records, now, monthCount) {
    return Array.from({ length: monthCount }, (_, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - monthCount + index + 1, 1);
      const count = records.filter((order) => {
        const orderDate = new Date(order.date);
        return !Number.isNaN(orderDate.getTime())
          && orderDate.getFullYear() === month.getFullYear()
          && orderDate.getMonth() === month.getMonth();
      }).length;
      return {
        label: new Intl.DateTimeFormat("en-US", { month: "short" }).format(month),
        count
      };
    });
  }

  function dashboardPage() {
    const now = new Date();
    const today = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(now);
    const firstName = profile.name.split(/\s+/)[0] || "there";
    const activeOrders = orders.filter((order) => order.status !== "Cancelled");
    const openOrders = orders.filter((order) => ["Pending", "Processing"].includes(order.status));
    const activeCustomers = customers.filter((customer) => customer.status === "Active");
    const lowStockItems = inventory.filter((item) => item.stock < item.threshold);
    const orderValue = activeOrders.reduce((total, order) => total + Number(order.total || 0), 0);
    const unreadCount = notifications.filter(isNotificationEnabled).filter((notification) => notification.unread).length;
    const monthlyOrders = monthlyOrderCounts(orders, now, 8);
    const maxMonthlyOrders = Math.max(1, ...monthlyOrders.map((month) => month.count));
    return `${demoBanner()}<section class="welcome-panel"><div class="welcome-copy"><p class="eyebrow">Your operations at a glance</p><h1>Good ${now.getHours() < 12 ? "morning" : now.getHours() < 17 ? "afternoon" : "evening"}, ${escapeHTML(firstName)}.</h1><p>Here is what is happening across your workspace today.</p></div><div class="welcome-side"><span class="welcome-date">${today}</span><div class="welcome-actions"><button class="button button-secondary" type="button" data-action="go-page" data-page="reports">View reports ${icon("chart")}</button><button class="button button-primary" type="button" data-action="new-order">${icon("plus")} New order</button></div></div></section>
      <section class="stats-grid" aria-label="Workspace overview">
        <article class="stat-card"><div class="stat-top"><span>Order value</span><span class="stat-icon">${icon("chart")}</span></div><div class="stat-value">${money(orderValue)}</div><div class="stat-foot">Across listed, non-cancelled orders</div></article>
        <article class="stat-card"><div class="stat-top"><span>Open orders</span><span class="stat-icon stat-icon--coral">${icon("bag")}</span></div><div class="stat-value">${openOrders.length}</div><div class="stat-foot">Pending or processing</div></article>
        <article class="stat-card"><div class="stat-top"><span>Active customers</span><span class="stat-icon stat-icon--blue">${icon("users")}</span></div><div class="stat-value">${activeCustomers.length}</div><div class="stat-foot">Of ${customers.length} listed customers</div></article>
        <article class="stat-card"><div class="stat-top"><span>Items to replenish</span><span class="stat-icon stat-icon--amber">${icon("box")}</span></div><div class="stat-value">${lowStockItems.length}</div><div class="stat-foot">Below the reorder threshold</div></article>
      </section>
      <div class="dashboard-grid"><div class="dashboard-column">
        <section class="panel"><header class="panel-header"><div><h2 class="panel-title">Order activity</h2><p class="panel-subtitle">Listed orders across the past 8 months</p></div><span class="chart-caption"><i></i> Orders</span></header><div class="panel-body"><div class="activity-chart"><div class="chart-y"><span>${maxMonthlyOrders}</span><span>${Math.round(maxMonthlyOrders * .66)}</span><span>${Math.round(maxMonthlyOrders * .33)}</span><span>0</span></div><div class="chart-area"><div class="chart-guides"><i></i><i></i><i></i><i></i></div><div class="chart-columns">${monthlyOrders.map((month, index) => `<div class="chart-month"><i class="chart-bar${index === monthlyOrders.length - 1 ? " chart-bar--accent" : ""}" aria-label="${month.count} orders in ${month.label}" title="${month.count} orders" style="height:${Math.max(3, Math.round(month.count / maxMonthlyOrders * 100))}%"></i></div>`).join("")}</div><div class="chart-labels">${monthlyOrders.map((month) => `<span>${month.label}</span>`).join("")}</div></div></div></div></section>
        <section class="panel"><header class="panel-header"><div><h2 class="panel-title">Recent orders</h2><p class="panel-subtitle">A quick look at the latest activity</p></div><button class="panel-link" type="button" data-action="go-page" data-page="orders">All orders &rarr;</button></header>${ordersTable(orders.slice(0, 4), true)}</section>
      </div><div class="dashboard-column dashboard-column--side">
        <section class="panel"><header class="panel-header"><h2 class="panel-title">Quick actions</h2></header><div class="panel-body"><div class="quick-actions"><button class="quick-action" type="button" data-action="new-customer"><span class="quick-action-icon">${icon("users")}</span><span class="quick-action-copy"><strong>Add customer</strong><small>Grow your contacts</small></span></button><button class="quick-action" type="button" data-action="new-order"><span class="quick-action-icon quick-action-icon--coral">${icon("bag")}</span><span class="quick-action-copy"><strong>Create order</strong><small>Start a new sale</small></span></button><button class="quick-action" type="button" data-action="go-page" data-page="inventory"><span class="quick-action-icon">${icon("box")}</span><span class="quick-action-copy"><strong>Check stock</strong><small>Review inventory</small></span></button><button class="quick-action" type="button" data-action="go-page" data-page="reports"><span class="quick-action-icon quick-action-icon--coral">${icon("chart")}</span><span class="quick-action-copy"><strong>View reports</strong><small>See performance</small></span></button></div></div></section>
        <section class="panel"><header class="panel-header"><div><h2 class="panel-title">Needs attention</h2><p class="panel-subtitle">Keep today's work moving</p></div></header><div class="list-stack"><div class="list-row"><span class="stat-icon stat-icon--amber">${icon("box")}</span><div class="list-row-content"><strong>${lowStockItems.length} ${lowStockItems.length === 1 ? "item" : "items"} running low</strong><p>Review before the next order cycle.</p></div><button class="panel-link" type="button" data-action="go-page" data-page="inventory">Review</button></div><div class="list-row"><span class="stat-icon stat-icon--coral">${icon("bag")}</span><div class="list-row-content"><strong>${openOrders.length} open ${openOrders.length === 1 ? "order" : "orders"}</strong><p>${unreadCount} unread ${unreadCount === 1 ? "notification" : "notifications"} in your inbox.</p></div><button class="panel-link" type="button" data-action="go-page" data-page="orders">Open</button></div></div></section>
        <section class="panel"><header class="panel-header"><h2 class="panel-title">Workspace note</h2></header><div class="announcement"><span class="announcement-mark">i</span><div><strong>Month-end is coming up</strong><p>Check outstanding orders and stock levels before December close.</p><time>Posted Dec 08, 2026</time></div></div></section>
      </div></div>`;
  }

  function customersPage() {
    return `${demoBanner("Customer records are local sample data and are not shared with a business database.")}${pageHeading("Customers", "Keep account details and customer activity organized in one place.", `<button class="button button-primary" type="button" data-action="new-customer">${icon("plus")} Add customer</button>`)}<div class="page-toolbar"><div class="toolbar-start">${pageTableSearch("Search customers...")}${filterSelect(["All statuses", "Active", "Review", "Inactive"])}</div><div class="toolbar-end"><span class="cell-sub">${customers.length} listed records</span></div></div><section class="panel">${customersTable(customers)}<div class="table-meta"><span>Showing <strong>${customers.length}</strong> local records</span><span>Changes are stored only in this browser</span></div></section>`;
  }

  function ordersPage() {
    return `${demoBanner("Orders are local sample data; this prototype does not connect to a fulfillment or business database.")}${pageHeading("Orders", "Track incoming requests, fulfillment progress, and customer order history.", `<button class="button button-primary" type="button" data-action="new-order">${icon("plus")} Create order</button>`)}<div class="page-toolbar"><div class="toolbar-start">${pageTableSearch("Search order or customer...")}${filterSelect(["All statuses", "Processing", "Pending", "Shipped", "Delivered", "Cancelled"])}</div><div class="toolbar-end"><span class="cell-sub">${orders.length} listed records</span></div></div><section class="panel">${ordersTable(orders)}<div class="table-meta"><span>Showing <strong>${orders.length}</strong> local records</span><span>Totals shown in USD</span></div></section>`;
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
    const unitsOnHand = inventory.reduce((total, item) => total + Number(item.stock || 0), 0);
    const categoryCount = new Set(inventory.map((item) => item.category)).size;
    const healthyCount = inventory.length - lowCount;
    return `${demoBanner("Inventory counts and reorder thresholds are sample values; updates remain local to this browser.")}${pageHeading("Inventory", "Monitor stock levels and identify products that need replenishment.", `<button class="button button-secondary" type="button" data-action="export-inventory">${icon("download")} Export list</button>`)}<section class="stats-grid"><article class="stat-card"><div class="stat-top"><span>Listed SKUs</span><span class="stat-icon">${icon("box")}</span></div><div class="stat-value">${inventory.length}</div><div class="stat-foot">Across ${categoryCount} categories</div></article><article class="stat-card"><div class="stat-top"><span>Below reorder point</span><span class="stat-icon stat-icon--amber">${icon("clock")}</span></div><div class="stat-value">${lowCount}</div><div class="stat-foot">Requires a stock check</div></article><article class="stat-card"><div class="stat-top"><span>Units on hand</span><span class="stat-icon stat-icon--blue">${icon("chart")}</span></div><div class="stat-value">${unitsOnHand.toLocaleString("en-US")}</div><div class="stat-foot">Across listed items</div></article><article class="stat-card"><div class="stat-top"><span>Above reorder point</span><span class="stat-icon stat-icon--coral">${icon("check")}</span></div><div class="stat-value">${healthyCount}</div><div class="stat-foot">Healthy listed items</div></article></section><div class="page-toolbar"><div class="toolbar-start">${pageTableSearch("Search items or SKU...")}${filterSelect(["All statuses", "Low", "Healthy"])}</div></div><section class="panel">${inventoryTable(inventory)}<div class="table-meta"><span>Showing <strong>${inventory.length}</strong> listed items</span><span>Reorder alerts are based on example thresholds</span></div></section>`;
  }

  function reportsPage() {
    const orderValue = orders.filter((order) => order.status !== "Cancelled").reduce((total, order) => total + Number(order.total || 0), 0);
    const completedOrders = orders.filter((order) => order.status === "Delivered").length;
    const monthlyOrders = monthlyOrderCounts(orders, new Date(), 8);
    const maxMonthlyOrders = Math.max(1, ...monthlyOrders.map((month) => month.count));
    return `${demoBanner("Report summaries use the listed sample records and are not connected to a business database.")}${pageHeading("Reports", "Review a simple operational snapshot across orders and customers.", `<button class="button button-primary" type="button" data-action="export-report">${icon("download")} Export CSV</button>`)}<div class="report-grid"><article class="panel report-card"><span class="stat-top">Listed order value <span class="stat-icon">${icon("chart")}</span></span><div class="stat-value">${money(orderValue)}</div><p>Non-cancelled listed orders · sample data</p></article><article class="panel report-card"><span class="stat-top">Delivered orders <span class="stat-icon stat-icon--coral">${icon("bag")}</span></span><div class="stat-value">${completedOrders}</div><p>Of ${orders.length} listed orders</p></article><article class="panel report-card"><span class="stat-top">Listed customers <span class="stat-icon stat-icon--blue">${icon("users")}</span></span><div class="stat-value">${customers.length}</div><p>Sample customer records</p></article></div><section class="panel"><header class="panel-header"><div><h2 class="panel-title">Monthly order volume</h2><p class="panel-subtitle">Sample order counts grouped by their listed dates</p></div><div class="report-legend"><span><i></i> Listed orders</span></div></header><div class="panel-body"><div class="report-chart">${monthlyOrders.map((month) => `<div class="report-chart-group"><i title="${month.count} orders in ${month.label}" aria-label="${month.count} orders in ${month.label}" style="height:${Math.max(3, Math.round(month.count / maxMonthlyOrders * 100))}%"></i></div>`).join("")}</div><div class="report-labels">${monthlyOrders.map((month) => `<span>${month.label}</span>`).join("")}</div></div></section><div class="dashboard-grid" style="margin-top:14px"><section class="panel"><header class="panel-header"><h2 class="panel-title">Top customer accounts</h2><button class="panel-link" type="button" data-action="go-page" data-page="customers">Customer list &rarr;</button></header>${customersTable(customers.slice(0, 3), true)}</section><aside class="integration-note"><strong>Reporting integration</strong><p>Connect order totals, returns, costs, and customer records to calculate reliable live metrics. These example figures should not be used for business decisions.</p></aside></div>`;
  }

  function notificationsPage() {
    const enabled = notifications.filter(isNotificationEnabled);
    const visible = enabled.filter((item) => activeNotificationTab === "All activity" || (activeNotificationTab === "Unread" ? item.unread : !item.unread));
    const items = visible.map((item) => `<article class="notification-item${item.unread ? " is-unread" : ""}"><span class="notification-icon notification-icon--${escapeHTML(item.icon)}">${icon(item.icon)}</span><div class="notification-content"><strong>${escapeHTML(item.title)} ${item.unread ? '<span class="status-badge status-badge--unread">New</span>' : ""}</strong><p>${escapeHTML(item.text)}</p><time>${escapeHTML(item.date)}<span class="category">${escapeHTML(item.category)}</span></time></div>${item.unread ? `<button class="inline-action" type="button" data-action="mark-read" data-index="${notifications.indexOf(item)}">Mark read</button>` : ""}</article>`).join("");
    return `${pageHeading("Notifications", "Updates about orders, customers, and stock that need your attention.", `<button class="button button-secondary" type="button" data-action="mark-all-read">${icon("check")} Mark all as read</button>`)}<section class="panel"><div class="tabs" role="tablist" aria-label="Notification filters">${["All activity", "Unread", "Read"].map((tab) => `<button class="tab-button${activeNotificationTab === tab ? " is-active" : ""}" type="button" role="tab" aria-selected="${activeNotificationTab === tab}" data-action="notification-tab" data-tab="${tab}">${tab}${tab === "Unread" ? ` (${enabled.filter((item) => item.unread).length})` : ""}</button>`).join("")}</div><div class="list-stack">${items || `<div class="empty-state"><span class="empty-state-mark">${icon("bell")}</span><strong>You're all caught up</strong><p>No ${activeNotificationTab.toLowerCase()} notifications to show right now.</p></div>`}</div></section>`;
  }

  function profilePage() {
    const disabled = editingProfile ? "" : " disabled";
    return `${pageHeading("My profile", "Manage your personal information for this Hope ERP workspace.", editingProfile ? "" : `<button class="button button-secondary" type="button" data-action="edit-profile">Edit profile</button>`)}${demoBanner("Profile edits are saved in this browser only and are not synced to a user directory.")}<div class="profile-layout"><section class="panel"><div class="profile-hero"><span class="profile-avatar" data-profile-initials>${escapeHTML(initials(profile.name))}</span><div><h2>${escapeHTML(profile.name)}</h2><p>${escapeHTML(profile.role)} · ${escapeHTML(profile.company)}</p>${badge("Active")}</div></div><form id="profile-form"><div class="profile-fields"><div class="field-group"><label for="profile-name">Full name</label><input id="profile-name" name="name" value="${escapeHTML(profile.name)}" required${disabled}></div><div class="field-group"><label for="profile-email">Work email</label><input id="profile-email" type="email" value="${escapeHTML(profile.email)}" disabled><small class="field-note">Email is managed by your account provider.</small></div><div class="field-group"><label for="profile-role">Role</label><input id="profile-role" name="role" value="${escapeHTML(profile.role)}"${disabled}></div><div class="field-group"><label for="profile-phone">Phone</label><input id="profile-phone" name="phone" type="tel" placeholder="Add a phone number" value="${escapeHTML(profile.phone)}"${disabled}></div><div class="field-group"><label for="profile-company">Workspace</label><input id="profile-company" name="company" value="${escapeHTML(profile.company)}" disabled></div><div class="field-group"><label for="profile-location">Location</label><input id="profile-location" name="location" placeholder="Add your location" value="${escapeHTML(profile.location)}"${disabled}></div></div>${editingProfile ? `<div class="form-actions"><button class="button button-secondary" type="button" data-action="cancel-profile">Cancel</button><button class="button button-primary" type="submit">Save changes</button></div>` : ""}</form></section><aside class="panel"><header class="panel-header"><h2 class="panel-title">Account details</h2></header><div class="account-details"><div class="detail-line"><span>Account status</span>${badge("Active")}</div><div class="detail-line"><span>Member since</span><strong>${new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(new Date(currentUser.createdAt || Date.now()))}</strong></div><div class="detail-line"><span>Sign-in email</span><strong>${escapeHTML(profile.email)}</strong></div><div class="detail-line"><span>Access</span><strong>Workspace member</strong></div></div></aside></div>`;
  }

  function settingsPage() {
    const toggle = (key, title, description) => `<div class="setting-row"><div class="setting-copy"><strong>${title}</strong><small>${description}</small></div><label class="switch"><input type="checkbox" data-setting="${key}"${settings[key] ? " checked" : ""}><span></span></label></div>`;
    return `${pageHeading("Settings", "Set your workspace preferences and notification defaults.")}<div class="settings-layout"><section class="panel"><div class="settings-section"><h2>Notifications</h2><p>Choose which operational updates appear in your workspace.</p>${toggle("orderUpdates", "Order updates", "Show order updates in the local notification list.")}${toggle("stockAlerts", "Inventory alerts", "Show low-stock alerts in the local notification list.")}${toggle("weeklyDigest", "Weekly activity digest", "Preference only; no email or scheduled delivery is configured.")}</div><div class="settings-section"><h2>Display preferences</h2><p>Adjust how information is presented on this device.</p>${toggle("compactTables", "Compact tables", "Use tighter rows when reviewing long lists.")}</div><div class="settings-section"><h2>Security</h2><p>Change your Hope ERP account password.</p><form id="password-form" class="profile-fields" style="padding:0"><div class="field-group"><label for="current-password">Current password</label><input id="current-password" name="currentPassword" type="password" autocomplete="current-password" placeholder="Current password" required></div><div class="field-group"><label for="new-password">New password</label><input id="new-password" name="newPassword" type="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters" required></div><div class="field-group"><label for="confirm-new-password">Confirm new password</label><input id="confirm-new-password" name="confirmPassword" type="password" autocomplete="new-password" minlength="8" placeholder="Repeat new password" required></div><div class="field-group" style="align-content:end"><button class="button button-secondary" type="submit">Update password</button></div><p class="form-status" id="password-status" role="status" aria-live="polite"></p></form></div></section><aside><div class="integration-note"><strong>Workspace preferences</strong><p>Notification and display preferences are saved in local browser storage on this device. They are not synced to other devices.</p></div><div class="integration-note" style="margin-top:10px"><strong>Backend connection</strong><p>No backend API or endpoint contract is present in this project. Shared accounts, operational records, and synchronized preferences need the database/API contract before integration.</p></div></aside></div>`;
  }

  function adminDashboardPage() {
    const openOrders = orders.filter((order) => ["Pending", "Processing"].includes(order.status));
    const lowStockItems = inventory.filter((item) => item.stock < item.threshold);
    const activeCustomers = customers.filter((customer) => customer.status === "Active");
    const unreadCount = notifications.filter(isNotificationEnabled).filter((notification) => notification.unread).length;
    return `${demoBanner("The operational records below are this browser's local sample data. Admin actions are limited to the existing sample workflows.")}${pageHeading("Admin dashboard", "Review access status and operational records for this browser.", `<button class="button button-primary" type="button" data-action="create-admin-account">Create Admin Account</button><button class="button button-secondary" type="button" data-action="go-page" data-page="dashboard">Main dashboard</button><button class="button button-danger" type="button" data-action="logout">Sign out</button>`)}
      <section class="stats-grid" aria-label="Administration summary">
        <article class="stat-card"><div class="stat-top"><span>Admin access</span><span class="stat-icon">${icon("settings")}</span></div><div class="stat-value">Verified</div><div class="stat-foot">Permission checked against Supabase</div></article>
        <article class="stat-card"><div class="stat-top"><span>Active customers</span><span class="stat-icon stat-icon--blue">${icon("users")}</span></div><div class="stat-value">${activeCustomers.length}</div><div class="stat-foot">Of ${customers.length} local records</div></article>
        <article class="stat-card"><div class="stat-top"><span>Open orders</span><span class="stat-icon stat-icon--coral">${icon("bag")}</span></div><div class="stat-value">${openOrders.length}</div><div class="stat-foot">Pending or processing</div></article>
        <article class="stat-card"><div class="stat-top"><span>Low-stock items</span><span class="stat-icon stat-icon--amber">${icon("box")}</span></div><div class="stat-value">${lowStockItems.length}</div><div class="stat-foot">${unreadCount} unread operational alerts</div></article>
      </section>
      <div class="page-toolbar"><div class="toolbar-start">${pageTableSearch("Search orders or inventory...")}${filterSelect(["All statuses", "Pending", "Processing", "Shipped", "Delivered", "Cancelled", "Low", "Healthy"])}</div></div>
      <div class="dashboard-grid"><div class="dashboard-column">
        <section class="panel"><header class="panel-header"><div><h2 class="panel-title">Orders</h2><p class="panel-subtitle">Filter the sample records by order status</p></div><button class="panel-link" type="button" data-action="go-page" data-page="orders">Open orders view &rarr;</button></header>${ordersTable(orders)}<div class="table-meta"><span>${orders.length} local sample records</span><span>No shared order service is connected</span></div></section>
        <section class="panel"><header class="panel-header"><div><h2 class="panel-title">Inventory status</h2><p class="panel-subtitle">Filter by Low or Healthy stock</p></div><button class="panel-link" type="button" data-action="go-page" data-page="inventory">Open inventory view &rarr;</button></header>${inventoryTable(inventory)}<div class="table-meta"><span>${inventory.length} local sample SKUs</span><span>Adjustments remain in this browser</span></div></section>
      </div><aside class="dashboard-column dashboard-column--side">
        <section class="panel"><header class="panel-header"><h2 class="panel-title">Access and system status</h2></header><div class="account-details">
          <div class="detail-line"><span>Authentication session</span>${badge("Verified")}</div>
          <div class="detail-line"><span>Admin permission</span>${badge("Granted")}</div>
          <div class="detail-line"><span>Signed in as</span><strong>${escapeHTML(currentUser.email)}</strong></div>
          <div class="detail-line"><span>Operational data</span><strong>Local sample only</strong></div>
        </div><div class="panel-body"><p class="panel-subtitle">This project has no user-directory or shared ERP data endpoint. User management is intentionally unavailable here.</p></div></section>
        <section class="panel"><header class="panel-header"><h2 class="panel-title">Quick navigation</h2></header><div class="panel-body"><div class="quick-actions">
          <button class="quick-action" type="button" data-action="go-page" data-page="dashboard"><span class="quick-action-icon">${icon("grid")}</span><span class="quick-action-copy"><strong>Main dashboard</strong><small>Return to workspace</small></span></button>
          <button class="quick-action" type="button" data-action="go-page" data-page="customers"><span class="quick-action-icon">${icon("users")}</span><span class="quick-action-copy"><strong>Customers</strong><small>Review local records</small></span></button>
          <button class="quick-action" type="button" data-action="go-page" data-page="orders"><span class="quick-action-icon quick-action-icon--coral">${icon("bag")}</span><span class="quick-action-copy"><strong>Orders</strong><small>Review order status</small></span></button>
          <button class="quick-action" type="button" data-action="go-page" data-page="inventory"><span class="quick-action-icon">${icon("box")}</span><span class="quick-action-copy"><strong>Inventory</strong><small>Review stock levels</small></span></button>
        </div></div></section>
      </aside></div>`;
  }

  const renderers = { dashboard: dashboardPage, customers: customersPage, orders: ordersPage, inventory: inventoryPage, reports: reportsPage, notifications: notificationsPage, profile: profilePage, settings: settingsPage, admin: adminDashboardPage };

  function render() {
    let nextPage = window.location.hash.slice(1).split("?")[0] || "dashboard";
    if (nextPage === "admin" && !isAdmin) {
      nextPage = "dashboard";
      window.history.replaceState(null, "", "#dashboard");
      toastError(adminAccessError
        ? `Could not verify administrator access: ${window.HopeERPAuth.getErrorMessage(adminAccessError, "permission check failed.")}`
        : "Administrator access is required to open this page.");
      adminAccessError = null;
    }
    const resolvedPage = renderers[nextPage] ? nextPage : "dashboard";
    if (resolvedPage !== nextPage) window.history.replaceState(null, "", "#dashboard");
    if (resolvedPage !== pageName) {
      activeSearch = "";
      activeStatus = "All statuses";
    }
    pageName = resolvedPage;
    document.title = `${titles[pageName]} | Hope ERP`;
    document.querySelector("#topbar-title").textContent = titles[pageName];
    document.querySelector('[data-page-link="admin"]').hidden = !isAdmin;
    document.querySelectorAll("[data-page-link]").forEach((link) => {
      const active = link.dataset.pageLink === pageName;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    pageHost.innerHTML = renderers[pageName]();
    document.body.classList.remove("search-open");
    const collapseButton = document.querySelector("[data-action='toggle-sidebar']");
    const sidebarExpanded = !document.body.classList.contains("sidebar-collapsed");
    collapseButton.setAttribute("aria-expanded", String(sidebarExpanded));
    collapseButton.setAttribute("aria-label", sidebarExpanded ? "Collapse sidebar" : "Expand sidebar");
    document.querySelector("#profile-menu").hidden = true;
    document.querySelectorAll("[data-action='toggle-profile-menu'], [data-action='user-menu']").forEach((trigger) => {
      trigger.setAttribute("aria-expanded", "false");
    });
    searchInput.value = activeSearch;
    filteredRows();
    setIdentity();
    const hasUnread = notifications.some((notification) => notification.unread && isNotificationEnabled(notification));
    document.querySelectorAll(".unread-dot, .notification-button i").forEach((indicator) => { indicator.hidden = !hasUnread; });
    const customerCount = document.querySelector('[data-page-link="customers"] .nav-count');
    const orderCount = document.querySelector('[data-page-link="orders"] .nav-count');
    if (customerCount) customerCount.textContent = String(customers.length);
    if (orderCount) orderCount.textContent = String(orders.filter((order) => ["Pending", "Processing"].includes(order.status)).length);
    appFrame.classList.remove("mobile-nav-open");
  }

  function openDialog(title, body, kind) {
    dialogContent.innerHTML = `<div class="dialog-content"><p class="eyebrow">Hope ERP</p><h2 id="dialog-title">${title}</h2><p>${body}</p><form class="dialog-form" data-dialog-form="${kind}"></form></div>`;
    dialog.showModal();
  }

  function openCustomerDialog() {
    openDialog("Add a customer", "Add a local sample record. It is saved in this browser and is not sent to a shared business database.", "customer");
    dialogContent.querySelector("form").innerHTML = `<div class="field-group"><label for="customer-company">Company or customer name</label><input id="customer-company" name="name" required autofocus></div><div class="field-group"><label for="customer-contact">Primary contact</label><input id="customer-contact" name="contact" required></div><div class="field-group"><label for="customer-email">Email address</label><input id="customer-email" name="email" type="email" required></div><div class="form-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Cancel</button><button class="button button-primary" type="submit">Add sample record</button></div>`;
  }

  function openOrderDialog() {
    openDialog("Create an order", "Add a local sample order. It is saved in this browser; a connected order service is required for shared records or fulfillment.", "order");
    dialogContent.querySelector("form").innerHTML = `<div class="field-group"><label for="order-customer">Customer</label><select id="order-customer" name="customer" required>${customers.map((customer) => `<option>${escapeHTML(customer.name)}</option>`).join("")}</select></div><div class="field-group"><label for="order-total">Order total (USD)</label><input id="order-total" name="total" type="number" min="1" step="0.01" required></div><div class="field-group"><label for="order-items">Number of items</label><input id="order-items" name="items" type="number" min="1" value="1" required></div><div class="form-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Cancel</button><button class="button button-primary" type="submit">Create sample order</button></div>`;
  }

  function openStockDialog(sku) {
    const item = inventory.find((record) => record.sku === sku);
    if (!item) return;
    openDialog("Adjust stock", `Update the sample on-hand count for ${escapeHTML(item.name)} (${escapeHTML(item.sku)}).`, "stock");
    dialogContent.querySelector("form").innerHTML = `<input type="hidden" name="sku" value="${escapeHTML(item.sku)}"><div class="field-group"><label for="stock-count">Units on hand</label><input id="stock-count" name="stock" type="number" min="0" value="${item.stock}" required></div><div class="form-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Cancel</button><button class="button button-primary" type="submit">Save sample count</button></div>`;
  }

  function openAdminAccountDialog() {
    if (!isAdmin) {
      toastError("Administrator access is required to create an admin account.");
      return;
    }
    openDialog(
      "Create Admin Account",
      "Enter the email of an existing, email-confirmed Hope ERP account. New users must first sign up through the standard account form. This action grants the administrator role; it does not create or set a password.",
      "admin-account"
    );
    dialogContent.querySelector("form").innerHTML = `<div class="field-group"><label for="admin-account-email">Registered account email</label><input id="admin-account-email" name="email" type="email" autocomplete="email" placeholder="admin@company.com" required></div><p class="form-status" id="admin-account-status" role="status" aria-live="polite"></p><div class="form-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Cancel</button><button class="button button-primary" type="submit">Grant admin access</button></div>`;
  }

  async function grantAdminAccount(form, email) {
    const submitButton = form.querySelector('button[type="submit"]');
    const status = form.querySelector("#admin-account-status");
    if (!submitButton || !status) {
      toastError("The administrator account form could not be loaded.");
      return;
    }
    if (!form.reportValidity()) return;

    submitButton.disabled = true;
    submitButton.setAttribute("aria-busy", "true");
    status.textContent = "Checking the account and granting administrator access…";
    status.classList.remove("form-status--error");
    try {
      const { data, error } = await window.hopeSupabase.getClient().rpc(
        "grant_admin_role_by_email",
        { target_email: email }
      );
      if (error) throw error;
      if (typeof data !== "boolean") {
        throw new Error("The administrator access response was invalid.");
      }
      dialog.close();
      toast(data ? `Administrator access granted to ${email}.` : `${email} already has administrator access.`);
    } catch (error) {
      status.textContent = window.HopeERPAuth.getErrorMessage(
        error,
        "Could not grant administrator access."
      );
      status.classList.add("form-status--error");
    } finally {
      submitButton.disabled = false;
      submitButton.setAttribute("aria-busy", "false");
    }
  }

  function exportCSV(filename, rows) {
    const csv = rows.map((row) => row.map((value) => {
      const text = String(value);
      const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    }).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("CSV export downloaded.");
  }

  function handleAction(button) {
    const action = button.dataset.action;
    if (action === "toggle-sidebar") {
      document.body.classList.toggle("sidebar-collapsed");
      button.setAttribute("aria-expanded", String(!document.body.classList.contains("sidebar-collapsed")));
      button.setAttribute("aria-label", document.body.classList.contains("sidebar-collapsed") ? "Expand sidebar" : "Collapse sidebar");
      saveLocalValue(`hopeSidebarCollapsed:${userScope}`, document.body.classList.contains("sidebar-collapsed"));
    } else if (action === "toggle-mobile-nav") appFrame.classList.add("mobile-nav-open");
    else if (action === "close-mobile-nav") appFrame.classList.remove("mobile-nav-open");
    else if (action === "focus-search") {
      const shouldOpen = !document.body.classList.contains("search-open");
      document.body.classList.toggle("search-open", shouldOpen);
      if (shouldOpen) searchInput.focus();
      else searchInput.blur();
    }
    else if (action === "go-notifications") window.location.hash = "notifications";
    else if (action === "go-page") window.location.hash = button.dataset.page;
    else if (action === "new-customer") openCustomerDialog();
    else if (action === "new-order") openOrderDialog();
    else if (action === "adjust-stock") openStockDialog(button.dataset.sku);
    else if (action === "create-admin-account") openAdminAccountDialog();
    else if (action === "close-dialog") dialog.close();
    else if (action === "toggle-profile-menu" || action === "user-menu") {
      const menu = document.querySelector("#profile-menu");
      menu.hidden = !menu.hidden;
      document.querySelectorAll("[data-action='toggle-profile-menu'], [data-action='user-menu']").forEach((trigger) => {
        trigger.setAttribute("aria-expanded", String(!menu.hidden));
      });
    } else if (action === "logout") {
      button.disabled = true;
      window.HopeERPAuth.signOut().then(() => {
        window.location.replace("index.html#login");
      }).catch((error) => {
        button.disabled = false;
        toastError(`Could not sign out: ${error.message || "the authentication service returned an error."}`);
      });
    } else if (action === "dismiss-banner") button.closest(".demo-banner").remove();
    else if (action === "notification-tab") {
      activeNotificationTab = button.dataset.tab;
      render();
    } else if (action === "mark-read") {
      const notification = notifications[Number(button.dataset.index)];
      if (!notification) return;
      notification.unread = false;
      persistNotifications();
      render();
      toast("Notification marked as read.");
    } else if (action === "mark-all-read") {
      notifications.forEach((notification) => { notification.unread = false; });
      persistNotifications();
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
      exportCSV("hope-erp-report-sample.csv", [["Metric", "Sample value"], ["Listed order value (USD)", orders.filter((order) => order.status !== "Cancelled").reduce((total, order) => total + Number(order.total || 0), 0)], ["Delivered orders", orders.filter((order) => order.status === "Delivered").length], ["Listed customers", customers.length], ["Data status", "Local sample data"]]);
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
  pageHost.addEventListener("input", (event) => {
    if (event.target.id === "profile-name" && event.target.value.trim()) {
      event.target.setCustomValidity("");
    }
    if (event.target.id === "confirm-new-password") {
      const newPassword = pageHost.querySelector("#new-password").value;
      event.target.setCustomValidity(event.target.value && event.target.value !== newPassword ? "Passwords do not match." : "");
    }
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (button) handleAction(button);
    if (!event.target.closest(".global-search") && !event.target.closest("[data-action='focus-search']")) {
      document.body.classList.remove("search-open");
    }
    if (!event.target.closest(".topbar-profile") && !event.target.closest(".profile-menu") && !event.target.closest(".sidebar-user")) {
      document.querySelector("#profile-menu").hidden = true;
      document.querySelectorAll("[data-action='toggle-profile-menu'], [data-action='user-menu']").forEach((trigger) => {
        trigger.setAttribute("aria-expanded", "false");
      });
    }
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("input", (event) => {
    if (event.target.name === "email") event.target.setCustomValidity("");
    if (event.target.name === "name" || event.target.name === "contact") event.target.setCustomValidity("");
  });
  dialog.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-dialog-form]");
    if (!form) return;
    event.preventDefault();
    const values = new FormData(form);
    if (form.dataset.dialogForm === "admin-account") {
      grantAdminAccount(form, String(values.get("email") || "").trim().toLowerCase());
      return;
    } else if (form.dataset.dialogForm === "customer") {
      const name = String(values.get("name") || "").trim();
      const contact = String(values.get("contact") || "").trim();
      const email = String(values.get("email") || "").trim().toLowerCase();
      form.querySelector('[name="name"]').setCustomValidity(name ? "" : "Enter a customer name.");
      form.querySelector('[name="contact"]').setCustomValidity(contact ? "" : "Enter a primary contact.");
      if (!name || !contact) {
        form.reportValidity();
        return;
      }
      const emailInput = form.querySelector('[name="email"]');
      emailInput.setCustomValidity("");
      if (customers.some((customer) => customer.email.toLowerCase() === email)) {
        emailInput.setCustomValidity("A customer with this email is already listed.");
        emailInput.reportValidity();
        return;
      }
      customers.unshift({ name, contact, email, date: new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric" }).format(new Date()), orders: 0, value: 0, status: "Active" });
      activeSearch = "";
      const saved = persistCollections();
      addNotification("New customer added", `${name} was added to the customer list.`, "Customers", "users");
      render();
      if (saved) toast("Sample customer saved in this browser.");
    } else if (form.dataset.dialogForm === "order") {
      const lastOrderNumber = orders.reduce((maximum, order) => Math.max(maximum, Number(String(order.id).replace(/^HO-/, "")) || 0), 2841);
      const customerName = String(values.get("customer") || "");
      const total = Number(values.get("total"));
      const itemCount = Number(values.get("items"));
      orders.unshift({ id: `HO-${lastOrderNumber + 1}`, customer: customerName, date: new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric" }).format(new Date()), items: itemCount, total, status: "Pending" });
      const customer = customers.find((record) => record.name === customerName);
      if (customer) {
        customer.orders += 1;
        customer.value += total;
      }
      activeSearch = "";
      const saved = persistCollections();
      if (settings.orderUpdates) addNotification("New order created", `Order HO-${lastOrderNumber + 1} for ${customerName} is pending review.`, "Orders", "bag");
      render();
      if (saved) toast("Sample order saved in this browser.");
    } else if (form.dataset.dialogForm === "stock") {
      const item = inventory.find((record) => record.sku === values.get("sku"));
      if (item) {
        item.stock = Number(values.get("stock"));
        item.updated = "Just now";
      }
      activeSearch = "";
      const saved = persistCollections();
      if (item && item.stock < item.threshold && settings.stockAlerts) {
        addNotification("Stock is running low", `${item.name} is below its reorder point with ${item.stock} units remaining.`, "Inventory", "box");
      }
      render();
      if (saved) toast("Sample stock count saved in this browser.");
    }
    dialog.close();
  });

  pageHost.addEventListener("submit", async (event) => {
    if (event.target.id === "profile-form") {
      event.preventDefault();
      const formData = new FormData(event.target);
      const updatedProfile = {
        ...profile,
        name: String(formData.get("name") || "").trim(),
        role: String(formData.get("role") || "").trim(),
        phone: String(formData.get("phone") || "").trim(),
        location: String(formData.get("location") || "").trim()
      };
      if (!updatedProfile.name) {
        event.target.querySelector("#profile-name").setCustomValidity("Enter your full name.");
        event.target.reportValidity();
        return;
      }
      event.target.querySelector("#profile-name").setCustomValidity("");
      if (!saveLocalValue(profileKey, updatedProfile)) return;
      Object.assign(profile, updatedProfile);
      currentUser.name = profile.name;
      try {
        window.sessionStorage.setItem(window.HopeERPAuth.sessionKey, JSON.stringify(currentUser));
      } catch (error) {
        toastError(`Profile saved, but the session name could not be updated: ${error.message || "session storage is unavailable."}`);
      }
      editingProfile = false;
      render();
      toast("Profile saved in this browser.");
    } else if (event.target.id === "password-form") {
      event.preventDefault();
      const form = event.target;
      const currentPassword = form.elements.currentPassword.value;
      const newPassword = form.elements.newPassword.value;
      const confirmation = form.elements.confirmPassword;
      const status = form.querySelector("#password-status");
      const submitButton = form.querySelector('[type="submit"]');
      if (newPassword !== confirmation.value) {
        confirmation.setCustomValidity("Passwords do not match.");
        event.target.reportValidity();
        return;
      }
      confirmation.setCustomValidity("");
      submitButton.disabled = true;
      submitButton.setAttribute("aria-busy", "true");
      status.textContent = "Updating password…";
      status.classList.remove("form-status--error");
      try {
        await window.HopeERPAuth.changePassword(currentUser.email, currentPassword, newPassword);
        form.reset();
        status.textContent = "Password updated.";
        toast("Password updated for your account.");
      } catch (error) {
        status.textContent = error.message || "Could not update your password.";
        status.classList.add("form-status--error");
      } finally {
        submitButton.disabled = false;
        submitButton.setAttribute("aria-busy", "false");
      }
    }
  });

  pageHost.addEventListener("change", (event) => {
    const input = event.target.closest("[data-setting]");
    if (!input) return;
    const updatedSettings = { ...settings, [input.dataset.setting]: input.checked };
    if (!saveLocalValue(settingsKey, updatedSettings)) {
      input.checked = settings[input.dataset.setting];
      return;
    }
    settings = updatedSettings;
    document.body.classList.toggle("compact-tables", settings.compactTables);
    toast("Preference saved on this device.");
  });

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      document.body.classList.add("search-open");
      searchInput.focus();
    }
    if (event.key === "Escape") {
      appFrame.classList.remove("mobile-nav-open");
      document.body.classList.remove("search-open");
      document.querySelector("#profile-menu").hidden = true;
      document.querySelectorAll("[data-action='toggle-profile-menu'], [data-action='user-menu']").forEach((trigger) => {
        trigger.setAttribute("aria-expanded", "false");
      });
    }
  });

  window.addEventListener("hashchange", render);
  if (readLocalValue(`hopeSidebarCollapsed:${userScope}`, false, (value) => typeof value === "boolean")) document.body.classList.add("sidebar-collapsed");
  render();
}