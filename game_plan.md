# Game Plan — Resource Allocation

## Core Concept
A 2D top-down HTML5 Canvas game (960×540, plain JavaScript, no libraries or modules) where the player pilots a **delivery drone** carrying limited crates of **Energy**, **Water**, and **Food** from a central **Depot** to **competing stations**.

The depot's total stock is carefully balanced:
- **It covers every station's minimum survival need**, so every level is solvable.
- **It never fills every station's full capacity**, forcing the player to prioritize and make allocation tradeoffs.

---

## Core Entities
1. **Depot**
   - Central supply hub with finite stock of **Energy**, **Water**, and **Food** crates.
   - Displays remaining stock counts clearly.
   - Allows the drone to load/swap crates up to its carry limit.

2. **Delivery Drone**
   - Controlled by the player (Arrow keys / `WASD` or click-to-move).
   - Limited cargo capacity (e.g., max **3 crates** total per trip).
   - Moves between the Depot and Stations to pick up and deliver crates.

3. **Competing Stations**
   - Each station displays:
     - Resource type needed (Energy, Water, or Food)
     - **Minimum need** threshold (required to pass)
     - **Full capacity** bar (exceeds total available stock across the map)
   - Delivering a crate increases that station's fill count and updates its status (Critical → Minimum Met → High/Surplus).

4. **Blockers (Level 2)**
   - Static and/or moving obstacles placed on lanes between the Depot and Stations.
   - Drone cannot pass through blockers and must navigate around them, costing time.

---

## Level Design

### Level 1 — Untimed Training
- **Timer:** None (untimed).
- **Layout:** Open arena, no blockers, clear paths between Depot and 3 stations.
- **Goal:** Learn to pick up Energy, Water, and Food crates from the Depot and deliver enough to meet each station's **minimum need**.
- **Teaching Moment:** Total depot stock covers all minimums with a small surplus, but cannot max out all stations.

### Level 2 — Timed Challenge with Blockers
- **Timer:** **90 seconds**.
- **Layout:** Adds **blockers** (walls/barriers/obstacles) forcing smarter routing and tighter trip planning.
- **Goal:** Meet every station's **minimum need** before the 90-second timer expires.
- **Allocation Pressure:** With higher full-capacity bars and finite stock, over-delivering to one station risks leaving another short.

---

## Win / Lose Conditions
- **Level Clear:** All stations have reached their **minimum need** (before time runs out in Level 2).
- **Level 2 Fail:** Timer reaches `0` before all stations meet their minimum need.
- **Replayability:** Score rewards leftover time (Level 2) and efficient routing with minimal wasted trips.

---

## Planned Technical Scope
- Canvas size: `960 × 540`
- Plain HTML5, CSS, and vanilla JavaScript (`index.html`, `style.css`, `game.js`)
- Zero external libraries or ES modules
- Screens: **Title Screen** (on the 960×540 canvas) → **Level 1 (Training)** → **Level 2 (90s + Blockers)** → **Victory / Retry**
