// Shared by paper.typ and short.typ: the marks, the section opener, the figure slots and the one flag that
// depends on a result that is not in yet.

// A result that has not been measured. Nothing marked this way is a claim.
#let tbd(body) = highlight(fill: rgb("#ffe08a"))[*TBD* (#body)]

// The sentence that opens a section: what the section shows.
#let claim(body) = block(
  width: 100%, above: 0.7em, below: 1em, inset: (x: 9pt, y: 6pt),
  stroke: 0.6pt + rgb("#555555"), radius: 2pt,
  {
    set par(justify: false)
    body
  },
)

// Experiment E6: the factorized model, one candidate written down before it is scored once on the frozen sets.
// "pending" until that score exists, then "meets" or "misses" (the target fixed before training: at most
// 0.26 MB and at least 84% on node pairs). The abstract of paper.typ and the result line of short.typ follow it.
// Sizes are measured file bytes only; a parameter-count estimate is not printed as a size.
#let e6-outcome = "misses"

// The reviewers of about 100 KB (boosted trees, the compressed transformer, the byte-level model), each scored
// once on the frozen sets. "pending" until those scores exist; then "holds" (the abstract of paper.typ leads
// with them; the title does not change) or "fails" (the E6 abstract stays and gains one sentence on their result).
#let small-outcome = "pending"

// Figures arrive as paper/figs/<name>.py, which build.sh renders to figs/out/<name>.svg. Typst cannot ask
// whether a file exists, so a figure is switched on by adding its name here once its script is on main.
#let figures-ready = ("frontier1", "system", "pairs", "model", "overmask", "whereword", "phone", "sink", "leaks", "prior", "attack", "sizefront", "loao", "treesgain", "smallrev")

#let slot(name, caption, height: 4.5cm, width: 100%, placement: auto) = figure(
  kind: image, supplement: [Figure], placement: placement,
  if name in figures-ready {
    image("figs/out/" + name + ".svg", width: width)
  } else {
    rect(
      width: width, height: height,
      stroke: (paint: rgb("#999999"), thickness: 0.6pt, dash: "dashed"),
      align(center + horizon, text(size: 9pt, fill: rgb("#777777"))[figure slot: #raw("figs/" + name + ".py")]),
    )
  },
  caption: caption,
)
