import { expect, test } from "vitest";
import { contactLinks } from "@/lib/contact";
import { getProfile } from "@/lib/profile";
import { getDictionary } from "@/lib/i18n";

test("phone and messenger links use digits only", () => {
  const p = { ...getProfile("en"), phone: "+30 231 000 0000", whatsapp: "+30 231 000 0000", viber: undefined };
  const links = contactLinks(p, getDictionary("en").contact);
  expect(links.find((l) => l.label === "Phone")?.href).toBe("tel:+302310000000");
  expect(links.find((l) => l.label === "WhatsApp")?.href).toBe("https://wa.me/302310000000");
  expect(links.some((l) => l.label === "Viber")).toBe(false);
});
