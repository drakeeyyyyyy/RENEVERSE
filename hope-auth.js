"use strict";

const SUPABASE_URL = "https://your-actual-project-ref.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "your-actual-publishable-or-anon-key";
const APP_SESSION_KEY = "hopeERPUser";

const loginPanel = document.querySelector("#login-panel");
const createPanel = document.querySelector("#create-panel");
const loginForm = document.querySelector("#login-form");
const createForm = document.querySelector("#create-form");
const createName = document.querySelector("#create-name");
const createPassword = document.querySelector("#create-password");
const confirmPassword = document.querySelector("#confirm-password");
const loginStatus = document.querySelector("#login-status");
const createStatus = document.querySelector("#create-status");

let supabaseClient;

function isPlaceholder(value) {
  return !value || [
    /your[-_ ]?(?:actual[-_ ]?)?(?:project[-_ ]?ref|supabase|publishable|anon)/i,
    /publishable[-_ ]?or[-_ ]?anon[-_ ]?key/i,
    /replace[-_ ]?me|placeholder|<[^>]+>/i
  ].some((pattern) => pattern.test(value));
}

function getClient() {
  if (supabaseClient) return supabaseClient;

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    throw new Error("The Supabase client could not load. Check your connection and reload.");
  }
  const projectUrl = SUPABASE_URL.trim().replace(/\/+$/, "");
  const publishableKey = SUPABASE_PUBLISHABLE_KEY.trim();
  if (isPlaceholder(projectUrl) || isPlaceholder(publishableKey) || /\s/.test(publishableKey)) {
    throw new Error("Configure the Supabase project URL and publishable key in hope-auth.js.");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(projectUrl);
  } catch {
    throw new Error("The Supabase project URL must be a valid HTTPS URL.");
  }
  if (
    parsedUrl.protocol !== "https:" ||
    !parsedUrl.hostname ||
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.pathname !== "/" ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error("The Supabase project URL must be a valid HTTPS project URL without a path or query.");
  }

  supabaseClient = window.supabase.createClient(projectUrl, publishableKey);
  return supabaseClient;
}

function getErrorMessage(error, fallback) {
  const message = error && typeof error.message === "string" ? error.message.trim() : "";
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(message)) {
    return "Could not reach Supabase. Verify the project URL and publishable key belong to the same active project, and check your network, VPN, and browser extensions. If it continues, check the browser console for DNS, CORS, or blocked-request errors.";
  }
  return message || fallback;
}

function setStatus(element, message, isError) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("form-status--error", isError);
}

function setSubmitting(form, isSubmitting) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = isSubmitting;
  button.setAttribute("aria-busy", String(isSubmitting));
}

function appUser(user) {
  if (!user || !user.id || !user.email) {
    throw new Error("The authentication service returned an incomplete user account.");
  }
  return {
    id: user.id,
    email: user.email,
    name: user.user_metadata && user.user_metadata.full_name
      ? user.user_metadata.full_name
      : user.email.split("@")[0],
    createdAt: user.created_at || new Date().toISOString()
  };
}

function showPanel(panelName, updateLocation) {
  if (!loginPanel || !createPanel) return;
  const showCreate = panelName === "create";
  loginPanel.hidden = showCreate;
  createPanel.hidden = !showCreate;
  document.title = showCreate ? "Create account | Hope ERP" : "Sign in | Hope ERP";

  setStatus(loginStatus, "", false);
  setStatus(createStatus, "", false);

  if (updateLocation) {
    window.history.replaceState(null, "", showCreate ? "#create" : "#login");
  }

  (showCreate ? createName : document.querySelector("#login-email")).focus();
}

function validatePasswordMatch() {
  confirmPassword.setCustomValidity(
    confirmPassword.value && confirmPassword.value !== createPassword.value
      ? "Passwords do not match."
      : ""
  );
}

function validateName() {
  createName.setCustomValidity(createName.value.trim() ? "" : "Enter your full name.");
}

async function getCurrentUser() {
  const { data, error } = await getClient().auth.getUser();
  if (error) throw error;
  return data.user ? appUser(data.user) : null;
}

async function signOut() {
  try {
    const { error } = await getClient().auth.signOut({ scope: "local" });
    if (error) throw error;
  } finally {
    window.sessionStorage.removeItem(APP_SESSION_KEY);
  }
}

async function changePassword(email, currentPassword, newPassword) {
  const client = getClient();
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password: currentPassword
  });
  if (signInError) throw signInError;

  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

window.hopeSupabase = Object.freeze({ getClient });
window.HopeERPAuth = Object.freeze({
  getCurrentUser,
  getErrorMessage,
  signOut,
  changePassword,
  appUser,
  sessionKey: APP_SESSION_KEY
});

document.querySelectorAll("[data-password-target]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.passwordTarget);
    const shouldShow = input.type === "password";
    input.type = shouldShow ? "text" : "password";
    button.textContent = shouldShow ? "HIDE" : "SHOW";
    button.setAttribute("aria-label", shouldShow ? "Hide password" : "Show password");
    button.setAttribute("aria-pressed", String(shouldShow));
  });
});

if (loginForm && createForm) {
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => showPanel(button.dataset.view, true));
  });

  createName.addEventListener("input", validateName);
  createPassword.addEventListener("input", validatePasswordMatch);
  confirmPassword.addEventListener("input", validatePasswordMatch);

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = loginForm.elements.email.value.trim().toLowerCase();
    const password = loginForm.elements.password.value;

    setSubmitting(loginForm, true);
    setStatus(loginStatus, "Signing in…", false);

    try {
      const { data, error } = await getClient().auth.signInWithPassword({ email, password });
      if (error) throw error;
      appUser(data.user);
      loginForm.elements.password.value = "";
      window.location.assign("app.html");
    } catch (error) {
      setStatus(loginStatus, getErrorMessage(error, "Sign-in failed. Please try again."), true);
    } finally {
      setSubmitting(loginForm, false);
    }
  });

  createForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    validateName();
    validatePasswordMatch();
    if (!createForm.reportValidity()) return;

    setSubmitting(createForm, true);
    setStatus(createStatus, "Creating your account…", false);

    try {
      const { data, error } = await getClient().auth.signUp({
        email: createForm.elements.email.value.trim().toLowerCase(),
        password: createPassword.value,
        options: { data: { full_name: createName.value.trim() } }
      });
      if (error) throw error;

      createForm.reset();
      if (data.session && data.user) {
        appUser(data.user);
        window.location.assign("app.html");
      } else {
        setStatus(
          createStatus,
          "Your account was created. Check your email to confirm it before signing in.",
          false
        );
      }
    } catch (error) {
      setStatus(createStatus, getErrorMessage(error, "Account creation failed. Please try again."), true);
    } finally {
      setSubmitting(createForm, false);
    }
  });

  showPanel(window.location.hash === "#create" ? "create" : "login", false);
  const authError = new URLSearchParams(window.location.search).get("authError");
  if (authError) setStatus(loginStatus, authError, true);
  window.addEventListener("hashchange", () => {
    showPanel(window.location.hash === "#create" ? "create" : "login", false);
  });
}
