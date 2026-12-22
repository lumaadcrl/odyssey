import "../styles/tailwind.css";

async function bootstrap(): Promise<void> {
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/main.js");
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/navigation.js");
  // @ts-expect-error Legacy browser scripts intentionally expose globals and are imported for side effects.
  await import("../../js/contact.js");
}

void bootstrap();
