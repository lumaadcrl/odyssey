import "../styles/tailwind.css";

async function bootstrap(): Promise<void> {
  await import("../../js/auth.js");
}

void bootstrap();
