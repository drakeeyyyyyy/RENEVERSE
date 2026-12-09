"use strict";

const SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "YOUR_SUPABASE_PUBLISHABLE_KEY";

const loginPanel = document.querySelector("#login-panel");
const createPanel = document.querySelector("#create-panel");
const loginForm = document.querySelector("#login-form");
const createForm = document.querySelector("#create-form");
const createName = document.querySelector("#create-name");
const createPassword = document.querySelector("#create-password");
const confirmPassword = document.querySelector("#confirm-password");

let supabaseClient = null;

function getSupabaseClient() {
  if (supabaseClient) {
    return supabaseClient;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    throw new Error("The Supabase client could not load. Check your connection and reload.");
  }

  if (
    !SUPABASE_URL.startsWith("https://") ||
    SUPABASE_URL.includes("YOUR_") ||
    !SUPABASE_PUBLISHABLE_KEY ||
    SUPABASE_PUBLISHABLE_KEY.includes("YOUR_")
  ) {
    throw new Error("Configure the Supabase project URL and publishable key in hope-auth.js.");
  }

  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return supabaseClient;
}

window.hopeSupabase = Object.freeze({ getClient: getSupabaseClient });

function setStatus(element, message, isError) {
  element.textContent = message;
  element.classList.toggle("form-status--error", isError);
}

function setSubmitting(form, isSubmitting) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = isSubmitting;
  button.setAttribute("aria-busy", String(isSubmitting));
}

function showPanel(panelName, updateLocation) {
  const showCreate = panelName === "create";
  loginPanel.hidden = showCreate;
  createPanel.hidden = !showCreate;
  document.title = showCreate ? "Create account | Hope ERP" : "Sign in | Hope ERP";

  document.querySelector("#login-status").textContent = "";
  document.querySelector("#create-status").textContent = "";

  if (updateLocation) {
    window.history.replaceState(null, "", showCreate ? "#create" : "#login");
  }

  (showCreate ? createName : document.querySelector("#login-email")).focus();
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => showPanel(button.dataset.view, true));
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

createName.addEventListener("input", validateName);
createPassword.addEventListener("input", validatePasswordMatch);
confirmPassword.addEventListener("input", validatePasswordMatch);

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = document.querySelector("#login-status");
  const email = loginForm.elements.email.value.trim().toLowerCase();
  const password = loginForm.elements.password.value;

  setSubmitting(loginForm, true);
  setStatus(status, "Signing in...", false);

  try {
    const { data, error } = await getSupabaseClient().auth.signInWithPassword({
      email,
      password
    });
    if (error) {
      throw error;
    }

    const name = data.user.user_metadata.full_name;
    setStatus(status, name ? `Signed in successfully. Welcome, ${name}.` : "Signed in successfully.", false);
    loginForm.elements.password.value = "";
  } catch (error) {
    setStatus(status, error.message || "Sign-in failed. Please try again.", true);
  } finally {
    setSubmitting(loginForm, false);
  }
});

createForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  validateName();
  validatePasswordMatch();
  if (!createForm.reportValidity()) {
    return;
  }

  const status = document.querySelector("#create-status");
  const name = createName.value.trim();
  const email = createForm.elements.email.value.trim().toLowerCase();
  const password = createPassword.value;

  setSubmitting(createForm, true);
  setStatus(status, "Creating your account...", false);

  try {
    const { data, error } = await getSupabaseClient().auth.signUp({
      email,
      password,
      options: { data: { full_name: name } }
    });
    if (error) {
      throw error;
    }

    createForm.reset();
    setStatus(
      status,
      data.session
        ? "Your account was created. You are signed in."
        : "Your account was created. Check your email to confirm it before signing in.",
      false
    );
    if (data.session) {
      window.setTimeout(() => showPanel("login", true), 900);
    }
  } catch (error) {
    setStatus(status, error.message || "Account creation failed. Please try again.", true);
  } finally {
    setSubmitting(createForm, false);
  }
});

showPanel(window.location.hash === "#create" ? "create" : "login", false);
