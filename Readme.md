# Doorbell Loop // Autonomous Agentic AI Code-Review Engine

<div align="center">

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black?style=for-the-badge&logo=vercel&logoColor=white)](https://doorbell-loop.vercel.app/)
[![Agentic CI](https://img.shields.io/badge/Agentic%20CI-Autonomous%20Review-6366f1?style=for-the-badge&logo=githubactions&logoColor=white)](.github/workflows/opencode.yml)
[![Opencode Engine](https://img.shields.io/badge/Engine-Opencode%20v0.2.0-06b6d4?style=for-the-badge&logo=openai&logoColor=white)](https://github.com/hugobrecho/opencode)
[![Tests](https://img.shields.io/badge/Unit%20Tests-6%2F6%20Passing-10b981?style=for-the-badge&logo=python&logoColor=white)](test_inventory.py)
[![Architecture](https://img.shields.io/badge/Architecture-Event--Driven%20Closed%20Loop-f59e0b?style=for-the-badge)](SPECIFICATION.md)

<p align="center">
  <strong>An event-driven autonomous code-review loop that intercepts algorithmic loop boundary errors before merge.</strong>
</p>

[Live Demo](https://doorbell-loop.vercel.app/) • [System Specifications](SPECIFICATION.md) • [Planted Bug Case Study](#-the-planted-loop-bound-bug) • [Quickstart](#-quickstart)

</div>

---

## ⚡ Overview & Architecture

**Doorbell Loop** is an agentic engineering reference platform that models a continuous, self-healing software verification gate. It connects **software architecture loops** (CI/CD automated trigger loops) with **algorithmic loops** (collection boundary invariant preservation).

### The Autonomous "Doorbell" Closed Loop

Just as a physical doorbell alerts a homeowner upon arrival, opening or updating a Pull Request fires the autonomous review loop with zero manual intervention:

```mermaid
flowchart LR
    A["🔔 PR Opened<br/>(Doorbell Event)"] --> B["⚙️ GitHub Actions<br/>(Runner Executed)"]
    B --> C["🤖 Opencode Agent<br/>(AST Diff Parsing)"]
    C --> D{"🎯 Invariant Check"}
    D -- "Loop Bug Found" --> E["🛑 Flag on PR Gate<br/>(Blocked from master)"]
    D -- "Clean Invariants" --> F["✅ Merge Approved"]
```

---

## 🖥️ Interactive Web HUD (Frontend)

> 🌐 **Production Live Demo**: [**https://doorbell-loop.vercel.app/**](https://doorbell-loop.vercel.app/)

The repository features a modern, dark-mode developer dashboard designed in the **Linear / Cursor** aesthetic to test and visualize the system in real time:

- **Stage 01 to 04 Stepper**: Visualizes the autonomous PR review loop with a live simulated terminal log.
- **Loop Bound Engine Switcher**: Toggle between **Clean Baseline (`range(len(items))`)** and **Planted Bug (`range(len(items) - 1)`)** to observe silent data retention in real-time.
- **Inventory Matrix & Purge Engine**: Classify items as `ACTIVE`, `EXPIRING (≤7d)`, or `EXPIRED`, and trigger the collection purge routine.
- **AST Code Diff Inspector**: Side-by-side terminal inspector comparing baseline logic against mutated AST nodes.

### Launching the Web HUD
Open [`index.html`](index.html) directly in any browser:
```powershell
# PowerShell
Start-Process index.html
```

---

## 🐛 The Planted Loop Bound Bug

In the `fix-attempt` branch, a subtle off-by-one mutation was planted in `inventory.py`:

```python
# master (Clean baseline)
for i in range(len(items)):
    ...

# fix-attempt (Planted mutation)
for i in range(len(items) - 1):  # <--- Off-by-one boundary mutation!
```

### Why this bug is insidious:
1. **Zero Runtime Exceptions**: No `IndexError` or crash occurs; the loop simply terminates early.
2. **Silent Data Retention**: The final item (`items[-1]`) is never checked. If expired, it silently escapes purging.
3. **Order-Dependent**: The defect only surfaces if an expired item is located at the final index.

The autonomous **Opencode** agent inspects the AST diff and intercepts this fault automatically on the PR review gate.

---

## 📁 Repository Structure

```
doorbell-loop/
├── .github/
│   └── workflows/
│       └── opencode.yml      # Autonomous review workflow definition
├── inventory.py              # Core collection filtering routine
├── test_inventory.py         # Deterministic test suite (6 passing)
├── index.html                # Agentic developer Web HUD
├── app.js                    # Client-side state machine & simulation engine
├── style.css                 # Dark developer theme & HUD animations
├── SPECIFICATION.md          # Formal engineering system specifications
└── Readme.md                 # Project documentation
```

---

## 🚀 Quickstart

### 1. Run Unit Verification
```bash
python -m unittest test_inventory.py
```

### 2. Verify the Autonomous Review Loop on GitHub
1. Push branches to your remote:
   ```bash
   git push origin master
   git push origin fix-attempt
   ```
2. Open a Pull Request from `fix-attempt` into `master`.
3. Observe the `.github/workflows/opencode.yml` Action fire automatically, run the Opencode AST agent, and flag line 11 before merging.

---

## 📜 Specifications Reference
For detailed formal invariants, mathematical contracts, and AST evaluation rules, consult [`SPECIFICATION.md`](SPECIFICATION.md).
