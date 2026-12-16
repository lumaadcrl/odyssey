/* ODYSSEY - login & registration controller. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var params = new URLSearchParams(window.location.search);
  var rawRedirect = params.get("redirect") || "";
  var safeRedirect = rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") ? rawRedirect : "";

  var tabs = document.querySelectorAll("[data-auth-tab]");
  var loginForm = document.getElementById("login-form");
  var registerForm = document.getElementById("register-form");
  var loginErr = document.getElementById("login-error");
  var regErr = document.getElementById("register-error");
  var redirectNote = document.getElementById("auth-redirect-note");

  if (safeRedirect) {
    redirectNote.hidden = false;
    redirectNote.textContent = "Please sign in or create an account to continue to your requested page.";
  }

  function switchTab(mode) {
    tabs.forEach(function (t) {
      var active = t.dataset.authTab === mode;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", String(active));
    });
    loginForm.hidden = mode !== "login";
    registerForm.hidden = mode !== "register";
    loginErr.textContent = "";
    regErr.textContent = "";
  }

  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      switchTab(tab.dataset.authTab);
    });
  });

  if (params.get("mode") === "register") {
    switchTab("register");
  }

  function redirectAfterAuth(user) {
    if (safeRedirect) {
      window.location.href = safeRedirect;
      return;
    }
    window.location.href = user.role === "admin" ? "admin.html" : "reservations.html";
  }

  O.auth.getSession(true).then(function (session) {
    if (session && session.user) {
      redirectAfterAuth(session.user);
    }
  });

  document.getElementById("demo-customer").addEventListener("click", function () {
    switchTab("login");
    document.getElementById("login-email").value = "traveler@odyssey.ph";
    document.getElementById("login-password").value = "Traveler123!";
    loginErr.textContent = "";
  });

  document.getElementById("demo-admin").addEventListener("click", function () {
    switchTab("login");
    document.getElementById("login-email").value = "admin@odyssey.ph";
    document.getElementById("login-password").value = "Admin123!";
    loginErr.textContent = "";
  });

  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    loginErr.textContent = "";
    var btn = document.getElementById("login-submit");
    btn.disabled = true;
    try {
      var data = await O.api.post("/api/auth/login", {
        email: document.getElementById("login-email").value.trim(),
        password: document.getElementById("login-password").value
      });
      O.auth.clearCache();
      redirectAfterAuth(data.user);
    } catch (err) {
      loginErr.textContent = err.message || "Could not sign in.";
    } finally {
      btn.disabled = false;
    }
  });

  registerForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    regErr.textContent = "";
    var btn = document.getElementById("register-submit");
    btn.disabled = true;
    try {
      var data = await O.api.post("/api/auth/register", {
        name: document.getElementById("reg-name").value.trim(),
        email: document.getElementById("reg-email").value.trim(),
        phone: document.getElementById("reg-phone").value.trim(),
        address: document.getElementById("reg-address").value.trim(),
        password: document.getElementById("reg-password").value
      });
      O.auth.clearCache();
      redirectAfterAuth(data.user);
    } catch (err) {
      regErr.textContent = err.message || "Could not create account.";
    } finally {
      btn.disabled = false;
    }
  });
})();
