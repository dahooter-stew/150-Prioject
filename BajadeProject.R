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

hehe <- matrix(c(
  1,3,1,0,4,
  2,1,0,1,5,
  -10,-12,0,0,0
), 3, 5, byrow=TRUE)
hehe
Simplex(hehe, FALSE)

hehe <- matrix(c(1,2,1,1,0,0,2,
1,1,2,0,1,0,3,
1,3,1,0,0,1,4,
-6,-10,-8,0,0,0,0), 4, 7, byrow=TRUE)
colnames(hehe) <- c("y1", "y2", "y3", "s1", "s2", "s3", "z")
Simplex(hehe, FALSE )

hehe <- matrix(c(1,-1,1,0,3,
-1,1,0,1,2,
-4,-2,0,0,0), 3, 5, byrow=TRUE)
colnames(hehe) <- c("y1", "y2", "s1", "s2", "z")
Simplex(hehe, FALSE)

df <- read_csv("data.csv")
Simplex(df, isMax = FALSE) # or isMax = FALSE
