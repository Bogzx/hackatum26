"""Generator v1 templates, family `chat` (moved from gen.py). Synthetic data only."""

from gen import Gen, Screen, text
from templates import template


@template("chat_list")
def chat_list(g: Gen) -> Screen:
    s = Screen("train.chat")
    g.header(s, g.r.choice(["Chats", "Messages", "Nachrichten", "Wiadomości"]), back=False)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 7)):
        row = s.row(lst)
        kind = g.r.random()
        if kind < 0.6:
            who = text(("NAME", g.name()))
        elif kind < 0.8:
            who = text(g.rel())
        else:
            who = text(("ORG", g.org()))
        if g.r.random() < 0.6:
            s.add("Text", g.initials(who.s), row, h=88, w=88, advance=False)
        s.add("Text", who, row, x=144, h=40, w=420, advance=False)
        s.add("Text", text(("DATE", g.time())) if g.r.random() < 0.7 else text(g.r.choice(["Yesterday", "Mon", "Gestern", "Wczoraj"])),
              row, x=580, h=32, w=100, advance=False)
        s.y += 44
        s.add("Text", g.preview(), row, x=144, h=36, advance=False)
        s.y -= 44
        s.end_row()
    s.add("Button", g.r.choice(["New message", "+", "Neue Nachricht"]), flags=["clickable"])
    return s


@template("chat_thread")
def chat_thread(g: Gen) -> Screen:
    s = Screen("train.chat")
    who = g.r.random()
    title = text(("NAME", g.name())) if who < 0.65 else text(g.rel()) if who < 0.85 else text(("ORG", g.org()))
    g.header(s, title)
    for _ in range(g.r.randint(2, 6)):
        mine = g.r.random() < 0.4
        s.add("Text", g.message(), x=200 if mine else 32, w=480, h=96)
        if g.r.random() < 0.4:
            s.add("Text", text(("DATE", g.time())), x=200 if mine else 32, w=120, h=28)
    s.add("TextInput" if g.r.random() < 0.5 else "TextArea", "", flags=["clickable", "editable", "focused"],
          hint=g.r.choice(["Message", "Type a message", "Nachricht", "Wiadomość"]), w=560, advance=False)
    s.add("Button", g.r.choice(["Send", "Senden", "Wyślij"]), flags=["clickable"], x=600, w=88)
    return s


@template("notifications")
def notifications(g: Gen) -> Screen:
    s = Screen("train.systemui")
    s.add("Text", g.time(), h=40)  # the phone's clock
    for _ in range(g.r.randint(2, 5)):
        row = s.row(0, h=130)
        app = g.pick(["Messages", "Mail", "Bank", "Calendar", "Nachrichten", "Wiadomości"])
        s.add("Text", app, row, h=28, advance=False)
        s.y += 32
        k = g.r.random()
        ttl = (text("New message from ", ("NAME", g.name())) if k < 0.4 else text(("NAME", g.name())) if k < 0.6
               else text("Payment received") if k < 0.8 else text(("ORG", g.org())))
        s.add("Text", ttl, row, h=36, advance=False)
        s.y += 40
        s.add("Text", g.preview(), row, h=36, advance=False)
        s.y -= 72
        s.end_row(130)
    s.add("Button", g.r.choice(["Clear all", "Alle löschen", "Wyczyść"]), flags=["clickable"])
    return s


@template("inbox")
def inbox(g: Gen) -> Screen:
    s = Screen("train.mail")
    g.header(s, g.r.choice(["Inbox", "Posteingang", "Odebrane"]), back=False)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 7)):
        row = s.row(lst, h=130)
        sender = text(("NAME", g.name())) if g.r.random() < 0.6 else text(("ORG", g.org()))
        s.add("Text", sender, row, h=36, w=460, advance=False)
        s.add("Text", text(("DATE", g.date())), row, x=520, w=160, h=28, advance=False)
        s.y += 40
        subj = g.r.choice([text("Invoice ", ("ID", g.code())), text("Your order has shipped"),
                              text("Meeting tomorrow"), text("Re: ", ("NAME", g.given()), "'s party"),
                              text("Newsletter"), text("Password reset"), text("Your booking ", ("ID", g.code()))])
        s.add("Text", subj, row, h=32, advance=False)
        s.y += 36
        s.add("Text", g.preview(), row, h=32, advance=False)
        s.y -= 76
        s.end_row(130)
    return s
