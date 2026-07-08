# 💬 Technical Interview Q&A

This document provides answers to common architectural and security questions you might be asked about **AI Cyber Vault** during technical interviews.

---

## 🔒 Cryptography & Security

### **Q1: Why did you implement Envelope Encryption instead of simply encrypting files with the master key?**
* **Answer**: *"Using a single master key to encrypt every file introduces severe key rotation risks and limits scale. If the master key is compromised, all historical files are exposed. With **Envelope Encryption**, every single file is encrypted with a unique, randomly generated Data Encryption Key (DEK). We then wrap/encrypt that DEK using the Key Encryption Key (KEK) derived from the master system environment credentials. This allows us to rotate the system-wide master key easily by only re-encrypting the wrapped file keys, without touching the actual heavy encrypted files on disk."*

### **Q2: How did you ensure memory safety during the encryption and decryption of large file uploads?**
* **Answer**: *"We avoided loading entire files into Node.js heap memory, which would lead to heap exhaustion on large uploads. Instead, we implemented **Node.js Stream Pipelines** using `stream.promises.pipeline`. We pipe the incoming file stream directly from Multer through the `crypto.createCipheriv` transform stream and directly into the destination file write stream. This preserves memory consumption, keeping it limited to small, predictable buffer chunks throughout the upload."*

---

## ⚡ Real-Time & Event Architecture

### **Q3: How do you handle authentication securely inside your Socket.IO WebSocket handshake?**
* **Answer**: *"We secure WebSocket handshakes by verifying JWT tokens on the initial connection. In `socketManager.js`, we hook a middleware check inside `io.use()`. The client passes their JWT token inside `socket.handshake.auth.token`. We decrypt and verify the token signature using the secret key. If valid, we map the user ID to the socket session and allow the connection; otherwise, we reject the socket handshake immediately with an authentication error."*

### **Q4: How does the system handle notifications when a user has multiple active tabs or devices open?**
* **Answer**: *"To support multi-device real-time sync, our socket manager maintains a Map structure: `userId` mapped to a Set of active `socket.id` strings. When emitting a notification, we loop over the set of socket IDs associated with that specific user ID and broadcast the event to all of them. This ensures that the user receives real-time badge updates and notifications instantly across all open tabs."*

---

## 📈 Database & Optimization

### **Q5: What indexes did you apply to MongoDB to speed up user dashboard operations?**
* **Answer**: *"We analyzed directory listing queries which consistently filter files by three fields: `owner`, `isTrashed`, and `folderId`. To prevent MongoDB from executing costly collection scans, we built a compound index: `{ owner: 1, isTrashed: 1, folderId: 1 }`. This allows directory fetches to run in O(log N) time, drastically reducing search latencies for active dashboards."*
