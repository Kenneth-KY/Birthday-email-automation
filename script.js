// URL du worker qui reçoit le webhook. À adapter selon l'environnement de déploiement.
const WEBHOOK_URL = 'http://localhost:3000/webhook/birthday-email';

const form = document.getElementById('birthday-form');
const statusEl = document.getElementById('status');
const submitBtn = document.getElementById('submit-btn');

function setStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
}

function isValidEmail(email) {
  // Validation simple côté client (la validation stricte a lieu côté serveur).
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  setStatus('', '');

  const recipientName = document.getElementById('recipientName').value.trim();
  const recipientEmail = document.getElementById('recipientEmail').value.trim();
  const message = document.getElementById('message').value.trim();

  if (!recipientName || !recipientEmail || !message) {
    setStatus('Merci de remplir tous les champs.', 'error');
    return;
  }
  if (!isValidEmail(recipientEmail)) {
    setStatus("L'adresse email saisie n'est pas valide.", 'error');
    return;
  }

  // Payload JSON envoyé au worker : c'est le "trigger" de l'automatisation.
  const payload = {
    recipientName,
    recipientEmail,
    message,
    triggeredAt: new Date().toISOString(),
  };

  submitBtn.disabled = true;
  submitBtn.textContent = 'Envoi en cours...';

  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data?.error?.message || "Échec de l'envoi de l'email");
    }

    setStatus(`✅ Email envoyé à ${recipientEmail} !`, 'success');
    form.reset();
  } catch (err) {
    setStatus(`❌ ${err.message}`, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Envoyer l'email 🎉";
  }
});
