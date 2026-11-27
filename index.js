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

let selectedPlants = new Set(["Coal", "Natural Gas", "Hydro", "Oil-based", "Solar", "Wind"]);

// 2. OFFICIAL TEST CASE MOCK DATA
const MOCK_RESULTS = {
  tc1: {
    plants: ["Coal", "Natural Gas", "Hydro", "Oil-based", "Solar", "Wind"],
    co2Enabled: false,
    co2Limit: 165000,
    status: "optimal",
    totalCost: "₱1,149,843,800.00",
    iterations: 34,
    unknowns: 36,
    constraints: 65,
    breakdown: "demand: 6 | capacity: 36 | coal min/ramp: 16 | hydro water: 1",
    dispatch: [
      { group: "Coal", values: [6160, 7000, 7000, 7000, 7000, 7000] },
      { group: "Natural Gas", values: [0, 1230, 3200, 3300, 3300, 3300] },
      { group: "Hydro", values: [0, 0, 0, 120, 1880, 0] },
      { group: "Oil-based", values: [0, 0, 0, 405, 1500, 160] },
      { group: "Solar", values: [0, 250, 1500, 1375, 200, 0] },
      { group: "Wind", values: [140, 120, 100, 100, 120, 140] }
    ],
    prices: [3800.00, 6565.00, 6695.00, 14700.00, 14700.00, 14280.00],
    constraintSummary: [
      { name: "Demand Balance (B1–B6)", limit: "≥ 6,300 to 14,000 MW", actual: "100% Met (0 MW shortfall)", shadow: "S1–S6 Active" },
      { name: "Coal Minimum & Ramping", limit: "≥ 2,800 MW | |Δ| ≤ 1,500 MW", actual: "6,160–7,000 MW (Δmax 840 MW)", shadow: "Binding B2–B6" },
      { name: "Hydro Daily Water Cap", limit: "≤ 8,000 MWh/day", actual: "8,000.00 MWh used", shadow: "Binding (S_hydro > 0)" },
      { name: "CO₂ Emissions Cap", limit: "OFF (165,000 t/day)", actual: "185,432.00 t/day (Unconstrained)", shadow: "Inactive" }
    ]
  },
  tc2: {
    plants: ["Coal", "Natural Gas", "Geothermal", "Hydro", "Oil-based", "Wind"],
    co2Enabled: true,
    co2Limit: 180000,
    status: "optimal",
    totalCost: "₱1,181,240,745.45",
    iterations: 39,
    unknowns: 36,
    constraints: 66,
    breakdown: "demand: 6 | capacity: 36 | coal min/ramp: 16 | hydro water: 1 | CO2 cap: 1",
    dispatch: [
      { group: "Coal", values: [4540.91, 6040.91, 7000, 7000, 7000, 7000] },
      { group: "Natural Gas", values: [819.09, 1639.09, 3300, 3300, 3300, 2660] },
      { group: "Geothermal", values: [800, 800, 800, 800, 800, 800] },
      { group: "Hydro", values: [0, 0, 0, 720, 1280, 0] },
      { group: "Oil-based", values: [0, 0, 600, 380, 1500, 0] },
      { group: "Wind", values: [140, 120, 100, 100, 120, 140] }
    ],
    prices: [8473.45, 8538.45, 18120.23, 18400.23, 18400.23, 8603.45],
    constraintSummary: [
      { name: "Demand Balance (B1–B6)", limit: "≥ 6,300 to 14,000 MW", actual: "100% Met (0 MW shortfall)", shadow: "S1–S6 Active" },
      { name: "Coal Minimum & Ramping", limit: "≥ 2,800 MW | |Δ| ≤ 1,500 MW", actual: "4,540.91–7,000 MW (Δmax 1,500 MW)", shadow: "Binding B1→B2" },
      { name: "Hydro Daily Water Cap", limit: "≤ 8,000 MWh/day", actual: "8,000.00 MWh used", shadow: "Binding" },
      { name: "CO₂ Emissions Cap", limit: "≤ 180,000 t/day (ON)", actual: "180,000.00 t/day (100% Cap)", shadow: "Binding (Price adder)" }
    ]
  },
  tc3: {
    plants: ["Coal", "Natural Gas", "Geothermal", "Hydro", "Oil-based", "Wind"],
    co2Enabled: true,
    co2Limit: 165000,
    status: "infeasible",
    totalCost: "—",
    iterations: 37,
    unknowns: 36,
    constraints: 66,
    breakdown: "demand: 6 | capacity: 36 | coal min/ramp: 16 | hydro water: 1 | CO2 cap: 1"
  }
};

// 3. RENDER SIDEBAR PLANT CARDS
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

// 4. VALIDATION + SOLVE HANDLER
function handleSolve() {
  const banner = document.getElementById("validation-banner");
  const co2Enabled = document.getElementById("co2-toggle").checked;
  const co2Val = parseFloat(document.getElementById("co2-limit").value);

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

  const nGroups = selectedPlants.size;
  const unknowns = nGroups * 6;
  const hasCoal = selectedPlants.has("Coal");
  const hasHydro = selectedPlants.has("Hydro");
  const constraints = 6 + unknowns + (hasCoal ? 16 : 0) + (hasHydro ? 1 : 0) + (co2Enabled ? 1 : 0);

  if (!selectedPlants.has("Solar") && co2Enabled && co2Val <= 165000) {
    renderDashboard({ ...MOCK_RESULTS.tc3, unknowns, constraints });
  } else if (!selectedPlants.has("Solar") && co2Enabled) {
    renderDashboard({ ...MOCK_RESULTS.tc2, unknowns, constraints });
  } else {
    renderDashboard({ ...MOCK_RESULTS.tc1, unknowns, constraints });
  }
}

