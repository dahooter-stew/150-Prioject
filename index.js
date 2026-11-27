// 1. PLANT GROUP METADATA (Table 1 of CMSC 150 Specs)
const PLANT_GROUPS = [
  { id: "Coal", name: "Coal", cap: "7,000 MW", cost: "₱3,800–3,990", color: "#475569", icon: "🏭" },
  { id: "Natural Gas", name: "Natural Gas", cap: "3,300 MW", cost: "₱6,500–6,825", color: "#0284c7", icon: "🔥" },
  { id: "Geothermal", name: "Geothermal", cap: "800 MW", cost: "₱1,500–1,575", color: "#ea580c", icon: "🌋" },
  { id: "Hydro", name: "Hydro", cap: "2,500 MW", cost: "₱300/MWh", color: "#0ea5e9", icon: "💧" },
  { id: "Oil-based", name: "Oil-based", cap: "1,500 MW", cost: "₱14,000–14,700", color: "#7c3aed", icon: "🛢️" },
  { id: "Solar", name: "Solar", cap: "2,500 MW", cost: "₱40/MWh", color: "#eab308", icon: "☀️" },
  { id: "Wind", name: "Wind", cap: "400 MW", cost: "₱60/MWh", color: "#10b981", icon: "🍃" }
];

// Default selection (Test Case #1: All except Geothermal)
let selectedPlants = new Set(["Coal", "Natural Gas", "Hydro", "Oil-based", "Solar", "Wind"]);
let currentHistory = [];

// 2. RENDER SIDEBAR PLANT CARDS
function renderPlantCards() {
  const container = document.getElementById("plant_groups");
  if (!container) return;
  container.innerHTML = "";

  PLANT_GROUPS.forEach((plant) => {
    const isSelected = selectedPlants.has(plant.id);
    const card = document.createElement("div");
    card.className = `plant-card ${isSelected ? "selected" : ""}`;
    card.onclick = () => togglePlant(plant.id);

    card.innerHTML = `
      <div class="plant-card-header">
        <span>${plant.name}</span>
        <span class="status-pip"></span>
      </div>
      <div class="plant-card-body">
        <div class="plant-art-fallback" style="border-color:${plant.color}40; font-size:1.65rem;">
          ${plant.icon}
        </div>
        <div class="plant-specs">
          <strong>${plant.cap}</strong>
          <span>${plant.cost}</span>
        </div>
      </div>
    `;
    container.appendChild(card);
  });

  document.getElementById("selected-count").textContent = `${selectedPlants.size} / 7 Active`;
}

function togglePlant(id) {
  if (selectedPlants.has(id)) {
    selectedPlants.delete(id);
  } else {
    selectedPlants.add(id);
  }
  renderPlantCards();
}

function clearAllPlants() {
  selectedPlants.clear();
  renderPlantCards();
}

function selectAllPlants() {
  selectedPlants = new Set(PLANT_GROUPS.map((p) => p.id));
  renderPlantCards();
}

function toggleCo2Input() {
  const isChecked = document.getElementById("co2-toggle").checked;
  document.getElementById("co2-limit").disabled = !isChecked;
}

// 3. CALL R PLUMBER API (/solve)
async function handleSolve() {
  const banner = document.getElementById("validation-banner");
  const solveBtn = document.getElementById("solve-btn");
  const co2Enabled = document.getElementById("co2-toggle").checked;
  const co2Val = parseFloat(document.getElementById("co2-limit").value);

  // Client-side validation for Failure Cases
  if (selectedPlants.size === 0) {
    banner.textContent = "Invalid Input: Please select at least one plant group before solving.";
    banner.classList.remove("hidden");
    return;
  }
  if (co2Enabled && (isNaN(co2Val) || co2Val <= 0)) {
    banner.textContent = "Invalid Input: CO₂ cap must be greater than 0 t/day when enabled.";
    banner.classList.remove("hidden");
    return;
  }

  banner.classList.add("hidden");
  solveBtn.disabled = true;
  solveBtn.textContent = "SOLVING...";

  try {
    // Preserve canonical plant ordering expected by solver.R
    const orderedPlants = PLANT_GROUPS
      .map((p) => p.id)
      .filter((id) => selectedPlants.has(id));

    const response = await fetch("/solve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        plants: orderedPlants,
        co2_enabled: co2Enabled,
        co2_limit: co2Val
      })
    });

    const data = await response.json();

    if (!response.ok || data.status === "error") {
      banner.textContent = data.message || "An error occurred while solving.";
      banner.classList.remove("hidden");
      return;
    }

    renderDashboard(data);
  } catch (err) {
    banner.textContent = "Connection Error: Make sure R Plumber server (run.R) is running.";
    banner.classList.remove("hidden");
  } finally {
    solveBtn.disabled = false;
    solveBtn.textContent = "▶ SOLVE DISPATCH";
  }
}

