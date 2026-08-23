<!-- Body for one GitHub issue. Generated from docs/ROADMAP.md — keep
     the two in sync. -->

## Issue #3 — instrument `amputations`: historical diffs across git tags

**What.** Organs a library had and lost. The analysis found that the ZRender
4→5 TypeScript rewrite deleted whole organs with **no changelog note**:
`Painter.pathToImage`/`shapeToImage` (the library's own raster cache, including
the stroke/shadow margin formula), `modLayer` panable/zoomable (a free layer
camera), `Shape.Base` hooks, `loadingEffect` overlays, the palette algebra. The
"amputated" state is only visible by reading the old tags.

**Spec.** `bundle-dna amputations --repo <path> --tags 2.1.1,3.7.4,4.3.2
--symbol pathToImage,modLayer`. For each symbol: is it declared in tag N and
absent in tag N+1? Which release note (if any) mentions the removal? Output a
table of amputations with the "first absent" tag. Requires the repo locally
(git tags) — a heavier input than the other instruments.
