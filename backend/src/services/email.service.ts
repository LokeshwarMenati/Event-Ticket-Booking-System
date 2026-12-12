import nodemailer, { TestAccount, Transporter } from 'nodemailer';

export interface TicketEmailPayload {
  recipient: string;
  bookingReference: string;
  eventName: string;
  venue: string;
  dateTime: Date;
  tickets: number;
  seatNumbers: string[];
  totalPrice: string;
  attendeeName: string | null;
  status: string;
}

export interface EmailSendResult {
  sent: boolean;
  configured: boolean;
  recipient: string;
  previewUrl?: string;
  message: string;
}

let cachedEtherealAccount: TestAccount | null = null;

export const emailService = {
  isConfigured(): boolean {
    return Boolean(
      process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    );
  },

  async sendTicketConfirmation(
    payload: TicketEmailPayload
  ): Promise<EmailSendResult> {
    const hasCustomSmtp = this.isConfigured();

    // Keep automated tests fast & deterministic when custom SMTP is not provided.
    if (!hasCustomSmtp && process.env.NODE_ENV === 'test') {
      return {
        sent: false,
        configured: false,
        recipient: payload.recipient,
        message:
          'SMTP email server is not configured in backend/.env. Use Download QR or Print / PDF.',
      };
    }

    let transporter: Transporter;
    let fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER || 'Eventora <noreply@eventora.dev>';

    if (hasCustomSmtp) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else {
      try {
        if (!cachedEtherealAccount) {
          cachedEtherealAccount = await nodemailer.createTestAccount();
        }
        transporter = nodemailer.createTransport({
          host: cachedEtherealAccount.smtp.host,
          port: cachedEtherealAccount.smtp.port,
          secure: cachedEtherealAccount.smtp.secure,
          auth: {
            user: cachedEtherealAccount.user,
            pass: cachedEtherealAccount.pass,
          },
        });
        fromAddress = `Eventora <${cachedEtherealAccount.user}>`;
      } catch {
        return {
          sent: false,
          configured: false,
          recipient: payload.recipient,
          message:
            'SMTP email server is not configured in backend/.env and test mail sandbox is unreachable.',
        };
      }
    }

    const seatText =
      payload.seatNumbers.length > 0
        ? payload.seatNumbers.join(', ')
        : 'General Admission';

    const formattedDate = payload.dateTime.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const info = await transporter.sendMail({
      from: fromAddress,
      to: payload.recipient,
      subject: `Eventora Ticket Confirmed — ${payload.eventName} (${payload.bookingReference})`,
      text: [
        `Congratulations${payload.attendeeName ? `, ${payload.attendeeName}` : ''}! Your booking is confirmed.`,
        `Reference: ${payload.bookingReference}`,
        `Event: ${payload.eventName}`,
        `Date & Time: ${formattedDate}`,
        `Venue: ${payload.venue}`,
        `Tickets: ${payload.tickets} (${seatText})`,
        `Total Paid: INR ${payload.totalPrice}`,
        `Status: ${payload.status}`,
      ].join('\n'),
      html: `
        <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #4f46e5; margin-top: 0;">Eventora Digital Ticket Pass</h2>
          <p>Congratulations${payload.attendeeName ? `, <strong>${payload.attendeeName}</strong>` : ''}! Your booking is confirmed.</p>
          <p><strong>Booking Reference:</strong> <code>${payload.bookingReference}</code></p>
          <p><strong>Event:</strong> ${payload.eventName}</p>
          <p><strong>Date &amp; Time:</strong> ${formattedDate}</p>
          <p><strong>Venue:</strong> ${payload.venue}</p>
          <p><strong>Tickets:</strong> ${payload.tickets} (${seatText})</p>
          <p><strong>Total Paid:</strong> ₹${payload.totalPrice}</p>
          <p><strong>Status:</strong> ${payload.status}</p>
        </div>
      `,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;

    return {
      sent: true,
      configured: hasCustomSmtp,
      recipient: payload.recipient,
      previewUrl,
      message: hasCustomSmtp
        ? `Ticket pass emailed to ${payload.recipient}.`
        : `Sent to Ethereal test inbox for ${payload.recipient} (add Gmail SMTP in backend/.env for real inbox delivery).`,
    };
  },
};
