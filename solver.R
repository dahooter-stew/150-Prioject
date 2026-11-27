library(readr)

Simplex <- function(tableau, isMax = TRUE, eps = 1e-9, maxIter = 10000) {
  if (is.data.frame(tableau)) {
    if (!is.numeric(tableau[[1]])) {
      tableau <- tableau[, -1, drop = FALSE]
    }
    tableau <- as.matrix(tableau)
  }
  if (!is.numeric(tableau)) {
    stop("Tableau must contain only numeric values.")
  }

  cols <- ncol(tableau)
  rows <- nrow(tableau)
  iter <- 0

  # Helper to extract basic solution at any iteration
  get_basic_sol <- function(tab) {
    sol <- numeric(cols - 1)
    names(sol) <- colnames(tab)[1:(cols - 1)]
    if (isMax) {
      for (c in 1:(cols - 1)) {
        colVals <- tab[, c]
        if (sum(abs(colVals) < eps) == (rows - 1) && sum(abs(colVals - 1) < eps) == 1) {
          sol[c] <- tab[which(abs(colVals - 1) < eps)[1], cols]
        }
      }
    } else {
      sol <- tab[rows, 1:(cols - 1)]
    }
    sol[abs(sol) < eps] <- 0
    return(sol)
  }

  # Save Iteration 0 (Initial Tableau)
  history <- list()
  clean0 <- tableau
  clean0[abs(clean0) < eps] <- 0
  history[[1]] <- list(
    iteration = 0,
    pivot_col = NA,
    pivot_row = NA,
    pivot_val = NA,
    tableau = clean0,
    basic_solution = get_basic_sol(clean0)
  )

  # Simplex Loop
  while (min(tableau[rows, -cols]) < -eps) {
    iter <- iter + 1
    if (iter > maxIter) {
      return(list(
        status = "infeasible",
        message = "Maximum iterations exceeded.",
        iterations = iter,
        history = history
      ))
    }

    pivotColumn <- which.min(tableau[rows, -cols])
    pivotColVals <- tableau[-rows, pivotColumn]

    # Spec Failure Case: Pivot column with no positive test ratio -> Infeasible
    if (all(pivotColVals <= eps)) {
      return(list(
        status = "infeasible",
        message = "The problem is infeasible (no valid test ratio in pivot column).",
        iterations = iter,
        history = history
      ))
    }

    testRatios <- ifelse(pivotColVals > eps, tableau[-rows, cols] / pivotColVals, Inf)
    pivotRow <- which.min(testRatios)
    pivotElement <- tableau[pivotRow, pivotColumn]

    # Gauss-Jordan elimination
    tableau[pivotRow, ] <- tableau[pivotRow, ] / pivotElement
    for (r in 1:rows) {
      if (r == pivotRow) next
      tableau[r, ] <- tableau[r, ] - tableau[r, pivotColumn] * tableau[pivotRow, ]
    }

    cleanTab <- tableau
    cleanTab[abs(cleanTab) < eps] <- 0

    history[[iter + 1]] <- list(
      iteration = iter,
      pivot_col = colnames(tableau)[pivotColumn],
      pivot_row = pivotRow,
      pivot_val = round(pivotElement, 4),
      tableau = cleanTab,
      basic_solution = get_basic_sol(cleanTab)
    )
  }

  tableau[abs(tableau) < eps] <- 0

  return(list(
    status = "optimal",
    iterations = iter,
    finalTableau = tableau,
    basicSolution = get_basic_sol(tableau),
    Z = unname(tableau[rows, cols]),
    history = history
  ))
}

loadGridTableau <- function(
  coal = TRUE,
  nat = TRUE,
  geo = TRUE,
  hydro = TRUE,
  oil = TRUE,
  solar = TRUE,
  wind = TRUE,
  co2_enabled = FALSE,
  co2_limit = 165000
) {
  tableau <- read_csv("data.csv", show_col_types = FALSE)

  if (is.data.frame(tableau)) {
    if (!is.numeric(tableau[[1]])) {
      rnames <- tableau[[1]]
      tableau <- as.matrix(tableau[, -1, drop = FALSE])
      rownames(tableau) <- rnames
    } else {
      tableau <- as.matrix(tableau)
    }
  }

  exclude <- list(rows = c(), cols = c())

  # Separate toggle flag from numeric cap value
  if (!isTRUE(co2_enabled)) {
    exclude$cols <- c(exclude$cols, 66)
  } else {
    if (is.null(co2_limit) || is.na(co2_limit) || co2_limit <= 0) {
      stop("CO2 cap limit must be greater than 0 when enabled.")
    }
    tableau[43, 66] <- as.numeric(co2_limit)
  }

  if (!coal)  { exclude$cols <- c(exclude$cols, 7:12, 49:64, 67:72); exclude$rows <- c(exclude$rows, 1:6) }
  if (!nat)   { exclude$cols <- c(exclude$cols, 13:18, 73:78);       exclude$rows <- c(exclude$rows, 7:12) }
  if (!geo)   { exclude$cols <- c(exclude$cols, 19:24, 79:84);       exclude$rows <- c(exclude$rows, 13:18) }
  if (!hydro) { exclude$cols <- c(exclude$cols, 25:30, 65, 85:90);   exclude$rows <- c(exclude$rows, 19:24) }
  if (!oil)   { exclude$cols <- c(exclude$cols, 31:36, 91:96);       exclude$rows <- c(exclude$rows, 25:30) }
  if (!solar) { exclude$cols <- c(exclude$cols, 37:42, 97:102);      exclude$rows <- c(exclude$rows, 31:36) }
  if (!wind)  { exclude$cols <- c(exclude$cols, 43:48, 103:108);     exclude$rows <- c(exclude$rows, 37:42) }

  if (length(exclude$rows) == 0 && length(exclude$cols) == 0) return(tableau)
  if (length(exclude$rows) == 0) return(tableau[, -exclude$cols, drop = FALSE])
  return(tableau[-exclude$rows, -exclude$cols, drop = FALSE])
}

