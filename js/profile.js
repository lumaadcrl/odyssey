/* ODYSSEY - customer/admin profile management. */
(function () {
  "use strict";

  var O = window.Odyssey;
  var profileForm = document.getElementById("profile-form");
  var passwordForm = document.getElementById("password-form");
  var profStatus = document.getElementById("profile-status");
  var pwStatus = document.getElementById("password-status");

  O.auth.requireUser().then(function (user) {
    if (!user) return;
    document.getElementById("prof-name").value = user.name || "";
    document.getElementById("prof-email").value = user.email || "";
    document.getElementById("prof-phone").value = user.phone || "";
    document.getElementById("prof-role").value = user.role === "admin" ? "Platform Administrator" : "Traveler (Customer)";
    document.getElementById("prof-address").value = user.address || "";
    document.getElementById("prof-emergency").value = user.emergencyContact || "";
    if (user.role === "admin") {
      document.getElementById("profile-admin-link").hidden = false;
    }
  });

  profileForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    profStatus.textContent = "";
    profStatus.className = "od-form-status od-field--span";
    try {
      await O.api.put("/api/profile", {
        name: document.getElementById("prof-name").value.trim(),
        phone: document.getElementById("prof-phone").value.trim(),
        address: document.getElementById("prof-address").value.trim(),
        emergencyContact: document.getElementById("prof-emergency").value.trim()
      });
      O.auth.clearCache();
      profStatus.textContent = "Profile updated successfully.";
      profStatus.classList.add("is-success");
    } catch (err) {
      profStatus.textContent = err.message || "Could not update profile.";
      profStatus.classList.add("is-error");
    }
  });

  passwordForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    pwStatus.textContent = "";
    pwStatus.className = "od-form-status";
    var pwNew = document.getElementById("pw-new").value;
    var pwConf = document.getElementById("pw-confirm").value;
    if (pwNew !== pwConf) {
      pwStatus.textContent = "New passwords do not match.";
      pwStatus.classList.add("is-error");
      return;
    }
    try {
      await O.api.put("/api/profile/password", {
        currentPassword: document.getElementById("pw-current").value,
        newPassword: pwNew
      });
      passwordForm.reset();
      pwStatus.textContent = "Password changed successfully.";
      pwStatus.classList.add("is-success");
    } catch (err) {
      pwStatus.textContent = err.message || "Could not update password.";
      pwStatus.classList.add("is-error");
    }
  });
})();
