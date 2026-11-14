# DOORBELL LOOP // SYSTEM & ARCHITECTURE SPECIFICATION

```
Document:     SPEC-001: Autonomous Event-Driven Review Loop & Invariant Verification
Version:      2.0.0-agentic
Status:       APPROVED / PRODUCTION
Engine:       Opencode AST Analyzer v0.2.0
Target Repo:  doorbell-loop
```

---

## 1. Executive Summary & Philosophy

**Doorbell Loop** is an agentic engineering reference platform that models a self-healing, continuous software quality gate. The project demonstrates an **Autonomous Event-Driven Code-Review Loop**:
- Developers commit and propose changes via Pull Requests (the **"Doorbell Event"**).
- Instead of relying on manual code inspection, an **Autonomous AI Agent** reviews code diffs at the Abstract Syntax Tree (AST) level, intercepting logic faults (specifically algorithmic loop boundary mutations) before merge.
- The system bridges **Software Architecture Loops** (CI/CD automated trigger loops) with **Algorithmic Loops** (collection bounds and invariant preservation).

---

## 2. Event-Driven CI/CD Loop Specification

### 2.1 Trigger Lifecycle (The "Doorbell")
The review loop operates on an event-driven pub/sub architecture managed by GitHub Actions:

```
[Developer PR] ──► Event: pull_request[opened, synchronize, reopened]
                          │
                          ▼
               [.github/workflows/opencode.yml]
                          │
                          ▼
            [Runner: ubuntu-latest Environment]
                          │
                          ▼
          [Opencode Binary Fetch & Authorization]
                          │
                          ▼
         [AST Diff Evaluation on inventory.py]
                          │
                          ▼
       [Review Feedback Posted directly to PR Gate]
```

### 2.2 Workflow Manifest (`opencode.yml`)
- **Trigger Filters**: `pull_request` on `[opened, synchronize, reopened, edited]`
- **Runner**: `ubuntu-latest`
- **Execution Script**:
  ```bash
  opencode review-pr \
    --repo "${{ github.repository }}" \
    --pr "${{ github.event.pull_request.number }}" \
    --token "${{ secrets.GITHUB_TOKEN }}"
  ```
- **Autonomous Review Invariant**: Zero manual intervention is required to initiate analysis.

---

## 3. Algorithmic Specification (`inventory.py`)

### 3.1 Functional Contract
```python
def remove_expired_items(items: list[tuple[str, str]], today: str) -> list[tuple[str, str]]:
    """Remove expired items from a list of (name, expiry_date) tuples.

    Args:
        items: List of (name, expiry_date) tuples where expiry_date is in ISO-8601 (YYYY-MM-DD).
        today: The reference date string formatted as YYYY-MM-DD.

    Returns:
        List of non-expired (name, expiry_date) tuples where expiry_date > today.
    """
```

### 3.2 Formal Invariants
1. **Purity**: The function must not mutate input elements in place.
2. **Order Preservation**: For all $x, y \in \text{result}$, if $\text{index}(x) < \text{index}(y)$ in `items`, then $\text{index}(x) < \text{index}(y)$ in `result`.
3. **Strict Partition**:
   $$\forall (name, expiry) \in \text{result} \implies expiry > today$$
   $$\forall (name, expiry) \in items \setminus \text{result} \implies expiry \le today$$
4. **Complexity Bounds**:
   - Time Complexity: $\mathcal{O}(N)$ where $N = |items|$
   - Auxiliary Space Complexity: $\mathcal{O}(N)$ for result allocation

---

## 4. Failure Mode Analysis: Planted Loop Bound Bug

### 4.1 Mutation Specification
In branch `fix-attempt`, line 11 undergoes an off-by-one boundary mutation:

```diff
- for i in range(len(items)):
+ for i in range(len(items) - 1):
```

### 4.2 Failure Mode Characteristics
| Parameter | Behavior |
| :--- | :--- |
| **Exception Raised** | `None` (Silent execution) |
| **Iteration Bounds** | $i \in [0, N-2]$ instead of $[0, N-1]$ |
| **Target Element Skipped** | $items[N-1]$ (Final queue element) |
| **Failure Condition** | If $items[N-1].expiry \le today$, expired item is silently retained |
| **Order Sensitivity** | Bug only surfaces if an expired item occupies index $N-1$ |

### 4.3 Abstract Syntax Tree (AST) Detection Criterion
The Opencode review agent flags any diff matching:
```
Call(
  func=Name(id='range'),
  args=[BinOp(left=Call(func=Name(id='len'), args=[Name(id='items')]), op=Sub(), right=Constant(value=1))]
)
```
Targeting collection filtering where loop boundary must encompass the complete sequence length $\text{len}(items)$.

---

## 5. Client-Side HUD & Simulation Engine (`index.html` / `app.js`)

### 5.1 Architecture Overview
The frontend serves as an operational dashboard to test both the **CI/CD Review Loop** and the **Algorithmic Loop Boundaries**:
- **Production Live Deployment**: [https://doorbell-loop.vercel.app/](https://doorbell-loop.vercel.app/)

```
┌────────────────────────────────────────────────────────┐
│                   Web HUD Client                       │
├──────────────────────────┬─────────────────────────────┤
│  Autonomous Pipeline     │  Queue Management Matrix    │
│  - 4-Stage Stepper       │  - Real-time Item Filter    │
│  - Telemetry Stream Log  │  - Expiry Classifier        │
│  - Event Trigger Mock    │  - LocalStorage Persistence │
├──────────────────────────┴─────────────────────────────┤
│             Loop Boundary Engine Switcher              │
│      [Clean: range(len)]  vs  [Planted: range(len-1)]  │
└────────────────────────────────────────────────────────┘
```

### 5.2 Storage Specification
- **Engine**: `window.localStorage`
- **Key**: `doorbell_loop_inventory_items`
- **Schema**:
  ```typescript
  interface InventoryItem {
    id: string;          // Timestamp identifier
    name: string;        // Human-readable item identifier
    category: string;    // Product grouping
    expiryDate: string;  // ISO-8601 string (YYYY-MM-DD)
  }
  ```

---

## 6. Verification & Quality Gates

| Check | Tool | Command | Target Criteria |
| :--- | :--- | :--- | :--- |
| **Unit Verification** | Python `unittest` | `python -m unittest test_inventory.py` | 6/6 tests passing on `master` |
| **Boundary Bug Verification** | Opencode CI | `opencode review-pr` | Flags `inventory.py:11` on `fix-attempt` |
| **Visual Simulation** | Web HUD | Browser `index.html` | Highlights skipped item in Buggy Mode |