# Master wrapper called by api.R
solveLuzonGrid <- function(selected_plants, co2_enabled = FALSE, co2_limit = 165000) {
  eps = 1e-7
  flags <- list(
    Coal          = "Coal" %in% selected_plants,
    `Natural Gas` = "Natural Gas" %in% selected_plants,
    Geothermal    = "Geothermal" %in% selected_plants,
    Hydro         = "Hydro" %in% selected_plants,
    `Oil-based`   = "Oil-based" %in% selected_plants,
    Solar         = "Solar" %in% selected_plants,
    Wind          = "Wind" %in% selected_plants
  )

  tab <- loadGridTableau(
    coal        = flags$Coal,
    nat         = flags$`Natural Gas`,
    geo         = flags$Geothermal,
    hydro       = flags$Hydro,
    oil         = flags$`Oil-based`,
    solar       = flags$Solar,
    wind        = flags$Wind,
    co2_enabled = isTRUE(co2_enabled),
    co2_limit   = as.numeric(co2_limit)
  )

  n_unknowns <- nrow(tab) - 1
  n_constraints <- ncol(tab) - n_unknowns - 2

  res <- Simplex(tab, isMax = FALSE, eps = eps)

  if (res$status == "infeasible") {
    return(list(
      status = "infeasible",
      iterations = res$iterations,
      unknowns = n_unknowns,
      constraints = n_constraints,
      co2_enabled = isTRUE(co2_enabled),
      co2_limit = if (isTRUE(co2_enabled)) as.numeric(co2_limit) else NULL,
      history = res$history
    ))
  }

  finalTab <- res$finalTableau
  rows <- nrow(finalTab)
  cols <- ncol(finalTab)

  # 1. Extract x_gt unknowns from bottom row
  x_start <- n_constraints + 1
  x_end   <- n_constraints + n_unknowns
  x_vals  <- as.numeric(finalTab[rows, x_start:x_end])
  x_vals[abs(x_vals) < eps] <- 0

  active_names <- names(flags)[unlist(flags)]
  dispatch_list <- list()
  for (i in seq_along(active_names)) {
    idx <- ((i - 1) * 6 + 1):(i * 6)
    dispatch_list[[i]] <- list(
      group = active_names[i],
      values = round(x_vals[idx], 2)
    )
  }

  # 2. Extract Demand Shadow Prices S1..S6 (columns 1..6) & divide by h = 4
  shadow_S <- numeric(6)
  for (t in 1:6) {
    colVals <- finalTab[, t]
    isZero <- abs(colVals) < eps
    isOne  <- abs(colVals - 1) < eps
    if (sum(isZero) == (rows - 1) && sum(isOne) == 1) {
      shadow_S[t] <- finalTab[which(isOne)[1], cols]
    } else {
      shadow_S[t] <- 0
    }
  }
  prices <- round(shadow_S / 4, 2)

  return(list(
    status = "optimal",
    totalCost = round(res$Z, 2),
    iterations = res$iterations,
    unknowns = n_unknowns,
    constraints = n_constraints,
    co2_enabled = isTRUE(co2_enabled),
    co2_limit = if (isTRUE(co2_enabled)) as.numeric(co2_limit) else NULL,
    dispatch = dispatch_list,
    prices = prices,
    history = res$history
  ))
}

getDispatchTable <- function(finalTableau, selected_plants, eps = 1e-7) {
  rows <- nrow(finalTableau)
  cols <- ncol(finalTableau)
  
  # Each selected plant group has 6 blocks (B1 to B6)
  n_groups <- length(selected_plants)
  n_unknowns <- n_groups * 6
  
  # The x_gt values sit in the bottom row, immediately before the Z and RHS columns
  x_end   <- cols - 2
  x_start <- x_end - n_unknowns + 1
  
  x_vals <- as.numeric(finalTableau[rows, x_start:x_end])
  x_vals[abs(x_vals) < eps] <- 0  # Clean floating-point noise like -1e-13
  
  # Reshape into a (n_groups x 6) matrix by row (since each plant has 6 consecutive blocks)
  dispatch_mat <- matrix(
    round(x_vals, 2),
    nrow = n_groups,
    ncol = 6,
    byrow = TRUE
  )
  
  # Preserve standard plant ordering
  all_order <- c("Coal", "Natural Gas", "Geothermal", "Hydro", "Oil-based", "Solar", "Wind")
  rownames(dispatch_mat) <- all_order[all_order %in% selected_plants]
  colnames(dispatch_mat) <- c("B1", "B2", "B3", "B4", "B5", "B6")
  
  return(dispatch_mat)
}


# SAMPLE CASE BELOW
#      "Coal", "Natural Gas", "Geothermal", "Hydro", "Oil-based", "Wind"
# ), TRUE, 180000)
#
# final_tab <- result$history[[result$iterations + 1]]$tableau
#
# getDispatchTable(
#   final_tab,
#   c("Coal", "Natural Gas", "Geothermal", "Hydro", "Oil-based", "Wind")
# )
