# Export the simulation and application results used by the GitHub Pages site
# into a single JSON file (assets/data/results.json).
#
# Run from the project root:
#   Rscript github-pages-site/scripts/export_site_data.R

suppressPackageStartupMessages(library(jsonlite))

root <- normalizePath(".")
out_file <- file.path(root, "github-pages-site", "assets", "data", "results.json")
dir.create(dirname(out_file), recursive = TRUE, showWarnings = FALSE)

read_sim <- function(config_dir) {
  f <- file.path(root, config_dir, "Summary_Results", "simulation_summary_results.csv")
  d <- read.csv(f, stringsAsFactors = FALSE)
  keep <- c("n_train", "kappa", "true_link", "fitted_link",
            "mean_mu_hat", "mean_a_hat", "mean_b_hat",
            "mse_mu", "mse_a", "mse_b",
            "amcl", "mcse_amcl", "amse_x", "mcse_amse_x", "amdae_x", "mcse_amdae_x")
  d <- d[, keep]
  names(d)[1] <- "n"
  num <- vapply(d, is.numeric, logical(1))
  d[num] <- lapply(d[num], signif, digits = 6)
  d
}

read_app <- function(results_dir, label, x_name, theta_name, x_unit) {
  dir <- file.path(root, results_dir)
  pars <- read.csv(file.path(dir, "parameter_table.csv"), stringsAsFactors = FALSE)
  perf <- read.csv(file.path(dir, "performance_table.csv"), stringsAsFactors = FALSE)
  base <- read.csv(file.path(dir, "loocv_baseline_comparison.csv"), stringsAsFactors = FALSE)
  ins  <- read.csv(file.path(dir, "in_sample_predictions.csv"), stringsAsFactors = FALSE)
  loo  <- read.csv(file.path(dir, "loocv_predictions.csv"), stringsAsFactors = FALSE)

  pts <- unique(ins[ins$link == "arctan", c("observation", "x", "theta")])
  wide <- function(df, col) {
    a <- df[df$link == "arctan", c("observation", col)]
    s <- df[df$link == "scaled_probit", c("observation", col)]
    m <- merge(a, s, by = "observation", suffixes = c("_arctan", "_scaled_probit"))
    m[order(m$observation), ]
  }
  xhat <- wide(ins, "x_hat")
  loo_err <- wide(loo, "absolute_error_x")

  list(
    label = label, x_name = x_name, theta_name = theta_name, x_unit = x_unit,
    n = nrow(pts),
    points = pts[order(pts$observation), c("x", "theta")],
    params = pars[, c("link", "mu_hat", "a_hat", "b_hat")],
    performance = perf[, c("link", "evaluation", "MCL", "MdAE_x", "MSE_x")],
    loocv_baseline = list(MCL = base$MCL[base$method == "training_mean_baseline"],
                          MSE_x = base$MSE_x[base$method == "training_mean_baseline"]),
    in_sample_x_hat = xhat,
    loocv_abs_error = loo_err
  )
}

conv <- read.csv(file.path(root, "convergence_summary.csv"), stringsAsFactors = FALSE)

results <- list(
  generated = format(Sys.Date()),
  simulation = list(
    principal = list(mu = 0.5, a = 0.25, b = 0.7,
                     rows = read_sim("Prediction_Results for Principal Configuration")),
    alternative = list(mu = 0.5, a = 3, b = 0.5,
                       rows = read_sim("Prediction_Results for Alternate Configuration"))
  ),
  convergence = list(
    configurations = nrow(conv),
    min_converged_starts = min(conv$min_converged),
    starts_per_replicate = 480,
    overall_fit_success_pct = min(conv$fit_success_rate),
    total_runs = sum(conv$total_converged + conv$total_failed),
    total_failed = sum(conv$total_failed)
  ),
  applications = list(
    flywheels = read_app("Flywheels_Group2_Results", "Flywheels (Group 2)",
                         "Corrective weight", "Angle of imbalance", "inch-ounces"),
    honey = read_app("Honey_Buzzard_B0184_Results", "European honey buzzard B0184",
                     "Sidewind velocity", "Migration direction", "")
  )
)

write_json(results, out_file, auto_unbox = TRUE, digits = NA, dataframe = "rows")
cat("Wrote", out_file, "(", file.size(out_file), "bytes )\n")
