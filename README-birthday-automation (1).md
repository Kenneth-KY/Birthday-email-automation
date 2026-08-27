# 🎂 Birthday Email Automation

Projet de démonstration illustrant un **workflow d'automatisation** complet : une interface déclenche un **webhook**, un **worker** traite le payload et appelle une **API tierce (Brevo)** pour envoyer un email transactionnel.

Objectif : démontrer la maîtrise de la communication inter-systèmes (API REST), des triggers/webhooks, et d'une architecture worker découplée du frontend.

---

## Sommaire

- [1. Stack technique](#1-stack-technique)
- [2. Architecture du workflow](#2-architecture-du-workflow)
- [3. Diagramme de séquence](#3-diagramme-de-séquence)
- [4. Prérequis](#4-prérequis)
- [5. Installation et lancement](#5-installation-et-lancement)
- [6. Structure du projet](#6-structure-du-projet)
- [7. Détails de l'API du worker](#7-détails-de-lapi-du-worker)

---

## 1. Stack technique

| Composant | Choix | Justification |
|---|---|---|
| Frontend | HTML / CSS / JavaScript natif | Aucune dépendance, déployable en un clic (ou même en local), suffisant pour un formulaire simple |
| Worker / Backend | Node.js + Express | Léger, rapide à mettre en place, écosystème mature pour appeler une API REST externe |
| Automatisation | Webhook natif (Express route) | Alternative directe à un outil low-code (n8n/Make) : plus simple à démontrer en code, mais le même payload JSON pourrait être envoyé à un workflow n8n/Make à la place de ce worker |
| Fournisseur d'email | API Brevo (ex-Sendinblue) — endpoint transactionnel `smtp/email` | API REST simple, clé API unique, pas de configuration SMTP à gérer |

> **Note d'architecture** : le worker Express ici joue exactement le rôle qu'un scénario n8n/Make jouerait (recevoir un webhook, transformer les données, appeler une API externe). Il peut être remplacé par un workflow n8n sans changer le frontend : il suffit de pointer `WEBHOOK_URL` vers l'URL du webhook n8n.

---

## 2. Architecture du workflow

```
[ Formulaire HTML/JS ]  --POST payload JSON-->  [ Worker Express /webhook/birthday-email ]  --POST-->  [ API Brevo ]  --SMTP-->  [ Boîte mail du destinataire ]
```

1. L'utilisateur remplit le formulaire (nom, email, message).
2. Le frontend construit un **payload JSON** et l'envoie au **webhook** du worker.
3. Le worker **valide** le payload, puis appelle l'**API Brevo** (`POST /v3/smtp/email`) avec la clé API.
4. Brevo envoie l'email et retourne un `messageId` ; le worker relaie le succès (ou l'échec) au frontend.

---

## 3. Diagramme de séquence

Le diagramme complet (format Mermaid) est disponible dans [`diagrams/sequence-diagram.mmd`](./diagrams/sequence-diagram.mmd) et se rend automatiquement sur GitHub :

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur
    participant F as Interface (Frontend)
    participant W as Worker (Node.js/Express)
    participant B as API Brevo

    U->>F: Remplit le formulaire (nom, email, message)
    U->>F: Clique sur "Envoyer"
    F->>F: Valide le formulaire (champs requis, format email)
    F->>F: Construit le payload JSON
    F->>W: POST /webhook/birthday-email (payload JSON)
    activate W

    W->>W: Valide le payload reçu
    alt Payload invalide
        W-->>F: 400 Bad Request (erreur de validation)
        F-->>U: Affiche un message d'erreur
    else Payload valide
        W->>W: Construit la requête d'envoi (template email)
        W->>B: POST /v3/smtp/email (clé API + destinataire + contenu)
        activate B
        alt Envoi réussi
            B-->>W: 201 Created (messageId)
            deactivate B
            W-->>F: 200 OK (confirmation)
            deactivate W
            F-->>U: Affiche "Email envoyé avec succès"
            B->>U: Livraison de l'email "Joyeux anniversaire"
        else Échec Brevo (clé invalide, quota, etc.)
            B-->>W: 4xx/5xx (erreur)
            deactivate B
            W-->>F: 502 Bad Gateway (erreur transmise, sans détails sensibles)
            deactivate W
            F-->>U: Affiche un message d'erreur
        end
    end
```

---

## 4. Prérequis

- Node.js ≥ 18
- Un compte [Brevo](https://www.brevo.com) (gratuit) avec :
  - Une **clé API** (menu *Transactionnel > SMTP & API > Clés API*)
  - Une **adresse expéditeur validée** (domaine ou email vérifié dans Brevo)

---

## 5. Installation et lancement

### 5.1 Worker (backend)

```bash
cd server
npm install
cp .env.example .env
# Éditez .env : BREVO_API_KEY, SENDER_EMAIL, SENDER_NAME, ALLOWED_ORIGIN
npm run start
```

Le worker démarre sur `http://localhost:3000`. Vérification rapide :
```bash
curl http://localhost:3000/health
# { "status": "ok" }
```

### 5.2 Frontend

Aucune compilation nécessaire. Ouvrez `frontend/index.html` directement dans un navigateur, ou servez-le avec une petite extension type *Live Server* (VS Code) sur `http://localhost:5500` (valeur par défaut de `ALLOWED_ORIGIN`).

Si l'URL ou le port du worker diffèrent, ajustez `WEBHOOK_URL` en haut de `frontend/script.js`.

### 5.3 Test de bout en bout

1. Ouvrez le formulaire dans le navigateur.
2. Renseignez un nom, un **email que vous possédez réellement** (pour vérifier la réception), et un message.
3. Cliquez sur "Envoyer l'email 🎉".
4. Vérifiez la boîte de réception du destinataire (et les logs du worker dans le terminal).

---

## 6. Structure du projet

```
birthday-email-automation/
├── frontend/
│   ├── index.html      # Formulaire utilisateur
│   ├── style.css        # Mise en forme
│   └── script.js        # Construction du payload + appel du webhook
├── server/
│   ├── server.js         # Route webhook /webhook/birthday-email + validation
│   ├── brevoClient.js     # Client isolé pour l'API Brevo
│   ├── package.json
│   └── .env.example
├── diagrams/
│   └── sequence-diagram.mmd   # Diagramme de séquence Mermaid
├── .gitignore
└── README.md
```

---

## 7. Détails de l'API du worker

### `POST /webhook/birthday-email`

**Payload attendu :**
```json
{
  "recipientName": "Awa Ouédraogo",
  "recipientEmail": "awa@example.com",
  "message": "Passe une excellente journée entourée de tes proches !",
  "triggeredAt": "2026-08-27T10:00:00.000Z"
}
```

**Réponse en cas de succès (200) :**
```json
{ "success": true, "data": { "messageId": "<xxxx@smtp-relay.brevo.com>" } }
```

**Réponse en cas d'erreur de validation (400) :**
```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "recipientEmail invalide" } }
```

**Réponse en cas d'échec du fournisseur d'email (502) :**
```json
{ "success": false, "error": { "code": "EMAIL_PROVIDER_ERROR", "message": "Échec de l'envoi de l'email via le fournisseur" } }
```

> Le détail technique de l'erreur Brevo (clé invalide, quota dépassé, etc.) est loggé côté serveur mais jamais exposé au client, pour éviter toute fuite d'information sur la configuration interne.

### `GET /health`
Vérification simple de disponibilité du worker.

---

## Aller plus loin

- Remplacer le worker Express par un **scénario n8n ou Make** recevant le même payload JSON, pour illustrer une automatisation low-code équivalente.
- Ajouter une **file d'attente** (BullMQ/Redis) entre le webhook et l'appel Brevo pour gérer les pics de charge et les retries automatiques.
- Ajouter un **webhook entrant depuis Brevo** (événements `delivered`, `opened`, `bounced`) pour fermer la boucle et suivre le statut réel de l'email.

---

## Licence

MIT — libre d'utilisation, de modification et de redistribution.
