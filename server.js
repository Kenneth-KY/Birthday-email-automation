require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { BrevoClient } = require('./brevoClient');

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));

const brevoClient = new BrevoClient({
  apiKey: process.env.BREVO_API_KEY,
  senderEmail: process.env.SENDER_EMAIL,
  senderName: process.env.SENDER_NAME,
});

/**
 * Valide le payload reçu du frontend.
 * Retourne un message d'erreur (string) si invalide, ou null si valide.
 */
function validatePayload(body) {
  if (!body || typeof body !== 'object') return 'Payload manquant';
  const { recipientName, recipientEmail, message } = body;

  if (!recipientName || typeof recipientName !== 'string' || recipientName.trim().length < 2) {
    return 'recipientName invalide';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!recipientEmail || !emailRegex.test(recipientEmail)) {
    return 'recipientEmail invalide';
  }
  if (!message || typeof message !== 'string' || message.trim().length < 5) {
    return 'message invalide';
  }
  return null;
}

/**
 * Point d'entrée du webhook : reçoit le trigger déclenché par le formulaire,
 * valide la charge utile, puis délègue l'envoi au client Brevo.
 */
app.post('/webhook/birthday-email', async (req, res) => {
  const validationError = validatePayload(req.body);
  if (validationError) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: validationError } });
  }

  const { recipientName, recipientEmail, message } = req.body;

  try {
    const result = await brevoClient.sendBirthdayEmail({ recipientName, recipientEmail, message });
    console.log(`[webhook] Email envoyé à ${recipientEmail} (messageId: ${result.messageId})`);
    return res.status(200).json({ success: true, data: { messageId: result.messageId } });
  } catch (err) {
    // On journalise le détail côté serveur, mais on ne l'expose jamais au client.
    console.error('[webhook] Échec envoi Brevo:', err.response?.data || err.message);
    return res.status(502).json({
      success: false,
      error: { code: 'EMAIL_PROVIDER_ERROR', message: "Échec de l'envoi de l'email via le fournisseur" },
    });
  }
});

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Worker en écoute sur http://localhost:${port}`));
