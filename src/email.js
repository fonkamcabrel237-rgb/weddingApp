// Service d'envoi d'emails transactionnels avec Resend (contact@ndolos.site)
const { Resend } = require('resend');

let resendClient = null;

function getClient() {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

const FROM_EMAIL = process.env.EMAIL_FROM || 'Ndolo Invitations <contact@ndolos.site>';
const ADMIN_NOTIFICATION_EMAIL = process.env.BUSINESS_EMAIL || 'contact@ndolos.site';

/**
 * Envoi générique d'un email via Resend
 */
async function sendEmail({ to, subject, html, text, replyTo }) {
  const client = getClient();
  if (!client) {
    console.log(`[resend:skip] Clé RESEND_API_KEY non configurée. Email à ${to} ignoré. Sujet : ${subject}`);
    return { ok: false, skipped: true };
  }

  try {
    const data = await client.emails.send({
      from: FROM_EMAIL,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      reply_to: replyTo || ADMIN_NOTIFICATION_EMAIL,
    });
    console.log(`[resend:sent] Email envoyé avec succès à ${to} (ID: ${data?.data?.id || 'ok'})`);
    return { ok: true, data };
  } catch (err) {
    console.error(`[resend:error] Échec d'envoi à ${to}:`, err.message);
    return { ok: false, error: err.message };
  }
}

/**
 * Notification reçue par l'administrateur lors d'une nouvelle commande sur le site
 */
async function notifyAdminNewOrder({ lead, wedding, plan, baseUrl }) {
  const brideGroom = `${lead.bride} & ${lead.groom}`;
  const planName = plan ? plan.name : 'Sur-mesure';
  const adminUrl = `${baseUrl}/admin/mariages/${wedding.id}`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #faf7f2; border-radius: 12px; color: #231d18;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #b8913f; margin: 0; font-size: 24px;">💍 Nouvelle Commande Reçue !</h1>
        <p style="margin: 4px 0 0; color: #7a6e60; font-size: 14px;">Sur ndolos.site</p>
      </div>

      <div style="background: #ffffff; padding: 20px; border-radius: 8px; border: 1px solid #ebdcc5; margin-bottom: 20px;">
        <h2 style="font-size: 18px; margin-top: 0; color: #1e1915; border-bottom: 1px solid #f0e6d6; padding-bottom: 8px;">
          ${brideGroom}
        </h2>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; line-height: 1.6;">
          <tr>
            <td style="padding: 6px 0; color: #7a6e60; width: 120px;"><strong>Formule :</strong></td>
            <td style="padding: 6px 0; color: #b8913f; font-weight: bold;">${planName} (${plan?.price ? plan.price.toLocaleString() + ' FCFA' : ''})</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #7a6e60;"><strong>WhatsApp :</strong></td>
            <td style="padding: 6px 0;"><a href="https://wa.me/${lead.phone}" style="color: #128c7e; text-decoration: none; font-weight: bold;">+${lead.phone}</a></td>
          </tr>
          ${lead.email ? `
          <tr>
            <td style="padding: 6px 0; color: #7a6e60;"><strong>Email :</strong></td>
            <td style="padding: 6px 0;"><a href="mailto:${lead.email}" style="color: #231d18;">${lead.email}</a></td>
          </tr>` : ''}
          <tr>
            <td style="padding: 6px 0; color: #7a6e60;"><strong>Date & Lieu :</strong></td>
            <td style="padding: 6px 0;">${lead.event_date || 'Date non précisée'} ${lead.city ? '· ' + lead.city : ''}</td>
          </tr>
          ${lead.partner ? `
          <tr>
            <td style="padding: 6px 0; color: #7a6e60;"><strong>Partenaire :</strong></td>
            <td style="padding: 6px 0;">${lead.partner}</td>
          </tr>` : ''}
          ${lead.notes ? `
          <tr>
            <td style="padding: 6px 0; color: #7a6e60;"><strong>Notes :</strong></td>
            <td style="padding: 6px 0; font-style: italic;">${lead.notes}</td>
          </tr>` : ''}
        </table>
      </div>

      <div style="text-align: center;">
        <a href="${adminUrl}" style="display: inline-block; background: #b8913f; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 6px; font-size: 15px;">
          Gérer la commande dans le Back-Office &rarr;
        </a>
      </div>

      <p style="text-align: center; margin-top: 24px; font-size: 12px; color: #a49788;">
        Ndolo Invitations · contact@ndolos.site
      </p>
    </div>
  `;

  return sendEmail({
    to: ADMIN_NOTIFICATION_EMAIL,
    subject: `💍 Nouvelle commande : ${brideGroom} (${planName})`,
    html,
  });
}

/**
 * Email de confirmation et d'accueil envoyé aux mariés s'ils ont renseigné leur adresse email
 */
async function sendCoupleOrderConfirmation({ lead, wedding, plan, baseUrl }) {
  if (!lead.email || !lead.email.includes('@')) return { ok: false, skipped: true };

  const coupleUrl = `${baseUrl}/espace/${wedding.slug}?k=${wedding.access_key}`;
  const planName = plan ? plan.name : 'Essentielle';

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #faf7f2; border-radius: 12px; color: #231d18;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #b8913f; margin: 0; font-size: 26px; font-family: Georgia, serif;">Ndolo Invitations</h1>
        <p style="margin: 6px 0 0; color: #7a6e60; font-size: 15px;">Félicitations pour votre futur mariage !</p>
      </div>

      <div style="background: #ffffff; padding: 24px; border-radius: 10px; border: 1px solid #ebdcc5; margin-bottom: 24px;">
        <p style="font-size: 16px; margin-top: 0;">Bonjour <strong>${lead.bride} &amp; ${lead.groom}</strong>,</p>
        <p style="font-size: 14px; line-height: 1.6; color: #4a4035;">
          Nous avons bien reçu votre demande pour la formule <strong>${planName}</strong>. Notre équipe prépare votre modèle de faire-part digital interactif sous 24 à 48h.
        </p>

        <div style="background: #fdfaf5; border: 1px dashed #d9b86c; border-radius: 8px; padding: 16px; margin: 20px 0; text-align: center;">
          <p style="margin: 0 0 10px; font-size: 13px; color: #7a6e60;">Accédez dès maintenant à votre espace privé :</p>
          <a href="${coupleUrl}" style="display: inline-block; background: #b8913f; color: #ffffff; text-decoration: none; font-weight: bold; padding: 10px 20px; border-radius: 6px; font-size: 14px;">
            Accéder à mon Espace Mariés &rarr;
          </a>
          <p style="margin: 8px 0 0; font-size: 12px; color: #9c8e7e;">Code d'accès sécurisé : <code>${wedding.access_key}</code></p>
        </div>

        <p style="font-size: 14px; line-height: 1.6; color: #4a4035; margin-bottom: 0;">
          Nous vous contacterons très rapidement sur WhatsApp (+${lead.phone}) dès que la première maquette sera prête à valider.
        </p>
      </div>

      <div style="text-align: center; font-size: 13px; color: #7a6e60;">
        <p style="margin: 4px 0;">Une question ? Répondez directement à cet email ou écrivez-nous sur WhatsApp.</p>
        <p style="margin: 12px 0 0; font-size: 12px; color: #a49788;">
          © ${new Date().getFullYear()} Ndolo Invitations · Douala / Yaoundé · <a href="https://www.ndolos.site" style="color: #b8913f;">www.ndolos.site</a>
        </p>
      </div>
    </div>
  `;

  return sendEmail({
    to: lead.email,
    subject: `💍 Félicitations ! Votre commande de faire-part digital est bien enregistrée`,
    html,
  });
}

module.exports = {
  sendEmail,
  notifyAdminNewOrder,
  sendCoupleOrderConfirmation,
};
