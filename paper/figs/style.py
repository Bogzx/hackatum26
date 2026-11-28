"""Shared paper figures: call apply() before plotting, then save(fig, 'figure_name').

W1 and W2 are widths in inches (7.6 and 16 cm); use figsize=(W2, height_in_inches).
SVG labels remain text. build.sh supplies Matplotlib's Computer Modern fonts to
Typst so embedded figures use those fonts even on a machine without a font install.
Vary markers/hatches as well as colour; the default line cycle also varies dashes.
"""
from pathlib import Path
import re

import matplotlib as mpl
from cycler import cycler

W1 = 7.6 / 2.54
W2 = 16 / 2.54

# Okabe-Ito colours with a neutral grey. Role names are the shared plotting API.
C = {
    'floor': '#000000',
    'model': '#0072B2',
    'judge': '#CC79A7',
    'string': '#E69F00',
    'ours': '#009E73',
    'neutral': '#777777',
    'bad': '#D55E00',
    'good': '#009E73',
}


def apply() -> None:
    """Set headless vector output and readable text at the final paper width."""
    mpl.use('Agg')
    mpl.rcParams.update({
        'figure.figsize': (W2, 2.8),
        'figure.dpi': 150,
        'savefig.dpi': 150,
        'font.family': 'serif',
        'font.serif': ['cmr10', 'DejaVu Serif'],
        'font.size': 9,
        'axes.labelsize': 9,
        'axes.titlesize': 10,
        'xtick.labelsize': 8,
        'ytick.labelsize': 8,
        'legend.fontsize': 8,
        'legend.frameon': False,
        'mathtext.fontset': 'cm',
        'text.usetex': False,
        'svg.fonttype': 'none',
        'svg.hashsalt': 'house-rules-paper',
        'pdf.fonttype': 42,
        'ps.fonttype': 42,
        'axes.unicode_minus': False,
        'axes.formatter.use_mathtext': True,
        'axes.spines.top': False,
        'axes.spines.right': False,
        'axes.linewidth': 0.6,
        'axes.axisbelow': True,
        'axes.prop_cycle': cycler(color=[C[k] for k in ('floor', 'model', 'judge', 'string', 'ours', 'bad')])
            + cycler(linestyle=['-', '--', '-.', ':', (0, (5, 2, 1, 2)), (0, (1, 2))]),
        'grid.color': '#dddddd',
        'grid.linewidth': 0.5,
        'lines.linewidth': 1.3,
        'lines.markersize': 4,
        'patch.linewidth': 0.6,
        'hatch.linewidth': 0.6,
        'figure.constrained_layout.use': True,
    })


def save(fig, name: str) -> Path:
    """Write deterministic SVG and PDF sidecars in figs/out; return the SVG path.

    The physical canvas keeps its requested width; constrained layout handles
    margins. Do not use bbox_inches='tight', which changes that publication size.
    """
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_-]*', name):
        raise ValueError('figure name must be a filename stem using letters, digits, underscores or hyphens')
    out = Path(__file__).resolve().parent / 'out'
    out.mkdir(parents=True, exist_ok=True)
    svg = out / f'{name}.svg'
    fig.savefig(svg, format='svg', metadata={'Date': None, 'Creator': 'House Rules'})
    fig.savefig(out / f'{name}.pdf', format='pdf',
                metadata={'CreationDate': None, 'ModDate': None, 'Creator': 'House Rules'})
    return svg
