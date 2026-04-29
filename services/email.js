// Email transport. Two public APIs:
//
//   sendEmail(params)  — synchronous: awaits SMTP completion, rejects on
//     failure. Use for flows where the caller needs to know whether the
//     mail went out (e.g. /forgot_password, member invite).
//
//   queueEmail(params) — fire-and-forget: enqueues onto the BullMQ
//     `email.send` queue. With Redis available the worker delivers
//     async with retries; without Redis the inline fallback runs
//     sendEmail in-process. Use for welcome / notification mails.
//
// Templates live in templates/email/*.handlebars. Dev fallback uses
// nodemailer's jsonTransport when EMAIL/PASSWORD env vars are missing,
// so local dev never silently swallows mail bugs.

const nodemailer = require("nodemailer");
const hbs = require("nodemailer-express-handlebars");
const Handlebars = require("handlebars");
const moment = require("moment");
require("dotenv").config();

const { EMAIL_TEMPLATES } = require("../utils/paths");

// Handlebars helpers used by templates. Registered once at module load.
Handlebars.registerHelper("dateFormat", function (date, format) {
  return moment(date).format(format);
});
Handlebars.registerHelper("jsonStringify", function (context) {
  return JSON.stringify(context);
});

function sendEmail(params) {
  return new Promise((resolve, reject) => {
    const { email, name, emailSubject, template, data, attachments } = params;

    const hasSmtpCreds = !!(process.env.EMAIL && process.env.PASSWORD);
    const transporter = hasSmtpCreds
      ? nodemailer.createTransport({
          host: "smtp.gmail.com",
          port: 465,
          secure: true,
          auth: {
            user: process.env.EMAIL,
            pass: process.env.PASSWORD,
          },
        })
      : nodemailer.createTransport({ jsonTransport: true });

    transporter.use(
      "compile",
      hbs({
        viewEngine: {
          partialsDir: EMAIL_TEMPLATES,
          layoutsDir: EMAIL_TEMPLATES,
          defaultLayout: false,
        },
        viewPath: EMAIL_TEMPLATES,
      })
    );

    const mailOptions = {
      from: { name: "Locaitra", address: process.env.EMAIL },
      to: email,
      subject: `${emailSubject}`,
      replyTo: process.env.EMAIL,
      template,
      context: { firstName: name?.first, data },
      attachments,
    };

    transporter.sendMail(mailOptions, function (err, info) {
      if (err) {
        console.log("error:", err);
        return reject(err);
      }
      if (!hasSmtpCreds) {
        console.log(
          `[dev mailer] would-send to ${email}, subject="${emailSubject}", template=${template}`
        );
        if (info?.message) {
          try {
            const parsed = JSON.parse(info.message);
            if (parsed.html) {
              const m = parsed.html.match(
                /https?:\/\/[^"'\s<>]+(?:verify|reset_password|join)[^"'\s<>]*/g
              );
              if (m) console.log("[dev mailer] link(s):", m.join(" | "));
            }
          } catch (_) {
            /* ignore parse errors */
          }
        }
      } else {
        console.log(`email sent successfully to ${email}`);
      }
      resolve({ status: 200, message: "Email sent successfully" });
    });
  });
}

// Enqueue an email for background delivery.
//   - With BullMQ + Redis: real async, retries on SMTP failure.
//   - Without: runs sendEmail in-process (fire-and-forget) — the queue
//     captures errors instead of leaving them as unhandled rejections.
function queueEmail(params) {
  const { enqueue } = require("../utils/queue");
  return enqueue("email.send", params);
}

module.exports = { sendEmail, queueEmail };
