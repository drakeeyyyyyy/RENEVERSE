"use strict";

const SUPABASE_URL = "https://zwhntonmkyejfveockjp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_K88zWGaXntIpeIYlxK1Iaw_7xzIYQYT";
const APP_SESSION_KEY = "hopeERPUser";

const loginPanel = document.querySelector("#login-panel");
const createPanel = document.querySelector("#create-panel");
const forgotPanel = document.querySelector("#forgot-panel");
const resetPanel = document.querySelector("#reset-panel");
const loginForm = document.querySelector("#login-form");
const createForm = document.querySelector("#create-form");
const forgotForm = document.querySelector("#forgot-form");
const resetForm = document.querySelector("#reset-form");
const createName = document.querySelector("#create-name");
const createPassword = document.querySelector("#create-password");
const confirmPassword = document.querySelector("#confirm-password");
const loginStatus = document.querySelector("#login-status");
const createStatus = document.querySelector("#create-status");
const forgotStatus = document.querySelector("#forgot-status");
const resetStatus = document.querySelector("#reset-status");

let supabaseClient;
let adminLoginMode = false;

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

function setLoginMode(isAdminMode) {
  adminLoginMode = isAdminMode;
  document.querySelector("#login-title").textContent = isAdminMode ? "Administrator sign in" : "Welcome back";
  document.querySelector("#login-description").textContent = isAdminMode
    ? "Sign in with an account that has administrator access."
    : "Sign in to pick up where you left off.";
  document.querySelector("#login-submit-label").textContent = isAdminMode ? "Admin sign in" : "Sign in";
  document.querySelector("#admin-login-prompt").hidden = isAdminMode;
  document.querySelector("#standard-login-prompt").hidden = !isAdminMode;
}

function showPanel(panelName, updateLocation) {
  if (!loginPanel || !createPanel || !forgotPanel || !resetPanel) return;
  const isAdminMode = panelName === "admin-login";
  const activePanel = isAdminMode ? "login" : panelName;
  const panels = {
    login: loginPanel,
    create: createPanel,
    forgot: forgotPanel,
    reset: resetPanel
  };
  if (!panels[activePanel]) return;

  Object.keys(panels).forEach((name) => {
    panels[name].hidden = name !== activePanel;
  });
  resetForm.hidden = false;
  document.querySelector("#reset-success-link").hidden = true;
  setLoginMode(isAdminMode);
  document.title = activePanel === "create"
    ? "Create account | Hope ERP"
    : activePanel === "reset"
      ? "Set new password | Hope ERP"
      : activePanel === "forgot"
        ? "Reset password | Hope ERP"
        : isAdminMode
          ? "Admin sign in | Hope ERP"
          : "Sign in | Hope ERP";

  [loginStatus, createStatus, forgotStatus, resetStatus].forEach((status) => setStatus(status, "", false));

  if (updateLocation) {
    const hashes = {
      login: isAdminMode ? "#admin-login" : "#login",
      create: "#create",
      forgot: "#forgot-password",
      reset: "#reset-password"
    };
    window.history.replaceState(null, "", hashes[activePanel]);
  }

  const focusTargets = {
    login: "#login-email",
    create: "#create-name",
    forgot: "#forgot-email",
    reset: "#new-password"
  };
  document.querySelector(focusTargets[activePanel]).focus();
}

function getPanelFromLocation() {
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const queryParams = new URLSearchParams(window.location.search);
  if (hashParams.get("type") === "recovery" || queryParams.get("type") === "recovery") return "reset";
  if (hashParams.has("error_code") || queryParams.has("error_code")) return "reset";
  if (window.location.hash === "#admin-login") return "admin-login";
  if (window.location.hash === "#create") return "create";
  if (window.location.hash === "#forgot-password") return "forgot";
  if (window.location.hash === "#reset-password") return "reset";
  return "login";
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

async function hasAdminAccess() {
  const { data, error } = await getClient().rpc("get_my_permissions");
  if (error) throw error;
  if (!Array.isArray(data)) {
    throw new Error("The administrator permissions response was invalid.");
  }
  return data.some((permission) => permission.permission_code === "users.manage");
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
  hasAdminAccess,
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
    button.addEventListener("click", () => {
      const view = button.dataset.view;
      showPanel(view === "forgot-password" ? "forgot" : view === "reset-password" ? "reset" : view, true);
    });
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
      if (adminLoginMode) {
        if (!await hasAdminAccess()) {
          const { error: signOutError } = await getClient().auth.signOut({ scope: "local" });
          if (signOutError) throw signOutError;
          throw new Error("This account does not have administrator access.");
        }
      }
      loginForm.elements.password.value = "";
      window.location.assign(adminLoginMode ? "app.html#admin" : "app.html");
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

  forgotForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = forgotForm.elements.email.value.trim().toLowerCase();
    setSubmitting(forgotForm, true);
    setStatus(forgotStatus, "Sending a password reset link…", false);

    try {
      const redirectTo = new URL("index.html", window.location.href).toString();
      const { error } = await getClient().auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      setStatus(
        forgotStatus,
        "If an account exists for that email, a password reset link has been sent.",
        false
      );
    } catch (error) {
      setStatus(forgotStatus, getErrorMessage(error, "Could not send a password reset link."), true);
    } finally {
      setSubmitting(forgotForm, false);
    }
  });

  resetForm.addEventListener("input", () => {
    const password = resetForm.elements.password.value;
    const confirmation = resetForm.elements.confirmPassword;
    confirmation.setCustomValidity(
      confirmation.value && confirmation.value !== password ? "Passwords do not match." : ""
    );
  });
  resetForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = resetForm.elements.password.value;
    const confirmation = resetForm.elements.confirmPassword;
    confirmation.setCustomValidity(
      confirmation.value === password ? "" : "Passwords do not match."
    );
    if (!resetForm.reportValidity()) return;

    setSubmitting(resetForm, true);
    setStatus(resetStatus, "Updating your password…", false);
    try {
      const client = getClient();
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) {
        throw new Error("This password reset link is invalid or expired. Request a new link.");
      }
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      resetForm.reset();
      resetForm.hidden = true;
      document.querySelector("#reset-success-link").hidden = false;
      setStatus(resetStatus, "Your password has been updated.", false);
    } catch (error) {
      setStatus(resetStatus, getErrorMessage(error, "Could not update your password."), true);
    } finally {
      setSubmitting(resetForm, false);
    }
  });

  showPanel(getPanelFromLocation(), false);
  const callbackError = new URLSearchParams(window.location.hash.slice(1)).get("error_description")
    || new URLSearchParams(window.location.search).get("error_description");
  if (callbackError) {
    setStatus(resetStatus, callbackError, true);
  } else if (getPanelFromLocation() === "reset") {
    try {
      const client = getClient();
      client.auth.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY") showPanel("reset", false);
      });
      client.auth.getSession().then(({ data, error }) => {
        if (error) throw error;
        if (!data.session) {
          throw new Error("This password reset link is invalid or expired. Request a new link.");
        }
      }).catch((error) => {
        setStatus(resetStatus, getErrorMessage(error, "Could not verify the password reset link."), true);
      });
    } catch (error) {
      setStatus(resetStatus, getErrorMessage(error, "Could not verify the password reset link."), true);
    }
  }

  const authError = new URLSearchParams(window.location.search).get("authError");
  if (authError) setStatus(loginStatus, authError, true);
  window.addEventListener("hashchange", () => {
    showPanel(getPanelFromLocation(), false);
  });
}
