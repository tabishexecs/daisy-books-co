// POST /api/subscribe {"email": "..."}: saves a newsletter sign-up as a contact in Resend.
// Needs RESEND_API_KEY (full access). With RESEND_SEGMENT_ID set, new contacts also join that segment,
// which Resend needs before it can send them a newsletter. See README.md.
const FAILED = "Something went wrong, so your email wasn't saved. Please try again later.";
const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const resend = (path, init = {}) =>
  fetch('https://api.resend.com' + path, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'User-Agent': 'website-signup' },
    signal: AbortSignal.timeout(8000),
  });

// Only the site's own pages may use the form. Browsers always send Origin with a POST.
function fromThisSite(request) {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  try {
    return new URL(request.headers.get('origin')).host === host;
  } catch {
    return false;
  }
}

export async function POST(request) {
  if (!fromThisSite(request)) return reply(403, { error: FAILED });
  let body;
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: FAILED });
  }
  // A field people can't see. Only bots fill it in, and they are told it worked.
  if (body?.website) return reply(200, { status: 'subscribed' });

  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@/?#]+@[^\s@/?#]+\.[^\s@/?#.]{2,}$/.test(email)) {
    return reply(400, { error: 'Please check your email address.' });
  }

  try {
    if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not set');
    // Look first, so someone who unsubscribed is never signed up again by a repeat (or by someone else).
    const found = await resend('/contacts/' + encodeURIComponent(email));
    if (found.ok) {
      const contact = await found.json();
      return reply(200, { status: contact.unsubscribed ? 'unsubscribed' : 'subscribed' });
    }
    if (found.status !== 404) throw new Error(`contact lookup returned ${found.status}`);

    const segment = process.env.RESEND_SEGMENT_ID;
    const created = await resend('/contacts', {
      method: 'POST',
      body: JSON.stringify({ email, ...(segment && { segments: [{ id: segment }] }) }),
    });
    if (!created.ok) throw new Error(`contact creation returned ${created.status}`);
    return reply(200, { status: 'subscribed' });
  } catch (err) {
    // The address itself is never logged.
    console.error('newsletter sign-up failed:', err.message);
    return reply(502, { error: FAILED });
  }
}
