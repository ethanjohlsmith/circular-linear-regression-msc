# Link functions in circular–linear regression

**Live site:** https://ethanjohlsmith.github.io/circular-linear-regression-msc/

An interactive, abridged version of my MSc dissertation, *An investigation of link functions in
circular–linear regression* (MSc Advanced Data Analytics, University of Pretoria, 2026).

## The problem

Many measurements are angles: wind direction, time of day, animal headings, the angular position of
a machine part. Regression models can predict an angle from a linear variable. In **calibration**,
the model is run backwards: the angle is observed and the variable that produced it is estimated.
The link function that maps the linear scale onto the circle drives how well this works. Inference
in this setting has received little study.

## What I did

- Compared two link functions, **arctangent** and **scaled probit**, for von Mises regression and
  inverse prediction. I derived their asymptotic behaviour near the boundary of the circle.
- Built a simulation study of **256 settings × 1,000 replicates**. In the principal configuration
  alone, this took **61.4 million** model fits, using multistart L-BFGS-B with analytical gradients.
- Validated the models on two real datasets (flywheel measurements and honey-buzzard tracking data)
  with leave-one-out cross-validation against model-free baselines.

## Key findings

- In the simulations, the scaled-probit link gave lower inverse-prediction mean squared error in
  every setting tested.
- On the flywheel data, scaled probit reduced held-out inverse MSE by **78%** relative to arctangent.
- The arctangent inverse amplifies angular noise far more near the boundary, which explains its
  extreme calibration errors.

## Skills demonstrated

- **Statistical modelling:** circular statistics, maximum-likelihood / loss-based estimation,
  asymptotic analysis, calibration
- **Simulation and computation:** large-scale Monte Carlo design, numerical optimisation,
  convergence diagnostics (R)
- **Model evaluation:** cross-validation, baseline comparison, robust error metrics
- **Communication:** a self-built interactive site (HTML, CSS, JavaScript, SVG charts, KaTeX)
  that presents technical results to a general audience

## About this repository

The site is static, and every chart is drawn in the browser from `assets/data/results.json`.
`scripts/export_site_data.R` exports that file from the original R results.
