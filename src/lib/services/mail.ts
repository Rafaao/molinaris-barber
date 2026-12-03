// E-mail transacional (opcional): usado só na recuperação de senha da equipe. API do Resend via fetch.
export const mailReady = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!mailReady()) return false;
  try {
    const r = await fetch(process.env.MAIL_API_URL || 'https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text }),
    });
    if (!r.ok) console.error('E-mail não enviado: HTTP', r.status);
    return r.ok;
  } catch (e) {
    console.error('E-mail não enviado:', (e as Error).message);
    return false;
  }
}
