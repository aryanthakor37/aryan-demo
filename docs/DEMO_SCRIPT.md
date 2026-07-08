# 🎥 Product Demo Script & Walkthrough

This document outlines a professional demo script to guide you when presenting **AI Cyber Vault** to recruiters, interviewers, or in a screen recording.

---

## ⏱️ Demo Overview
* **Target Duration**: 3 - 5 Minutes
* **Goal**: Showcase cryptographic security, real-time feedback loops, and clean dashboard moderation panels.

---

## 🎤 Step-by-Step Script

### **1. Introduction (30 seconds)**
* **Visual**: Show the Login screen.
* **Talk Track**:
  > *"Hi everyone, today I'm demonstrating **AI Cyber Vault**, a MERN-stack secure document manager. My main focus when building this platform was file confidentiality and threat protection. Let's start by authenticating an operator node."*

### **2. Account Decryption & HUD Dashboard (1 minute)**
* **Visual**: Log in using credentials. Show the main User Dashboard.
* **Talk Track**:
  > *"Upon logging in, our access token is stored and rate limits are verified. The main HUD console shows our active files, secure shares, and quarantine alarms. On the right, the activity history chart maps real-time storage trends."*

### **3. Cryptographic Upload & Sandbox Scanning (1 minute)**
* **Visual**: Click "Upload", type a normal file name (e.g. `financial_report.pdf`), and upload. Show the toast notification. Then try to upload a mock file containing `virus` or `.exe` extension (e.g., `trojan_injector.exe`). Show the quarantine toast alert.
* **Talk Track**:
  > *"Let's upload a standard document. When we upload a file, the backend splits it into raw stream buffers, generates a unique 256-bit symmetric key, encrypts the file using AES-256-CBC, and stores the wrapped key. Now, let's simulate uploading a threat. The heuristic scanning engine analyzes the name, file type, and hash signatures. As you can see, the platform flags the threat, triggers a Socket.IO alarm, and quarantines it instantly."*

### **4. Secure Sharing Mappings (30 seconds)**
* **Visual**: Click the dropdown menu next to a file, select "Share", enter an optional password, and generate the token link.
* **Talk Track**:
  > *"Sharing documents is secure. We can generate shareable URLs bound to custom expiry timeframes and encrypted passwords. If someone tries to access the link, the system checks password hashes via bcrypt before decrypting the stream."*

### **5. Global Audits & Admin Control overrides (1 minute)**
* **Visual**: Navigate to the Admin Dashboard. Show the operator list. Demote/promote a user, block a user, and check the global activity audit log.
* **Talk Track**:
  > *"Finally, let's look at the Admin Panel. Administrators have access to complete database telemetry. Here we can promote users, block malicious accounts, audit global activities, and export compliance CSV reports for system audits."*
