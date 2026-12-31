import { composeInquiryEmail, parseInquiry, type InquiryEmail } from '../../src/lib/inquiry.ts';

interface Env {
  CLOUDFLARE_ACCOUNT_ID: string;
  EMAIL_SENDING_TOKEN: string;
  INQUIRY_SENDER: string;
  INQUIRY_RECIPIENT: string;
}

interface SendResponse {
  success: boolean;
  errors: { code: number; message: string }[];
  result: { delivered: string[]; queued: string[] } | null;
}

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return reply(403, 'Nie udało się wysłać wiadomości.');
  }

  const form = await request.formData().catch(() => undefined);
  const inquiry = form && parseInquiry(form);
  if (!inquiry) return reply(400, 'Sprawdź wypełnione pola i spróbuj ponownie.');

  try {
    await send(composeInquiryEmail(inquiry), env);
  } catch (error) {
    console.error('Inquiry email failed', error);
    return reply(502, 'Nie udało się wysłać wiadomości.');
  }

  return reply(200, 'Dziękujemy za wiadomość. Odezwiemy się wkrótce.');
}

async function send({ subject, text, replyTo }: InquiryEmail, env: Env): Promise<void> {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/email/sending/send`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.EMAIL_SENDING_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: { address: env.INQUIRY_SENDER, name: 'Formularz na stronie' },
        to: env.INQUIRY_RECIPIENT,
        reply_to: replyTo,
        subject,
        text,
      }),
    },
  );

  const { success, errors, result } = (await response.json()) as SendResponse;
  const accepted = [...(result?.delivered ?? []), ...(result?.queued ?? [])];
  if (!success || accepted.length === 0) {
    throw new Error(`HTTP ${response.status}: ${JSON.stringify(errors)}`);
  }
}

function reply(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
