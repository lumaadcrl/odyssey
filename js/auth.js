
import { initializeApp, getApps } from "firebase/app";
import {
    FacebookAuthProvider,
    GoogleAuthProvider,
    getAuth,
    signInWithPopup
} from "firebase/auth";

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID
};

const hasFirebaseConfig = Object.values(firebaseConfig).every(Boolean);
const AUTH_SESSION_KEY = "odyssey.auth-session.v1";

function saveBrowserSession(user) {
    const email = String(user.email || "").trim();
    if (!email) return;
    try {
        localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({
            email,
            displayName: String(user.displayName || email.split("@")[0]),
            signedInAt: new Date().toISOString()
        }));
    } catch (error) {
        console.warn("Could not save the browser sign-in session:", error);
    }
}

function redirectAfterSignIn() {
    const redirect = new URLSearchParams(window.location.search).get("redirect");
    if (!redirect) return false;
    try {
        const target = new URL(redirect, window.location.origin);
        if (target.origin !== window.location.origin) return false;
        window.location.assign(target.pathname + target.search + target.hash);
        return true;
    } catch {
        return false;
    }
}

const auth = hasFirebaseConfig
    ? getAuth(getApps().length ? getApps()[0] : initializeApp(firebaseConfig))
    : null;

document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // PASSWORD VISIBILITY ICONS
    // ==========================================

    const eyeIcon = `
        <svg xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true">

            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/>
            <circle cx="12" cy="12" r="3"/>

        </svg>
    `;

    const eyeOffIcon = `
        <svg xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true">

            <path d="m3 3 18 18"/>
            <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/>
            <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a14 14 0 0 1-3 3.8"/>
            <path d="M6.6 6.6C3.6 8.5 2 12 2 12s3.5 7 10 7c1.1 0 2.1-.2 3-.5"/>

        </svg>
    `;


    // ==========================================
    // PASSWORD VISIBILITY TOGGLE
    // ==========================================

    document.querySelectorAll("[data-toggle-password]").forEach((button) => {

        const input = document.getElementById(
            button.dataset.togglePassword
        );

        if (!input) return;

        button.innerHTML = eyeIcon;

        button.addEventListener("click", () => {

            const showPassword = input.type === "password";

            input.type = showPassword ? "text" : "password";

            button.innerHTML = showPassword ? eyeOffIcon : eyeIcon;

            button.setAttribute(
                "aria-label",
                showPassword ? "Hide password" : "Show password"
            );

        });

    });


    // ==========================================
    // PLACEHOLDER ACTIONS
    // ==========================================

    const authFeedback = document.getElementById("signin-feedback")
        || document.getElementById("signup-feedback");

    document.querySelectorAll("[data-auth-provider]").forEach((button) => {

        button.addEventListener("click", (event) => {

            event.preventDefault();

            if (!auth) {
                authFeedback.textContent = "Social sign-in is not configured yet. Add the Firebase web app settings to your .env file.";
                return;
            }

            const provider = button.dataset.authProvider === "google"
                ? new GoogleAuthProvider()
                : new FacebookAuthProvider();

            button.disabled = true;
            authFeedback.textContent = "Connecting to your account...";

            signInWithPopup(auth, provider)
                .then(({ user }) => {
                    saveBrowserSession(user);
                    authFeedback.textContent = `Signed in as ${user.displayName || user.email || "your account"}.`;
                    redirectAfterSignIn();
                })
                .catch((error) => {
                    if (error.code === "auth/popup-closed-by-user" || error.code === "auth/cancelled-popup-request") {
                        authFeedback.textContent = "Sign-in was cancelled.";
                    } else {
                        authFeedback.textContent = "Unable to sign in. Check the provider setup and try again.";
                        console.error("Social sign-in failed:", error);
                    }
                })
                .finally(() => {
                    button.disabled = false;
                });

        });

    });


    // ==========================================
    // FORM ERROR HANDLING
    // ==========================================

    const setError = (id, message) => {

        const errorElement = document.querySelector(
            `[data-error-for="${id}"]`
        );

        if (errorElement) {
            errorElement.textContent = message;
        }

    };


    const clearErrors = (form) => {

        form.querySelectorAll("[data-error-for]").forEach((element) => {
            element.textContent = "";
        });

    };


    // ==========================================
    // EMAIL VALIDATION
    // ==========================================

    const validEmail = (email) => {

        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    };


    // ==========================================
    // SIGN IN FORM VALIDATION
    // ==========================================

    const signinForm = document.getElementById("signin-form");

    if (signinForm) {

        signinForm.addEventListener("submit", (event) => {

            event.preventDefault();

            clearErrors(signinForm);

            const email = signinForm.elements.email.value.trim();
            const password = signinForm.elements.password.value;

            let isValid = true;


            // Validate email
            if (!validEmail(email)) {

                setError(
                    "signin-email",
                    "Enter a valid email address."
                );

                isValid = false;

            }


            // Validate password
            if (!password) {

                setError(
                    "signin-password",
                    "Enter your password."
                );

                isValid = false;

            }


            // Display feedback
            const feedback = document.getElementById("signin-feedback");

            if (feedback) {
                feedback.textContent = "";
            }
            if (isValid) {
                saveBrowserSession({ email, displayName: email.split("@")[0] });
                if (!redirectAfterSignIn() && feedback) {
                    feedback.textContent = `Signed in on this browser as ${email}.`;
                }
            }

        });

    }


    // ==========================================
    // SIGN UP FORM VALIDATION
    // ==========================================

    const signupForm = document.getElementById("signup-form");

    if (signupForm) {

        signupForm.addEventListener("submit", (event) => {

            event.preventDefault();

            clearErrors(signupForm);

            const name = signupForm.elements.name.value.trim();
            const email = signupForm.elements.email.value.trim();
            const password = signupForm.elements.password.value;
            const confirmPassword = signupForm.elements.confirmPassword.value;
            const termsAccepted = signupForm.elements.terms.checked;

            let isValid = true;


            // Validate full name
            if (name.length < 2) {

                setError(
                    "signup-name",
                    "Enter your full name."
                );

                isValid = false;

            }


            // Validate email
            if (!validEmail(email)) {

                setError(
                    "signup-email",
                    "Enter a valid email address."
                );

                isValid = false;

            }


            // Validate password
            if (password.length < 8) {

                setError(
                    "signup-password",
                    "Password must contain at least 8 characters."
                );

                isValid = false;

            }


            // Validate password confirmation
            if (!confirmPassword || confirmPassword !== password) {

                setError(
                    "signup-confirm",
                    "Your passwords do not match."
                );

                isValid = false;

            }


            // Validate terms and conditions
            if (!termsAccepted) {

                setError(
                    "signup-terms",
                    "You must accept the Terms of Service and Privacy Policy."
                );

                isValid = false;

            }


            // Display feedback
            const feedback = document.getElementById("signup-feedback");

            if (feedback) {

                feedback.textContent = isValid
                    ? "Your details look good. Connect this form to your authentication backend to create an account."
                    : "";

            }

        });

    }

});