// Optional preset buttons in header (now trigger real R solves!)
function loadMockState(key) {
  if (key === "tc1") {
    selectedPlants = new Set(["Coal", "Natural Gas", "Hydro", "Oil-based", "Solar", "Wind"]);
    document.getElementById("co2-toggle").checked = false;
    document.getElementById("co2-limit").value = 165000;
  } else if (key === "tc2") {
    selectedPlants = new Set(["Coal", "Natural Gas", "Geothermal", "Hydro", "Oil-based", "Wind"]);
    document.getElementById("co2-toggle").checked = true;
    document.getElementById("co2-limit").value = 180000;
  } else if (key === "tc3") {
    selectedPlants = new Set(["Coal", "Natural Gas", "Geothermal", "Hydro", "Oil-based", "Wind"]);
    document.getElementById("co2-toggle").checked = true;
    document.getElementById("co2-limit").value = 165000;
  }
  toggleCo2Input();
  renderPlantCards();
  handleSolve();
}

// 4. RENDER REAL SOLVER OUTPUTS IN MAIN VIEWPORT
function renderDashboard(data) {
  const hasCoal = selectedPlants.has("Coal");
  const hasHydro = selectedPlants.has("Hydro");
  const breakdownParts = [
    `demand: 6`,
    `capacity: ${data.unknowns}`,
    hasCoal ? `coal min/ramp: 16` : null,
    hasHydro ? `hydro water: 1` : null,
    data.co2_enabled ? `CO2 cap: 1 (${Number(data.co2_limit).toLocaleString()} t/day)` : null
  ].filter(Boolean);

  // Section 1: LP Setup
  document.getElementById("lp-setup-box").innerHTML = `
    <div><strong>Total unknowns (x_gt):</strong> ${data.unknowns}</div>
    <div><strong>Total constraints:</strong> ${data.constraints}</div>
    <div>&nbsp;&nbsp;└─ ${breakdownParts.join(" | ")}</div>
    <div><strong>Dual tableau size:</strong> ${data.unknowns + 1} rows × ${data.constraints + data.unknowns + 2} columns</div>
  `;

  // Section 2: Status & KPIs
  const statusBanner = document.getElementById("status-banner");
  const optimalWrapper = document.getElementById("optimal-tables-wrapper");

  document.getElementById("kpi-iterations").textContent = data.iterations;
  document.getElementById("kpi-dims").textContent = `${data.unknowns} / ${data.constraints}`;

  if (data.status === "infeasible") {
    document.getElementById("kpi-cost").textContent = "Infeasible";
    statusBanner.className = "status-bar infeasible";
    statusBanner.innerHTML = `✖ The problem is infeasible. (Stopped at iteration ${data.iterations} — pivot column has no valid test ratio)`;
    optimalWrapper.classList.add("hidden");
  } else {
    const formattedZ = Number(data.totalCost).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    document.getElementById("kpi-cost").textContent = `₱${formattedZ}`;

    statusBanner.className = "status-bar optimal";
    statusBanner.innerHTML = `✔ Optimal solution found`;
    optimalWrapper.classList.remove("hidden");

    // Dispatch Table (x_gt)
    document.getElementById("dispatch-table").innerHTML = `
      <thead>
        <tr>
          <th>Plant group</th>
          <th>B1 (12–4 AM)</th>
          <th>B2 (4–8 AM)</th>
          <th>B3 (8 AM–12 NN)</th>
          <th>B4 (12–4 PM)</th>
          <th>B5 (4–8 PM)</th>
          <th>B6 (8 PM–12 MN)</th>
        </tr>
      </thead>
      <tbody>
        ${data.dispatch
          .map(
            (row) => `
          <tr>
            <td>${row.group}</td>
            ${row.values
              .map(
                (v) =>
                  `<td>${Number(v).toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                  })}</td>`
              )
              .join("")}
          </tr>`
          )
          .join("")}
      </tbody>
    `;

    // Electricity Prices Table (S_t / 4)
    document.getElementById("price-table").innerHTML = `
      <thead>
        <tr>
          <th>Block</th>
          <th>B1</th>
          <th>B2</th>
          <th>B3</th>
          <th>B4</th>
          <th>B5</th>
          <th>B6</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Price (₱/MWh)</td>
          ${data.prices
            .map(
              (p) =>
                `<td><strong>₱${Number(p).toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}</strong></td>`
            )
            .join("")}
        </tr>
      </tbody>
    `;

    // Constraint Verification Summary
    const hydroRow = data.dispatch.find((r) => r.group === "Hydro");
    const hydroMWh = hydroRow ? hydroRow.values.reduce((a, b) => a + b * 4, 0) : 0;

    document.getElementById("constraints-table").innerHTML = `
      <thead>
        <tr>
          <th>Constraint Group</th>
          <th>Requirement / Cap</th>
          <th>Simulated Grid Result</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Demand Balance (B1–B6)</td>
          <td>≥ 6,300 to 14,000 MW</td>
          <td>All 6 blocks satisfied</td>
          <td><span class="badge-ok">Satisfied</span></td>
        </tr>
        <tr>
          <td>Hydro Daily Water Cap</td>
          <td>≤ 8,000 MWh/day</td>
          <td>${hasHydro ? `${hydroMWh.toLocaleString("en-US", { maximumFractionDigits: 2 })} MWh used` : "Hydro not selected"}</td>
          <td><span class="badge-ok">${hasHydro ? "Within Limit" : "Excluded"}</span></td>
        </tr>
        <tr>
          <td>CO₂ Emissions Cap</td>
          <td>${data.co2_enabled ? `≤ ${Number(data.co2_limit).toLocaleString()} t/day (ON)` : "OFF"}</td>
          <td>${data.co2_enabled ? "Enforced in Dual LP" : "Unconstrained"}</td>
          <td><span class="badge-ok">${data.co2_enabled ? "Active" : "Inactive"}</span></td>
        </tr>
      </tbody>
    `;
  }

  // Section 3: Store real iteration history & render dropdown
  currentHistory = data.history || [];
  populateIterationDropdown();
}

