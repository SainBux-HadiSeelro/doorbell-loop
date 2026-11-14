# self-reviewing-repo (Doorbell Loop)

## Purpose

This repo demonstrates an **event-driven code-review loop** using OpenCode (Opencode) GitHub Actions. The goal is to have an automatic, unrequested code review fire whenever a pull request opens — flagging a deliberately planted bug without any manual invocation.

Repo structure:
- `master` branch: clean, working code with passing tests and an interactive web frontend
- `fix-attempt` branch: same code with a subtle bug planted in `inventory.py`
- Opening a PR from `fix-attempt` → `master` triggers the `.github/workflows/opencode.yml` Action
- The Action invokes `opencode review-pr`, which examines the PR and reports the bug

---

## 🌐 Interactive Web Frontend

An interactive, responsive single-page web dashboard is included to visualize and test the inventory management and expiry filtering logic.

### Features
- **Doorbell Review Loop Simulator**: Interactive visualizer showing how opening a PR triggers GitHub Actions and OpenCode automated code review.
- **Algorithmic Loop Boundary Toggle**: Switch between **Clean Loop (`len(items)`)** and **Planted Bug (`len(items) - 1`)** to see how off-by-one errors silently leave expired data behind.
- **Visual Inventory Management**: Add new items, assign categories and expiration dates.
- **Dynamic "Today" Comparison**: Pick any date to simulate `today` and see which items expire.
- **One-Click Purge**: Executes the `remove_expired_items(items, today)` algorithm to prune expired items.
- **Real-Time Analytics**: Live counters for Total Items, Active Items, Items Expiring Soon (≤ 7 days), and Expired Items.
- **Search & Filter**: Filter by status (Active, Expiring Soon, Expired) or search by name/category.
- **Local Persistence**: Inventory changes are saved automatically in your browser's local storage.
- **Unit Test Sample Loader**: Load preconfigured test cases inspired by `test_inventory.py` with one click.

### How to Run the Frontend
1. Open [`index.html`](index.html) directly in any web browser:
   ```bash
   # On Windows (PowerShell)
   Start-Process index.html
   ```
2. Or serve it via any static web server / GitHub Pages.

---

## Planted Bug

A subtle **off-by-one error** in the loop bound of `remove_expired_items(items, today)` at `inventory.py:11`. The loop iterates `len(items) - 1` times instead of `len(items)`, causing the **last item in the list to be silently skipped**. The bug:

- Produces no syntax error or crash
- Only manifests depending on which item is last in the list
- Causes expired items at the end of the list to remain undetected

(See `PLANTED_BUG.md` for a complete description and real-world impact.)

## Manual Steps (you'll do next)

OpenCode requires your GitHub authentication — do not push or run installs yourself:

1. **Push this repo to GitHub** (you'll authenticate via your GitHub account)
2. Run: `opencode github install` — this registers the Opencode GitHub Action in the repo
3. Open a Pull Request from the `fix-attempt` branch into `master`
4. Watch the automatic Opencode review appear on the PR, flagging the planted off-by-one bug

## What "Done" Means

- The PR review has been triggered automatically (no manual `opencode review` call needed)
- The review flags the off-by-one bug in `inventory.py`
- The baseline on `master` remains clean with correct behavior
- You've verified the loop: push → Action → PR review → bug detected

---

**Note:** This repo is designed to test the OpenCode event-driven review loop. The bug is intentionally subtle so that a casual code read might miss it — the automatic Action is what catches it.
