import nodemailer from "nodemailer";

const config = useRuntimeConfig();

export const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: Number(config.smtp.port),
  secure: config.smtp.secure,
  requireTLS: config.smtp.requireTls,
  auth: config.smtp.user
    ? {
        user: config.smtp.user,
        pass: config.smtp.password,
      }
    : undefined,
});

type SendEmailOptions = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export const sendEmail = async (options: SendEmailOptions) => {
  return await transporter.sendMail({
    from: config.smtp.from,
    ...options,
  });
};
