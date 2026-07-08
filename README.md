# 🛡️ AI Cyber Vault

### *Secure Cryptographic Document Management System*

AI Cyber Vault is a premium, enterprise-grade document management system built using the MERN stack. Engineered with military-grade **AES-256-CBC envelope encryption**, the platform isolates, secures, scans, and shares documents. It features automatic malware threat scans, real-time Socket.IO alerts, advanced Role-Based Access Controls (RBAC), and containerized Docker deployments.

---

## 🚀 Key Features

* **Envelope Encryption**: Protects user files using per-file encryption keys wrapped with a master system key.
* **Malware Threat Scan**: Utilizes heuristic parsing and checksum comparisons to isolate malware/trojans.
* **Dynamic Storage Router**: Routes files dynamically between the local disk and Cloudinary (or S3-ready adapters).
* **Real-time Notifications**: Direct client-server communication using Socket.IO (upload logs, quarantine alerts, etc.).
* **Audit Trails**: Extensive activity logging tracking IPs, device headers, and actions.
* **Granular RBAC**: Admin management panels to manage users, moderate files, and download CSV reports.

---

## 🌐 Technology Stack

* **Frontend**: React 19, Redux Toolkit, TailwindCSS v4, Recharts, Framer Motion
* **Backend**: Node.js, Express, Socket.IO, Multer, Bcrypt, JWT
* **Security & Cryptography**: crypto (AES-256-CBC, PBKDF2), helmet, express-rate-limit
* **Database**: MongoDB & Mongoose
* **Deployment**: Docker, Docker Compose, Cloudinary

---

## 📊 Architecture Diagram

```mermaid
graph TD
    Client[React Client SPA] -->|Socket.IO| Socket[Socket.IO Server]
    Client -->|HTTPS Requests| Express[Express App]
    Express -->|Verify JWT / RBAC| Auth[Auth Middleware]
    Express -->|Heuristic Scan| Scan[Scanner Service]
    Express -->|AES-256-CBC Stream| Crypto[Crypto Helper]
    Express -->|Storage Router| Storage[Storage Service]
    Storage -->|Local disk / uploads/| LocalStorage[Local uploads Sandbox]
    Storage -->|Remote Storage| Cloudinary[Cloudinary SDK]
    Express -->|Queries / Indexes| MongoDB[(MongoDB Atlas)]
```

---

## 🛠️ Verification & Startup

### Prerequisites
* Node.js v18+
* MongoDB local or MongoDB Atlas Uri

### Installation
1. Clone the repository.
2. Initialize backend variables by copying the template:
   ```bash
   cp server/.env.example server/.env
   ```
3. Install dependencies and start servers:
   ```bash
   # Start Server
   cd server && npm install && npm run dev

   # Start Client
   cd ../client && npm install && npm run dev
   ```

### Docker Compose Build
To run the full stack containerized:
```bash
docker-compose up --build
```
