# 📝 Complete Feature List & Tech Stack

This document details the phase-by-phase implementation list and the architectural modules of the AI Cyber Vault.

---

## 🛠️ Phase-by-Phase Implementation Matrix

### Phase 1-3: Identity Boundaries & Database Foundations
* **Secure Auth Systems**: Custom authorization barriers utilizing signed HTTP-only cookies, JSON Web Token access/refresh tokens, and rate-limiting blocks.
* **Mongoose Architecture**: Relationships mapping between users, folders, and files.

### Phase 4: Cryptographic Pipelines
* **Envelope Encryption**: Files are encrypted locally during stream upload using a file-specific 256-bit symmetric key. This file-specific key is then wrapped using PBKDF2/AES-256-CBC and stored in the database.
* **Integrity Hashing**: Multi-pass SHA-256 checks to confirm files have not been modified.

### Phase 5: Threat Sandbox & Malware Quarantine
* **Heuristic Threat Analyzer**: Scans files for common attack payloads.
* **Duplicate Detection**: Auto-detects cryptographic index duplicates to preserve disk allocation.

### Phase 6: Storage Router Abstraction
* **Cloud Storage Router**: Dynamically bridges local directories and remote Cloudinary cloud buckets.

### Phase 7: Secure Link Sharing
* **Protected Links**: Generates 16-byte hex tokens supporting password hashes (bcrypt) and custom expiry dates (TTL).
* **QR Codes**: Encodes links into QR formats directly inside the client dashboard.

### Phase 8: Compliance Audits
* **User Trails**: Logs logins, uploads, shares, and settings changes.
* **Client Identifiers**: Captures client browser agents, operating systems, and IP addresses.

### Phase 9: Web Socket Alerts
* **Socket.IO Event Server**: Signals instant alerts (threat isolations, downloads, uploads).

### Phase 10: Dashboard Analytics APIs
* **MongoDB Aggregations**: Generates stats (total storage used, user growth, monthly threat categories) directly from database collections.

### Phase 11: Administration Overrides
* **RBAC Enforcement**: Blocks unauthorized roles. Admins can moderate user access, demote/promote users, and hard-delete files.

---

## 💻 Tech Stack & Dependencies

### Frontend App
* **React 19 & Redux Toolkit**: Predictable global client state.
* **TailwindCSS v4**: Next-gen utility-first styling with modern dark mode theme.
* **Recharts**: Telemetry charts and active upload trends.
* **Framer Motion**: Page transitions and micro-animations.

### Backend Server
* **Node.js, Express, Socket.IO**: Highly scalable REST and WebSocket endpoints.
* **Bcrypt & JWT**: Secure credential hashing and signed authorization headers.
* **Multer**: Dynamic multipart/form-data streaming file ingestion.
* **Compression**: Gzip/Deflate payload optimization.
* **Docker & Compose**: Portable containerization for multi-container deployments.
