"""Generator v1 templates, family `orders` (moved from gen.py). Synthetic data only."""

from gen import Gen, Screen, text
from templates import template


@template("order")
def order(g: Gen) -> Screen:
    s = Screen("train.shop")
    g.header(s, text("Order ", ("ID", g.code())))
    s.add("Text", g.r.choice(["Out for delivery", "Delivered", "Shipped", "Zugestellt"]), h=40)
    for _ in range(g.r.randint(1, 3)):
        s.add("Text", g.decoy() if g.r.random() < 0.5 else g.pick(["Coffee beans", "Phone case",
              "Running shoes", "Desk lamp", "Notebook", "Tea set", "Headphones"]), h=32, w=440, advance=False)
        s.add("Text", g.amount(), x=500, w=180, h=32)  # a line total: the shop's price list
    s.add("Text", "Delivery address", h=32)
    s.add("Text", text(("NAME", g.name())), h=32)
    s.add("Text", text(("ADDRESS", g.address())), h=32)
    s.add("Text", text("Courier: ", ("NAME", g.given())), h=32)
    s.add("Text", text("Total ", ("AMOUNT", g.amount())), h=32)
    s.add("Button", g.r.choice(["Track", "Contact seller", "Help"]), flags=["clickable"])
    return s
