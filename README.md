# KRA project page

Static project page for *Adapting Vision-Language-Action Policies to Moving Objects
with Kinematic Residuals* (Aditya Parameshwaran, Nianyi Li, Yue Wang, Clemson University;
[arXiv:2611.41679](https://arxiv.org/abs/2611.41679)).
Plain HTML/CSS/JS, no build step, no external scripts.

```
index.html                 the page
static/css/style.css       styles (light + dark)
static/js/main.js          charts (numbers copied from the paper's tables), video playlists,
                           real-robot viewer, chapters, lightbox
static/images/             paper figures, video posters, social preview card
static/videos/             supplementary video + short muted clips cut from it and from the raw real-robot rollouts
.nojekyll                  serve files as-is on GitHub Pages
```

The paper, appendix (supplementary material) and citation all point to arXiv; no PDF is
hosted here. The page contains no venue information, and the title slide of the video
reads "Kinematic Residual Adaptation (KRA)".

## Preview locally

```bash
python3 -m http.server 8000 --directory project_page
```

Then open http://localhost:8000. Python's simple server does not support byte-range
requests, so the video chapter buttons cannot seek there; they do work on GitHub Pages.

## Deployment

Live at **https://aparame.github.io/kra**, served by GitHub Pages from the `main` branch of
`aparame/kra` (Settings → Pages: deploy from branch `main`, folder `/ (root)`).
To update the site, commit changes in this folder and push:

```bash
git add -A
git commit -m "Update project page"
git push
```

GitHub rebuilds the site within a minute or two.
