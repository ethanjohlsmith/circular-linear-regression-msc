# Abridged MSc dissertation: link functions in circular–linear regression

A static, single-page site summarising the mini-dissertation *An investigation of link functions in
circular–linear regression* (MSc Advanced Data Analytics, University of Pretoria, 2026).

All figures are drawn in the browser from `assets/data/results.json`, which is exported from the
simulation and application results by `scripts/export_site_data.R`.

## Structure

```
index.html                 page content
assets/css/style.css       styles (light and dark themes)
assets/js/charts.js        small SVG chart helpers (tooltips, bars, lines)
assets/js/app.js           builds each figure; link-function maths
assets/data/results.json   exported simulation and application results
scripts/export_site_data.R regenerates results.json from the R output folders
```

## Regenerating the data

From the project root (the folder containing `Prediction_Results for Principal Configuration`, etc.):

```bash
Rscript github-pages-site/scripts/export_site_data.R
```

## Previewing locally

The page loads JSON with `fetch`, so serve it over HTTP instead of opening the file directly:

```bash
python3 -m http.server 8000 --directory github-pages-site
```

## Publishing on GitHub Pages

1. Copy the contents of this folder (including `.nojekyll`) into a GitHub repository, either at the
   repository root or in a `docs/` folder.
2. In the repository, go to **Settings → Pages**, choose **Deploy from a branch**, and select the branch
   and folder (`/` or `/docs`).
3. The site will be published at `https://<username>.github.io/<repository>/`.

## Optional links

The hero has a hidden "Code & data" button in `index.html` (`#link-code`). To show it, set its
`href` and remove the `hidden` attribute. The full dissertation PDF is intentionally not published.
