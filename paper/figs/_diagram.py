"""Box and arrow helpers shared by the system, pairs and model diagrams (inch coordinates)."""
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch, Rectangle


def canvas(fig, w, h):
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, w)
    ax.set_ylim(0, h)
    ax.axis('off')
    return ax


def box(ax, x, y, w, h, text='', color='#000000', fill='#ffffff', ls='-', fs=8, lw=0.9, hatch=None,
        weight='normal', tc=None, va='center'):
    p = FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0,rounding_size=0.05', fc=fill, ec=color,
                       ls=ls, lw=lw, hatch=hatch)
    ax.add_patch(p)
    if text:
        ax.text(x + w / 2, y + h / 2, text, ha='center', va=va, fontsize=fs, color=tc or '#000000',
                fontweight=weight, linespacing=1.15)
    return p


def arrow(ax, p0, p1, color='#000000', ls='-', lw=1.0, rad=0.0, style='-|>'):
    ax.add_patch(FancyArrowPatch(p0, p1, arrowstyle=style, mutation_scale=8, color=color, ls=ls,
                                 lw=lw, connectionstyle=f'arc3,rad={rad}', shrinkA=0, shrinkB=0))


def rect(ax, x, y, w, h, color='#000000', fill='none', ls='-', lw=0.8, hatch=None):
    ax.add_patch(Rectangle((x, y), w, h, fc=fill, ec=color, ls=ls, lw=lw, hatch=hatch))
