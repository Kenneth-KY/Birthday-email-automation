const axios = require('axios');

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

/**
 * Encapsule la communication avec l'API transactionnelle Brevo.
 * Isoler ce client permet de changer de fournisseur d'email (SendGrid, Mailgun...)
 * sans toucher au reste du worker.
 */
class BrevoClient {
  constructor({ apiKey, senderEmail, senderName }) {
    if (!apiKey) throw new Error('BREVO_API_KEY manquant');
    if (!senderEmail) throw new Error('SENDER_EMAIL manquant');

    this.apiKey = apiKey;
    this.senderEmail = senderEmail;
    this.senderName = senderName || 'Automatisation';
  }

  /**
   * Envoie un email transactionnel "Joyeux anniversaire".
   * @param {{ recipientName: string, recipientEmail: string, message: string }} params
   */
  async sendBirthdayEmail({ recipientName, recipientEmail, message }) {
    const htmlContent = `
      <div style="font-family: sans-serif; max-width: 480px; margin: auto;">
        <h1 style="color:#6d28d9;">🎂 Joyeux anniversaire, ${escapeHtml(recipientName)} !</h1>
        <p style="font-size: 1rem; line-height: 1.5; color:#1f2937;">${escapeHtml(message)}</p>
        <p style="color:#9ca3af; font-size: 0.8rem; margin-top: 24px;">Envoyé automatiquement via un workflow de démonstration.</p>
      </div>
    `;

    const response = await axios.post(
      BREVO_ENDPOINT,
      {
        sender: { email: this.senderEmail, name: this.senderName },
        to: [{ email: recipientEmail, name: recipientName }],
        subject: `🎉 Joyeux anniversaire ${recipientName} !`,
        htmlContent,
      },
      {
        headers: {
          'api-key': this.apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        timeout: 10_000,
      }
    );

    return response.data; // contient notamment { messageId }
  }
}

/** Échappe le HTML pour éviter toute injection dans le contenu de l'email. */
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = { BrevoClient };
