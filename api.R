library(plumber)
library(jsonlite)
source("solver.R")

#* Enable CORS so frontend fetch() works cleanly
#* @filter cors
function(req, res) {
  res$setHeader("Access-Control-Allow-Origin", "*")
  res$setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
  res$setHeader("Access-Control-Allow-Headers", "Content-Type")
  if (req$REQUEST_METHOD == "OPTIONS") {
    res$status <- 200
    return(list())
  }
  plumber::forward()
}

#* Serve index.html, style.css, and index.js from the current folder
#* @assets ./ /
list()

#* Solve Luzon Grid Dispatch LP
#* @post /solve
#* @serializer json list(auto_unbox = TRUE, null = "null", na = "null")
function(req, res) {
  body <- tryCatch(fromJSON(req$postBody), error = function(e) NULL)

  # 1. Validate plant selection
  if (is.null(body) || length(body$plants) == 0) {
    res$status <- 400
    return(list(
      status = "error",
      message = "Invalid input: please select at least one plant group."
    ))
  }

  # 2. Validate CO2 toggle & cap value
  co2_on <- isTRUE(body$co2_enabled)
  co2_lim <- suppressWarnings(as.numeric(body$co2_limit))

  if (co2_on && (length(co2_lim) == 0 || is.na(co2_lim) || co2_lim <= 0)) {
    res$status <- 400
    return(list(
      status = "error",
      message = "Invalid input: CO2 cap must be greater than 0 when enabled."
    ))
  }

  # 3. Run solver safely
  result <- tryCatch(
    solveLuzonGrid(
      selected_plants = as.character(body$plants),
      co2_enabled = co2_on,
      co2_limit = if (co2_on) co2_lim else 165000
    ),
    error = function(e) {
      res$status <- 500
      return(list(status = "error", message = conditionMessage(e)))
    }
  )

  if (!is.null(result$status) && result$status == "error") {
    return(result)
  }

  # 4. Format history tableaux with explicit row/column names for JS rendering
  formatted_history <- lapply(result$history, function(entry) {
    mat <- entry$tableau
    list(
      iteration = entry$iteration,
      pivot_col = entry$pivot_col,
      pivot_row = entry$pivot_row,
      pivot_val = entry$pivot_val,
      rownames = rownames(mat),
      colnames = colnames(mat),
      tableau = unname(mat),
      basic_solution = as.list(round(entry$basic_solution, 4))
    )
  })

  result$history <- formatted_history
  return(result)
}
