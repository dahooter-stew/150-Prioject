library(readr)

Simplex <- function(tableau, isMax = TRUE, eps = 1e-9, maxIter = 10000) {
  # Convert data.frame / tibble to a numeric matrix
  if (is.data.frame(tableau)) {
    if (!is.numeric(tableau[[1]])) {
      tableau <- tableau[, -1, drop = FALSE] # drop row-label column if present
    }
    tableau <- as.matrix(tableau)
  }
  if (!is.numeric(tableau)) {
    stop("Tableau must contain only numeric values.")
  }

  cols <- ncol(tableau)
  rows <- nrow(tableau)
  iter <- 0


  # Check only reduced costs (exclude RHS column) with floating-point tolerance
  while (min(tableau[rows, -cols]) < -eps) {
    iter <- iter + 1
    if (iter > maxIter) {
      stop("Maximum iterations exceeded (possible cycling).")
    }

    pivotColumn <- which.min(tableau[rows, -cols])
    pivotColVals <- tableau[-rows, pivotColumn]

    # Guard against unboundedness
    if (all(pivotColVals <= eps)) {
      stop("The linear program is unbounded.")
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
  }

  # Clean tiny floating-point noise for clean output
  tableau[abs(tableau) < eps] <- 0

  basicSolution <- matrix(0, nrow = 1, ncol = cols - 1)
  colnames(basicSolution) <- colnames(tableau[, -cols, drop = FALSE])

  if (isMax) {
    for (c in 1:(cols - 1)) {
      colVals <- tableau[, c]
      isZero <- abs(colVals) < eps
      isOne  <- abs(colVals - 1) < eps

      if (sum(isZero) == (rows - 1) && sum(isOne) == 1) {
        basicSolution[1, c] <- tableau[which(isOne)[1], cols]
      }
    }
  } else {
    # Assumes dual-transposed tableau where Z occupies column (cols - 1)
    basicSolution[1, ] <- tableau[rows, -cols]
  }

  return(list(
    finalTableau = tableau,
    basicSolution = basicSolution,
    Z = unname(tableau[rows, cols])
  ))
}

loadGridTableau <- function(coal = TRUE, nat = TRUE, geo = TRUE, hydro = TRUE, oil = TRUE, solar = TRUE, wind = TRUE, co2 = 165000)
{
  # tableau <- read_csv("data.csv")
  tableau <- read_csv("data.csv", show_col_types = FALSE)

  if (is.data.frame(tableau)) {
    if (!is.numeric(tableau[[1]])) {
      tableau <- tableau[, -1, drop = FALSE] # drop row-label column if present
    }
    tableau <- as.matrix(tableau)
  }
  if (!is.numeric(tableau)) {
    stop("Tableau must contain only numeric values.")
  }

  exclude <- list(rows = c(), cols = c())

  if(co2 == 0)
    exclude$cols <- c(exclude$cols, 66)
  else
    tableau[43, 66] <- co2
  if(!coal)
  {
    exclude$cols <- c(exclude$cols, 7:12, 49:64, 67:72)
    exclude$rows <- c(exclude$rows, 1:6)
  }
  if(!nat)
  {
    exclude$cols <- c(exclude$cols, 13:18, 73:78)
    exclude$rows <- c(exclude$rows, 7:12)
  }
  if(!geo)
  {
    exclude$cols <- c(exclude$cols, 19:24, 79:84)
    exclude$rows <- c(exclude$rows, 13:18)
  }
  if(!hydro)
  {
    exclude$cols <- c(exclude$cols, 25:30, 65, 85:90)
    exclude$rows <- c(exclude$rows, 19:24)
  }
  if(!oil)
  {
    exclude$cols <- c(exclude$cols, 31:36, 91:96)
    exclude$rows <- c(exclude$rows, 25:30)
  }
  if(!solar)
  {
    exclude$cols <- c(exclude$cols, 37:42, 97:102)
    exclude$rows <- c(exclude$rows, 31:36)
  }
  if(!wind)
  {
    exclude$cols <- c(exclude$cols, 43:48, 103:108)
    exclude$rows <- c(exclude$rows, 37:42)
  }

  if (length(exclude$rows) == 0 && length(exclude$cols) == 0)
    return(tableau)
  else
    return(tableau[-exclude$rows, -exclude$cols])
}

# df <- read_csv("data.csv", show_col_types = FALSE)
wow <- loadGridTableau(geo = FALSE, co2 = 0)
Simplex(wow, isMax = FALSE) # or isMax = FALSE
Simplex(loadGridTableau(), isMax = FALSE) # or isMax = FALSE
