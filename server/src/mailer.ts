import nodemailer from "nodemailer";
import { config } from "./config.js";
import type { EmailTokenType } from "./emailTokens.js";

type MailSettings = {
  isProduction: boolean;
  smtp: {
    host?: string;
    port: number;
    secure: boolean;
    user?: string;
    pass?: string;
    from?: string;
  };
};

type MailMessage = {
  from: string;
  to: string;
  subject: string;
  text: string;
};

type MailTransport = {
  sendMail(message: MailMessage): Promise<unknown>;
};

type TransportFactory = (options: {
  host: string;
  port: number;
  secure: boolean;
  auth: { user: string; pass: string };
}) => MailTransport;

export type AuthLinkMailer = (
  email: string,
  type: EmailTokenType,
  token: string,
) => Promise<void>;

export function createEmailSender(
  settings: MailSettings,
  logDevelopmentLink: (message: string) => void = (message) =>
    console.info(message),
  makeTransport: TransportFactory = (options) =>
    nodemailer.createTransport(options),
): AuthLinkMailer {
  const { host, port, secure, user, pass, from } = settings.smtp;
  const smtp =
    host && user && pass && from
      ? { host, port, secure, user, pass, from }
      : null;
  if (!smtp && settings.isProduction) {
    throw new Error("SMTP settings are required in production.");
  }

  const transport = smtp
    ? makeTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: { user: smtp.user, pass: smtp.pass },
      })
    : null;

  return async (email, type, token) => {
    const path = type === "verify" ? "/verify" : "/reset-password";
    const linkUrl = new URL(path, config.appBaseUrl);
    linkUrl.searchParams.set("token", token);
    const link = linkUrl.toString();

    if (!transport || !smtp) {
      if (settings.isProduction) {
        throw new Error("SMTP settings are required in production.");
      }
      logDevelopmentLink(`${type} link for ${email}: ${link}`);
      return;
    }

    await transport.sendMail({
      from: smtp.from,
      to: email,
      subject:
        type === "verify"
          ? "Verify your Tiny Habit Garden email"
          : "Reset your Tiny Habit Garden password",
      text: `Use this one-time link to continue: ${link}`,
    });
  };
}

export const sendAuthLink = createEmailSender(config);