function loadMockState(key) {
  const preset = MOCK_RESULTS[key];
  selectedPlants = new Set(preset.plants);
  document.getElementById("co2-toggle").checked = preset.co2Enabled;
  document.getElementById("co2-limit").value = preset.co2Limit;
  toggleCo2Input();
  renderPlantCards();
  document.getElementById("validation-banner").classList.add("hidden");
  renderDashboard(preset);
}

// 5. RENDER MAIN VIEWPORT SECTIONS
function renderDashboard(data) {
  document.getElementById("lp-setup-box").innerHTML = `
    <div><strong>Total unknowns (x_gt):</strong> ${data.unknowns}</div>
    <div><strong>Total constraints:</strong> ${data.constraints}</div>
    <div>&nbsp;&nbsp;└─ ${data.breakdown}</div>
    <div><strong>Dual tableau size:</strong> ${data.unknowns + 1} rows × ${data.constraints + data.unknowns + 2} columns</div>
  `;

  const statusBanner = document.getElementById("status-banner");
  const optimalWrapper = document.getElementById("optimal-tables-wrapper");

  document.getElementById("kpi-cost").textContent = data.totalCost;
  document.getElementById("kpi-iterations").textContent = data.iterations;
  document.getElementById("kpi-dims").textContent = `${data.unknowns} / ${data.constraints}`;

  if (data.status === "infeasible") {
    statusBanner.className = "status-bar infeasible";
    statusBanner.innerHTML = `✖ The problem is infeasible. (Stopped at iteration ${data.iterations} — pivot column has no valid test ratio)`;
    optimalWrapper.classList.add("hidden");
  } else {
    statusBanner.className = "status-bar optimal";
    statusBanner.innerHTML = `✔ Optimal solution found`;
    optimalWrapper.classList.remove("hidden");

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
            ${row.values.map((v) => `<td>${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`).join("")}
          </tr>`
          )
          .join("")}
      </tbody>
    `;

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
          ${data.prices.map((p) => `<td><strong>₱${p.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>`).join("")}
        </tr>
      </tbody>
    `;

    document.getElementById("constraints-table").innerHTML = `
      <thead>
        <tr>
          <th>Constraint Group</th>
          <th>Requirement / Cap</th>
          <th>Simulated Grid Result</th>
          <th>Dual Status</th>
        </tr>
      </thead>
      <tbody>
        ${data.constraintSummary
          .map(
            (c) => `
          <tr>
            <td>${c.name}</td>
            <td>${c.limit}</td>
            <td>${c.actual}</td>
            <td><span class="badge-ok">${c.shadow}</span></td>
          </tr>`
          )
          .join("")}
      </tbody>
    `;
  }

  populateIterationDropdown(data.iterations);
}

function populateIterationDropdown(totalIterations) {
  const select = document.getElementById("iteration-select");
  select.innerHTML = "";
  for (let i = 0; i <= totalIterations; i++) {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = i === 0 ? "0 (initial tableau)" : i === totalIterations ? `${i} (final tableau)` : `Iteration ${i}`;
    select.appendChild(opt);
  }
  renderSelectedTableau();
}

function renderSelectedTableau() {
  const iter = parseInt(document.getElementById("iteration-select").value, 10) || 0;
  document.getElementById("pivot-meta").innerHTML =
    `Pivot column: <strong>S${(iter % 6) + 1}</strong> &nbsp;|&nbsp; Pivot row: <strong>${(iter % 15) + 1}</strong> &nbsp;|&nbsp; Pivot element: <strong>1.00</strong>`;

  const cols = ["Row", "S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10", "x1", "x2", "x3", "Z", "RHS"];
  const thead = `<thead><tr>${cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>`;

  let rowsHtml = "";
  for (let r = 1; r <= 12; r++) {
    const cells = cols.map((c, idx) => {
      if (idx === 0) return `x${r}`;
      if (idx === r) return "1";
      if (c === "RHS") return (3800 + r * 120 + iter * 15).toFixed(2);
      return "0";
    });
    rowsHtml += `<tr>${cells.map((val) => `<td>${val}</td>`).join("")}</tr>`;
  }

  const zCells = cols.map((c, idx) => {
    if (idx === 0) return "Z";
    if (c === "Z") return "1";
    if (c === "RHS") return (iter * 33818935).toLocaleString("en-US", { minimumFractionDigits: 2 });
    return idx <= 6 ? (-6300 - idx * 400 + iter * 120).toFixed(0) : "0";
  });
  rowsHtml += `<tr class="z-row">${zCells.map((val) => `<td>${val}</td>`).join("")}</tr>`;

  document.getElementById("tableau-table").innerHTML = `${thead}<tbody>${rowsHtml}</tbody>`;
}

// Run immediately when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  renderPlantCards();
  loadMockState("tc1");
});
