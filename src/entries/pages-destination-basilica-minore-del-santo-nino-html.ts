import "../styles/tailwind.css";

async function bootstrap(): Promise<void> {
  await import("../../js/main.js");
  await import("../../js/navigation.js");
}

void bootstrap();
