import nodemailer from "nodemailer";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { contactMessages } from "../../db/schema.js";

const response = (status: number, message: string) => new Response(
  JSON.stringify({ message }),
  {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff"
    }
  }
);

const cleanHeader = (value: string) => value.replace(/[\r\n\x00-\x1f\x7f]+/g, " ").trim();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default async (request: Request) => {
  if (request.method !== "POST") {
    return response(405, "Use the contact form to send a message.");
  }

  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return response(415, "The contact form sent an unsupported request.");
  }

  let fields: any;
  try {
    fields = await request.json();
  } catch {
    return response(400, "The contact form data could not be read.");
  }

  if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
    return response(400, "The contact form data is invalid.");
  }

  const fieldValue = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const name = cleanHeader(fieldValue(fields.name));
  const email = fieldValue(fields.email);
  const subject = cleanHeader(fieldValue(fields.subject));
  const message = fieldValue(fields.message)
    .replace(/\r\n?/g, "\n")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");

  if (fieldValue(fields.website) !== "") {
    return response(400, "The form could not be validated. Please try again.");
  }
  if (name.length === 0 || name.length > 160) {
    return response(400, "Enter a name of 1–160 characters.");
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    return response(400, "Enter a valid email address.");
  }
  if (subject.length > 120) {
    return response(400, "Keep the subject under 120 characters.");
  }
  if (message.length === 0 || message.length > 10000) {
    return response(400, "Enter a message of 1–10,000 characters.");
  }

  // Save the message first so it is kept even if email delivery fails.
  let savedId: number | null = null;
  try {
    const [row] = await db
      .insert(contactMessages)
      .values({ name, email, subject, message })
      .returning({ id: contactMessages.id });
    savedId = row.id;
  } catch (error) {
    console.error("Saving contact message failed:", error instanceof Error ? error.message : "UNKNOWN");
  }

  const setStatus = async (emailStatus: string) => {
    if (savedId === null) return;
    try {
      await db.update(contactMessages).set({ emailStatus }).where(eq(contactMessages.id, savedId));
    } catch (error) {
      console.error("Updating contact message status failed:", error instanceof Error ? error.message : "UNKNOWN");
    }
  };

  const gmailUser = (process.env.GMAIL_USER || "").trim();
  const appPassword = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "");
  const recipient = (process.env.CONTACT_RECIPIENT || "").trim();
  if (!emailPattern.test(gmailUser) || !appPassword || !emailPattern.test(recipient)) {
    await setStatus("not_configured");
    if (savedId !== null) {
      return response(200, "Thanks — your message was received by Shiv.");
    }
    return response(503, "Your message could not be sent right now. Please email Shiv directly.");
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    requireTLS: true,
    auth: { user: gmailUser, pass: appPassword },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    disableFileAccess: true,
    disableUrlAccess: true
  });

  try {
    await transporter.sendMail({
      from: { name: "Shiv Kumar Portfolio", address: gmailUser },
      to: recipient,
      replyTo: { name, address: email },
      subject: subject || `Portfolio enquiry from ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}\n`
    });
  } catch (error) {
    const errorCode = error && typeof error === "object" && "code" in error
      ? (error as { code: unknown }).code
      : "UNKNOWN";
    console.error("Netlify contact email delivery failed:", errorCode);
    await setStatus("failed");
    if (savedId !== null) {
      return response(200, "Thanks — your message was received by Shiv.");
    }
    return response(502, "Gmail could not send your message. Please try again or email Shiv directly.");
  } finally {
    transporter.close();
  }

  await setStatus("sent");
  return response(200, "Thanks — your message was sent to Shiv.");
};
