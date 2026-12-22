# ⚙️ HomeLab, System Administration & Infrastructure Portfolio

**Contact:** | ✉️ rewol@post.cz | 🔗 [GitHub Profile](https://github.com/markdagles-wq)

> **Note on Development & AI:** Code, configurations, UI drafts, and debugging in this repository are created in collaboration with an AI assistant.

                               Sensitive configurations are private for security reasons.

---

### 🛰️ Upcoming Updates & Development Status
> *This repository is a living organism. I regularly add new modules, scripts, and real-world operational examples from my Debian servers.*

- **Current version:** Stable core of container orchestration and security gateways.
- **Long-term expansion:** Ansible roles with automated backup management and integration with a new monitoring dashboard. *(Watch the commits!)*

---

### 🎥 Live Terminal Demos (Silent Demos)

<details>
<summary><b>🟢 Latest Added Demo: ARK Enterprise Cockpit & Hardware Orchestration (Click to expand)</b></summary>

[![ARK TUI Demo](https://img.youtube.com/vi/eF7yAbskCuc/mqdefault.jpg)](https://youtu.be/eF7yAbskCuc)
- *Live demo of the TUI cockpit for RAPL limits, Lenovo ACPI battery (80%), NVIDIA telemetry, and GreenOps power savings.*

</details>

<details>
<summary><b>🖥️ Older / Core Video Demos (Click to expand)</b></summary>

- **CLI RAM Analysis (`scripts/monitor_sluzeb.py`):**
  [![Service Monitor Demo](https://img.youtube.com/vi/V-Lv1OOfGRc/mqdefault.jpg)](https://youtu.be/V-Lv1OOfGRc)
- **System Diagnostics (`scripts/ark_sys_health.py`):**
  [![Sys Health Demo](https://img.youtube.com/vi/_V8-E2RFi0w/mqdefault.jpg)](https://youtu.be/_V8-E2RFi0w)
</details>

---

### 🧬 Architecture at a Glance (Project Structure)

<details>
<summary><b>🗃️ Show repository tree structure (Click to expand)</b></summary>

```text
homelab-devops-portfolio/
├── README.md              <-- Documentation and portfolio
├── deploy.py              <-- Auto-deploy with security gate and hash generator
├── verify.py              <-- Cryptographic integrity verification against manifest
├── manifest.sha256        <-- Automated cryptographic integrity manifest
├── APKA_FUN/              <-- Web mini-game and Android build (Capacitor)
├── ai_hub/                <-- Podman orchestration & AI Sandbox (Qwen + Phi-4 Guard)
├── ansible/               <-- IaC: site.yml and modular roles (Podman, Traefik, Control Plane)
└── scripts/               <-- Systemd/CLI utilities (monitor_sluzeb.py, ark_sys_health.py)

📂 Engineering Approach & Core Pillars

🔒 Security & Supply Chain: Custom deploy.py (pre-push secret/sensitive-data scan) + automated manifest.sha256 for integrity verification.

🔋 Performance & Kernel Tuning: zRAM (zstd 25%), RAM optimization, and TPM2 + LUKS disk unlocking on Debian CLI.

⚡ IaC & Orchestration: Modular Ansible roles, rootless Podman (/opt/clients/) + Traefik reverse proxy.

🤖 AI Collaboration: Rapid prototyping, code review, mobile debugging, and scripting with an AI assistant.

🛠️ Complete Technical Specification & Configuration Details
Hardware, Kernel & Security

Hardware Tuning: Runs on HP EliteDesk G4 / ThinkPad, physical tuning, and BIOS hardening.

LUKS + TPM2 (Clevis): Automated, secure NVMe disk unlocking bound to TPM2 (PCR 7).

Power Management: Systemd service for Intel RAPL power limits and wattage reduction.

RAM Optimization: Transition from disk swap to zRAM (zstd 25%), using tmpfs for /tmp.

Infrastructure as Code & Orchestration

Ansible Roles: Modular structure for safe deployments (site.yml).

SSH Hardening: Password auth disabled, port changes, SSH key management.

Podman Compose: Isolated client containers in /opt/clients/ with (0750) permissions.

Traefik Gateway: Automated reverse proxy and client subdomain management.

Integrity & Deploy Automation

deploy.py: Python utility for diff scanning and preventing key/password leaks.

Integrity Manifest: SHA-256 hash gate guaranteeing file integrity during transfer.

🚀 Future Direction & Enterprise Extensions (Tip of the Iceberg)

This public repository serves as a clean showcase of my approach, maintainable code, and emphasis on security (IaC, Podman, LUKS/TPM2).

In production and at larger scale, I build and manage complex distributed systems:

☁️ Cloud & Hybrid Architecture: Connecting local servers with cloud environments for scalable web apps, effective

load balancing, and advanced infrastructure management.

🔒 Zero-Trust & Tailscale Mesh: Building network topologies with Tailscale tunnels for encrypted, secure, isolated

 node communication without exposing ports to the public internet.

🚢 GitOps & CI/CD (Argo CD / GitHub): Modern GitOps practices — automated infrastructure state sync, config versioning,

and zero-downtime deployments using Argo CD and GitHub Actions.

☸️ Kubernetes / K3s Orchestration: Moving from containerized services to full cluster orchestration with K3s for high availability

 (HA), auto-healing, and scaling client apps.

🗄️ Database Architectures & Resilient Backup: Robust database layers, automated replication, encrypted off-site backups,

and fast recovery strategies.

🔒 Note & Contact

Full production roles and sensitive configurations remain private for security reasons.

Happy to walk through the entire architecture in detail during a technical interview.

✉️ Email: rewol@post.cz

🔗 GitHub: markdagles-wq
