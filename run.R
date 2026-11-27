library(plumber)

#pkill -f "R" Automatically set working directory to the folder containing run.R
args <- commandArgs(trailingOnly = FALSE)
file_arg <- grep("^--file=", args, value = TRUE)
if (length(file_arg) > 0) {
  setwd(dirname(normalizePath(sub("^--file=", "", file_arg[1]))))
} else if (requireNamespace("rstudioapi", quietly = TRUE) && rstudioapi::isAvailable()) {
  script_path <- rstudioapi::getActiveDocumentContext()$path
  if (nzchar(script_path)) setwd(dirname(script_path))
}

port <- 8000
url <- sprintf("http://127.0.0.1:%d/", port)

# Open the web app in your default browser right as the server starts
later::later(function() browseURL(url), delay = 0.8)

pr("api.R") |>
  pr_static("/", ".") |>
  pr_run(host = "127.0.0.1", port = port)