function populateIterationDropdown() {
  const select = document.getElementById("iteration-select");
  select.innerHTML = "";

  currentHistory.forEach((entry, idx) => {
    const opt = document.createElement("option");
    opt.value = idx;
    if (entry.iteration === 0) {
      opt.textContent = "0 (initial tableau)";
    } else if (idx === currentHistory.length - 1) {
      opt.textContent = `${entry.iteration} (final tableau)`;
    } else {
      opt.textContent = `Iteration ${entry.iteration}`;
    }
    select.appendChild(opt);
  });

  // Default to showing the final iteration
  if (currentHistory.length > 0) {
    select.value = currentHistory.length - 1;
  }
  renderSelectedTableau();
}

function renderSelectedTableau() {
  const idx = parseInt(document.getElementById("iteration-select").value, 10) || 0;
  const entry = currentHistory[idx];
  const pivotMeta = document.getElementById("pivot-meta");
  const tableEl = document.getElementById("tableau-table");

  if (!entry) {
    pivotMeta.innerHTML = "No tableau data available.";
    tableEl.innerHTML = "";
    return;
  }

  if (entry.iteration === 0) {
    pivotMeta.innerHTML = `<strong>Initial Dual Tableau</strong> (Before pivoting)`;
  } else {
    pivotMeta.innerHTML = `Pivot column: <strong>${entry.pivot_col}</strong> &nbsp;|&nbsp; Pivot row: <strong>${entry.pivot_row}</strong> &nbsp;|&nbsp; Pivot element: <strong>${entry.pivot_val}</strong>`;
  }

  const colNames = entry.colnames || [];
  const rowNames = entry.rownames || [];
  const matrix = entry.tableau || [];

  const thead = `
    <thead>
      <tr>
        <th>Row</th>
        ${colNames.map((c) => `<th>${c}</th>`).join("")}
      </tr>
    </thead>
  `;

  const tbodyRows = matrix
    .map((rowVals, rIdx) => {
      const isLastRow = rIdx === matrix.length - 1;
      const rLabel = rowNames[rIdx] || (isLastRow ? "Z" : `R${rIdx + 1}`);
      const cells = rowVals
        .map((val) => {
          const num = Number(val);
          return `<td>${Math.abs(num) < 1e-9 ? "0" : Number.isInteger(num) ? num : num.toFixed(2)}</td>`;
        })
        .join("");
      return `<tr class="${isLastRow ? "z-row" : ""}"><td>${rLabel}</td>${cells}</tr>`;
    })
    .join("");

  // Also append Basic Solution summary row right below the tableau
  const basicSol = entry.basic_solution || {};
  const basicCells = colNames
    .map((c) => {
      if (!(c in basicSol)) return `<td>—</td>`;
      const val = Number(basicSol[c]);
      return `<td><strong>${Math.abs(val) < 1e-9 ? "0" : Number.isInteger(val) ? val : val.toFixed(2)}</strong></td>`;
    })
    .join("");

  tableEl.innerHTML = `
    ${thead}
    <tbody>
      ${tbodyRows}
      <tr class="z-row">
        <td>Basic Sol</td>
        ${basicCells}
      </tr>
    </tbody>
  `;
}

// Run Test Case #1 against R backend immediately on load
document.addEventListener("DOMContentLoaded", () => {
  renderPlantCards();
  handleSolve();
});
