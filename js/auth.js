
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

    document.querySelectorAll("[data-demo-link]").forEach((button) => {

        button.addEventListener("click", (event) => {

            event.preventDefault();

            alert(
                `${button.dataset.demoLink} is not connected yet.`
            );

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

                feedback.textContent = isValid
                    ? "Your details look good. Connect this form to your authentication backend to sign in."
                    : "";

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
