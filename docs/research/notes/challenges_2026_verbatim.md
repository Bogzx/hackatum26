# hackaTUM: challenges and workshops, verbatim capture (2025 content unless a page says 2026)

**Labeling rule (orchestrator, 2026-11-27):** the challenge and workshop pages on hack.tum.de still show 2025 content. Every challenge and workshop section is labeled **2025** unless the page itself says 2026. Only the FAQ page says 2026. The 2026 challenges are revealed at the opening ceremony on Friday.

Captured 2026-11-27 by research worker r-logistics. Scope: the exact text hack.tum.de publishes about the challenges and
workshops, with no analysis.

## Method
- Playwright helper (`.agents/tools/pwfetch.sh --raw --links`): https://hack.tum.de/ (status 200),
  https://hack.tum.de/challenges/ (status 200), https://hack.tum.de/faq/ (status 200).
- The challenge pages have no sponsor subpages. Each track links only to a 2025 slide PDF under
  `wp-content/uploads/2025/11/`. All 11 PDFs were downloaded with curl (Huawei: `https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf`, 696,649 bytes, 11 pages) and text-extracted with `pdftotext -layout`. WebFetch was not used for the PDFs.
- Workshops page fetched with `pwfetch.sh --raw --links`: https://hack.tum.de/workshops/ (status 200).
- Text blocks are cut by line range from the saved page dump, so they are verbatim page text (leading spaces and blank
  lines dropped). PDF blocks are pdftotext output with repeated spaces squeezed, not re-typed.

## Key findings
1. hack.tum.de lists 11 partner tracks plus the Wild Track on https://hack.tum.de/challenges/. Huawei is first. The page
   is **2025 content**: it carries no 2026 label, and its only year is "hackaTUM 2025" in the SAP text.
2. Each track on the challenges page has only a title, a description and a "Slides" link to a **2025** PDF. No prizes,
   tech requirements, judging criteria, mentors or contacts are published for any track. (VERIFIED, page dump)
3. The 2025 slide PDFs say "hackaTUM 2025", "21.11.25", "November 2025" or "14. November 2025". (VERIFIED in the PDFs)
4. The workshops page (https://hack.tum.de/workshops/) is 2025 content per the orchestrator's note; it has no year label.
   It lists a Huawei workshop "Getting Started with HarmonyOS NEXT / OpenHarmony / Oniro Wearable Apps" and a QNX workshop
   "Intro to QNX". (VERIFIED text; year from the orchestrator note)
5. The FAQ is the only page that says 2026: "hackaTUM 2026 will take place on November 27-29 on-site in Garching (near
   Munich)." It says there is **no overall theme**, **11 different tracks** from partners, and "**The challenges will be
   announced during the opening ceremony on Friday.**" One FAQ answer still says "notification latest on November 14,
   2025" (a 2025 date). (VERIFIED)
6. So the 2026 challenge briefs are **not published yet**; they are revealed at the Friday opening ceremony. The 2025
   material is the best available preview, not the 2026 rules. (VERIFIED from FAQ; INFERRED that 2026 briefs will differ)
7. Teams: 2 to 4 members, registered on site, details at the Friday opening ceremony. Everyone applies individually.
   Language English. No participation fee. No travel reimbursement. "There will be plenty of free food and drinks."
   (VERIFIED, FAQ)
8. The homepage agenda is labeled "hackaTUM 2025", so treat it as 2025. Friday: 15:00-17:00 check-in, 17:00-18:30 Opening
   Ceremony, 18:45-20:00 Dinner & Networking, 20:15-21:15 Challenge Presentations. Saturday: 10:00 Project Registration
   Deadline. Sunday: 10:00 Project Submission Deadline, 10:15-12:30 Project Pitches, 14:00-16:30 Final Pitches & Awards
   Ceremony. (VERIFIED as shown)
9. The challenges page links "See challenges before the event" to `https://www.youtube.com/watch?v=dQw4w9WgXcQ`, a well-known
   joke video, not a challenge source. (VERIFIED URL; INFERRED that it is a placeholder)
10. The 2025 Huawei deck says **only 12 watches** were available for development, first come first served, and names the
    **Huawei Watch 5** ("The first OpenHarmony-based device available in Europe"). Whether 2026 has the same hardware is
    UNKNOWN. (VERIFIED 2025 text; 2026 UNKNOWN)
11. Other 2025 deck details: Logitech names MX Master 4, Actions Ring, MX Creative Console, MX Keys, MX Brio and an
    **Actions SDK**. Optiver: "Become a market maker for the next 48 hours" on its simulated exchange. Siemens: "Yes, it's
    a CTF!". SAP: "The only rule: put SAP Build Process Automation at the heart of your solution".
12. Prizes, judging criteria and sponsor prize money are **not published** on any page checked, for 2025 or 2026 (UNKNOWN).

## Track list (2025 content; order as on the page; Huawei first)
1. Huawei: "Wrist Intelligence for Training and Life"
2. Reply: "Agentic AI for Health & Wellness"
3. City of Munich: "Be a City Hero!"
4. IMC: "IMCity: The Munich ETF Challenge"
5. Interhyp: "Dream. Plan. Buy. (Eventually.)"
6. JetBrains: "Build A Cross-Platform App"
7. Logitech: "Make the World More Tangible: Build Links Between Devices and the Power of the Web, AI and Services."
8. Optiver: "Dual Listing & News Feed Processing: Twice the Trade"
9. SAP: "Build anything you can imagine"
10. Siemens: "Container Siege: Capture & Secure"
11. SIXT: "Digital Rent"
12. Wild Track: "Time to Get Creative" (not a partner track)

---

## Track 1: Huawei

- Sponsor: Huawei
- Title on page: "Wrist Intelligence for Training and Life"
- URL: https://hack.tum.de/challenges/ (anchor: Huawei)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_huawei_challenge.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
Huawei
Wrist Intelligence for Training and Life
Smartwatches are packed with advanced sensors, yet most people still use them only to count steps. In this challenge, your goal is to transform a wearable device into an AI-powered sport and health companion that genuinely improves the user’s daily life.
Build a smartwatch application that uses AI in a meaningful way, whether through data analysis, natural language understanding, personalized coaching, rapid feedback, or any other creative idea you can bring to life.
Your solution should support real users such as athletes, runners, cyclists, gym enthusiasts, or people dealing with recovery, chronic conditions, or disabilities. Focus on solving a concrete sport or health challenge: preparing for competitions, preventing overtraining, pacing during activity, maintaining safe heart-rate zones, improving sleep, supporting rehabilitation, or anything else that matters.
Make full use of the smartwatch’s hardware and capabilities: GPS, motion and heart-rate sensors, other biosensors, notifications, haptics, gestures, or voice features. AI may run on the watch, on a paired phone, or in the cloud, as long as the smartwatch remains the core of the experience.
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
Wrist intelligence
for training and life
 hackaTUM 2025 challenge by
A strong supporter and key contributor to Open Source
 Foundations
https://www.huawei.com/en/open-source
 https://opensourceindex.io/
A new Open Source contender in operating systems space
 8200+
 Contributors
 120M+ Lines of Code
 1000+
 100+ Contributors
 Contributors
7M Lines of Code
 2020.9 2021 2025
 Community Statistics
 8200+ 120M+ 26K+ 76K+ 330K+ 59
 Contributors Lines of Code Stars Forks Pull Request SIG Groups
The Eclipse Foundation's Project and Working Group
Pioneering Open Source collaboration for a global ecosystem
 “The first instance of two open source foundations engaging in such detailed technical
 collaboration – a significant step towards cultivating a global ecosystem for open intelligent
 devices” ref
 Mike Milinkovich
 Executive Director at EF
 Objectives
 Actions
Multiple distributions of OpenHarmony
 Open Source Proprietary
Unique HarmonyOS NEXT Devices
 Pura X MateBook Fold Watch 5*
 *The first OpenHarmony-based device available in Europe
Smartwatches today: underutilized potential
● Packed with advanced sensors
 (GPS, heart rate, motion, biosensors)
● Mostly used just for step counting & notifications
The challenge
 Transform a smatwatch into
an AI-powered sport and health companion
 Example focus areas:
 ● Performance: athletes, competition preparation
 ● Endurance: runners, cyclists, gym enthusiasts
 ● Health: recovery, chronic conditions, disabilities
 ● Well-being: overtraining, sleep, rehabilitation
Build for real-world use
 ● Build and prototype on your laptop
 ● Test and refine on real device
 Only 12 watches available for development
Distributon on a first-come, first-served basis
Wrist intelligence for training and life
 hackaTUM 2025 #huawei
 Friday: Challenge Presentation
 20:15 – 20:45, 20:45 – 21:15
 Build something that matters.
 Saturday: Workshop
 10:00 – 11:00 Build something you'd actually wear.
```

---

## Track 2: Reply

- Sponsor: Reply
- Title on page: "Agentic AI for Health & Wellness"
- URL: https://hack.tum.de/challenges/ (anchor: Reply)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_reply_challenge.pdf.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
Reply
Agentic AI for Health & Wellness
The healthcare and wellness sector offers countless opportunities for innovation through Agentic AI. From personal health management to medical care coordination, from fitness optimization to mental wellness support – the possibilities are endless.
This challenge invites students to explore how autonomous AI agents can transform any aspect of health and wellness. Whether you focus on patient care, preventive medicine, fitness coaching, mental health support, or any other area within this broad sector, the choice is yours.
Think creatively about how AI agents cannot just respond to health needs but anticipate and act autonomously to improve wellbeing outcomes.
LET’S BUILD THE FUTURE OF HEALTH & WELLNESS
Create something that truly matters
Start Your Agent Journey with REPLY
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
AGENTIC AI FOR
HEALTH &
WELLNESS
HackaTUM 2025 – Platinum Sponsor Challenge
Guiscardo Pin | Member of the Board, Reply Germany
 REVENUE & PEOPLE
 2.295,9
 2.118,0
 1.891,1
 1.483,8
 1.250,2
 1.182,5 1.210,1
 1.035,8
 884,4
 780,7
 Millions of Euro
 705,6
 632,2
 494,8 560,2
 384,2 440,3
277,2 330,2 340,2
2007 2008 2009 2010 2011 2012 2013 2014 2015 2016 2017 2018 2019 2020 2021 2022 2023 2024 2025
 (H1)
 2272 2686 2994 3149 3422 3725 4253 4689 5245 6015 6456 7606 8157 9059 10579 13467 14798 15667 16261
 WHERE WE ARE
 UK
 Bristol, Glasgow, LONDON, GERMANY
 Manchester, Sheffield Berlin, Bremen, Düsseldorf, Frankfurt, GÜTERSLOH,
 Hamburg, Köln, Minden, München
 FRANCE
 Lille, Paris POLAND
 Katowice
 BENELUX
 Amsterdam, Brussels, CROATIA
 Luxembourg, The Hague
 Zagreb
 SWITZERLAND ROMANIA
 Zurich Bucharest
 MOROCCO AUSTRIA
 Casablanca Vienna, Innsbruck CHINA
US Beijing, Nanjing
Atlanta, CHICAGO, Detroit,
Kansas City, Philadelphia, Seattle ITALY
 Bari, Bologna, Firenze, Genova,
 Milano, Padova, Parma, Roma,
 TORINO, Treviso, Trieste, Verona
 BRAZIL INDIA
 Belo Horizonte, São Paulo Kochi
 THE REPLY OPERATIVE SYSTEM
NATIVE RESILIENT
Designed around Incubator-like
our human and organization,
company values underdog as a startup,
 bold as a corporation
NETWORK OPEN
BASED SOURCE
Connected and highly Participated by the
specialized units, each Replyers’ community, to
focused on one report and fix bugs in
technology real-time
 REPLY NETWORK MODEL
• Brand
• Scalability TYPICAL OF
•
•
 Industrial approach vs customers and people
 Knowledge network
 LARGE ORGANIZATIONS
• Close to customers
• Close to people TYPICAL OF
•
•
 Close to technology
 Fast and agile
 SMALL ORGANIZATIONS
THE REPLY CHALLENGE
 AGENTIC AI
Bring your ideas to life and win!
 Develop an innovative solution
 that incorporates AI Agents in
 the Health and Wellness sector
THE IMPACT: WHY
THIS SECTOR
MATTERS
Health and wellbeing are universal
challenges. The convergence of
Agentic AI and this sector offers
countless opportunities for real-
world innovation.
• Personalised Care: From fitness
 optimization to mental wellness support.
• Proactive Agents: Imagine AI that not only
 FROM REACTIVE TO
 responds to needs but anticipates and acts
 autonomously.
• Ethical Innovation: Agents that
 understand you, improve your life, and PROACTIVE WELLBEING.
 operate ethically.
THE CHALLENGE:
CREATE AN AGENT
THAT ACTS.
Forget simple chatbots.
This challenge is about
 1. 2. 3.
building an autonomous Identify the Design the Show the
AI agent that transforms Problem Agent Impact
 Demonstrate how your
an aspect of health or Define a real health or
 wellness issue. Be
 Design an AI agent that
 proactively solves that solution creates a
 tangible, positive real
wellness through self- specific: patient care,
 preventive medicine,
 problem, acting without
 constant human impact on users’ lives
 and outcomes.
directed action. sleep, or mental health. prompting.
 LET’S BUILD THE
 FUTURE OF
HEALTH & WELLNESS
Create something that truly matters
 Start Your Agent Journey with REPLY
```

---

## Track 3: City of Munich

- Sponsor: City of Munich
- Title on page: "Be a City Hero!"
- URL: https://hack.tum.de/challenges/ (anchor: City of Munich)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_city_of_munich_challenge.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
City of Munich
Be a City Hero!
Create a solution that benefits Munich’s citizens!
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
City of Munich
Challenge
HackaTUM 21.11.25
Smart City of Munich
 Urban enviroment that uses digital
 technologies
 What Connects cities and focus on needs of
 citizens
 is„Smart
 City“? Uses technologies for sustainable use of
 ressources
 Smart City is a development
 concept to make cities more
 liveable
First a little trip to the past
Who has heard of
StuStaCulum before?
 StuStaPay Open-Source Festival Payment
 System
 - Transfer of cash and electronic
 money to system
 - Token to identify your account
 People run - Pay for food and drinks with token
 out of
 No ATMs money
 nearby
 Payment
 only with
 cash
5 14. November
 Project 2025
 by Jonas Jelten, Leo Fahrbach, Lars Frederik Peiss
Partner of HackaTUM since 2016
 Always on the go:
 Wolfgang Glock
 The winning team
 2016
Trends of 2016
So, all in all…
 Everything
 was perfect
Back in Munich 2025…
1. Democracy is crumbling
2. Very few affordable housing options
3. Financial issues
4. Way too much paperwork
5. Global warming
 So we need someone who can save us!
 But who can it be?
We need
City heroes!
Our challenge
Be a City Hero:
Create a solution that benefits
Munich's citizens!
Surprise us with your ideas!
• whether it enhances community engagement, improves local
 services, promotes sustainability, or…
• Be creative!
Our team for HackaTUM X
Judith Ivan Schurubov Aleyna Koruyucu Jennifer Starkman Chirstine Nöhmeier
Blumenschein
IT-Strategist Student Network planner Open Data Coordinator Developer
And, of course, Wolfgang Glock :)
 (PS: Picture is from
 2016, but he still
 looks the same)
Good luck!
```

---

## Track 4: IMC

- Sponsor: IMC
- Title on page: "IMCity: The Munich ETF Challenge"
- URL: https://hack.tum.de/challenges/ (anchor: IMC)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_imc_challenge.pdf.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
IMC
IMCity: The Munich ETF Challenge Hack the market. Trade real-world signals.
Get ready to trade on IMC’s custom-built simulated exchange, where every market comes with its own quirks and dynamics.
This isn’t a one-dimensional challenge. You’ll face a mix of markets that range from intuitive to complex, including the Munich ETF, a synthetic asset driven by live data from the city of Munich. Weather, air quality, flight activity, and other local signals could all feed into the markets engine, turning the pulse of a real city into something you can actually trade
Some markets will feel familiar, while others will demand that you dig deeper, spotting structure in the noise, interpreting patterns, and adapting as the landscape shifts. The goal is to test both your technical precision and your strategic creativity.
Your mission is to build and refine your trading strategy to perform across these different environments.  It’s not just about PnL. It’s about how you think, adapt, and engineer your edge. Each market reveals something different: clean system design, algorithmic efficiency, or creative modeling. Together, they’ll challenge you to trade where information and action move hand in hand.
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
IMC TRADING
HackaTUM
November 2025
 ©IMC
MEET THE TEAM
 Hrvoje Serena Rachael Deniz Wesley
 Abramović Riccomagno Thompson Daum Sieraad
 🇭🇷 🇮🇹 🇬🇧 🇩🇪 🇳🇱
 2025 ©IMC 2
OPEN OUTCRY
Chicago Trading Pit 1973
SCREEN TRADING
Forefront of Technology
OUR OFFICES
LONDON AMSTERDAM ZUG AARHUS
Find us at our Booth & Discord
 Joining our challenge? Please scan this QR code to sign up
Come to our workshop at 20:15-20:45 & 20:45 - 21:15 in ROOM 00.08.053
 Attendees will receive a special gift
Look out for some suprises on our booth during the weekend :)
 2025 ©IMC
```

---

## Track 5: Interhyp

- Sponsor: Interhyp
- Title on page: "Dream. Plan. Buy. (Eventually.)"
- URL: https://hack.tum.de/challenges/ (anchor: Interhyp)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_interhyp_challenge.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
Interhyp
Dream. Plan. Buy. (Eventually.)
Owning your own place — it’s a milestone many dream about, but few know how to reach.
What if data, creativity, and code could make that dream a little more real?
In this challenge, your mission is to explore how technology can help people take smarter steps toward their future home — financially, emotionally, or practically.
Use the provided APIs for property listings and financing — then create something unexpected.
Build something that predicts, advises, motivates, or just makes the journey more tangible. A tool, a game, an algorithm — it’s your call.
Think big, dream boldly, and code your way home. 🏡💫
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
Dream. Plan. Buy.
(Eventually.)
hackaTUM 2025 - Challenge
21–23 November 2025
Ralph Kocher
Tribe Lead Instant Mortgage
 https://www.linkedin.com/in/ralph-kocher-ab6755146/
 2
Introduction
 3
 HOME Platform Individual
Customers
 500 Bank Partners Your Bank Mortgages
 4
 4
 HOME Platform Individual
Customers 500 Bank Partners Mortgages
 Offer for B2B-Partners
 5
 5
 > 2,1
 1.600
 Employees Mio.
 Customers
Established
 in
 11,4%
 Market Share
2000 July 2025
 140 500
 Offices Bank Partners
 6
Student challenge
 7
What‘s the Problem?
Owning your own place — it’s a milestone many
dream about, but few know how to reach.
There are many questions I need to ask
myself, and so many life decisions that
can influence whether I’ll be able to
afford a home in the future:
• Will I have enough equity?
• Will my income be stable and sufficient?
• When is the right time to invest?
• What is within my control?
• Which life decisions will help me eventually afford
 my own place?
• How can I find an affordable home?
 8
Your solution!
What if data, creativity, and code could make that
dream a little more real?
In this challenge, your mission is to
explore how technology can help people
take smarter steps toward their future
home — financially, emotionally, or
practically.
Use the provided APIs for property listings and
financing — then create something unexpected.
Build something that predicts, advises, motivates,
or just makes the journey more tangible.
A tool, a game, an algorithm — it’s your call.
 9
Think big, dream boldly,
and code your way home.
 10
Our crazy amazing team
 11
Thomas Maximilian Jesko Stella Sümeyye Felipe
Matthias Mojdeh Anna-Carina Katharina Leonhard Peter
Melanie Elisa Bolo Maxima Jan Krassimir
 12
Thanks for listening &​
come hack with us!​
```

---

## Track 6: JetBrains

- Sponsor: JetBrains
- Title on page: "Build A Cross-Platform App"
- URL: https://hack.tum.de/challenges/ (anchor: JetBrains)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_jetbrains_challenge.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
JetBrains
Build A Cross-Platform App
From idea to app — faster than ever, on every platform.
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
Build A Cross-Platform
App
From idea to app — faster than ever, on every platform
Wout Werkman
Developer
 If you want to learn how to build smarter,
cross-platform apps — join this challenge.
Why Join
—
● See how to reuse code between
 platforms (mobile/web/desktop)
● Practice architectures with shared
 businesses logic
● Get hands-on experience with a
 technology used by top companies
What do we expect?
—
● A working cross-platform app
● Clean shared logic
● Creative use of KMP features
What will you learn?
—
● To structure shared logic between mobile
 platforms
● Simplify your UI work with Compose
 Multiplatform
● How to think about code sharing in
 real-world apps
Good luck, have fun …
```

---

## Track 7: Logitech

- Sponsor: Logitech
- Title on page: "Make the World More Tangible: Build Links Between Devices and the Power of the Web, AI and Services."
- URL: https://hack.tum.de/challenges/ (anchor: Logitech)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_logitech_challenge.pdf.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
Logitech
Make the World More Tangible: Build Links Between Devices and the Power of the Web, AI and Services.
This challenge focuses on creating seamless integration between the physical world (Logitech peripheral devices) and the rapidly evolving digital world of web services and AI assistants. Insights show that users frequently use AI but struggle to make it a habit, and they desire to automate tedious tasks due to having more work to do in less time.
Goal Make interactions more tangible between humans and services to alleviate cognitive overload and make experiences more immersive and enjoyable.
Expected result Develop solutions that trigger intelligent actions or streamline complex workflows using AI or web services, resulting in heightened awareness, improved security, or an effortless workflow.
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
hackaTUM x Logi Challenge
Make the World More Tangible
Build Links Between Devices and
the Power Web, AI and Services.
Why:
we want to Alleviate
Cognitive Overload
This challenge focuses on creating
seamless integration between the
physical world and the rapidly
evolving digital world of web
services and AI assistants.
Why:
Challenges we see
Insights show that users frequently use AI but struggle to
make it a habit, and they desire to automate tedious tasks
due to having more work to do in less time
CONTROL
Too many tools, apps, AI - “Tab overload”
SPEED
typing, copying, and pasting, which feels like the "90s".
FOCUS
Endless context switching generates loss of focus and
flow
How:
Make the link
between Devices and
Web more tangible
What if it could be as simple as
pressing a button ?
What:
use our Actions SDK
to build a Plugin
Develop a plugin that trigger intelligent
actions or streamline complex workflows
using AI or web services, resulting in
heightened awareness, improved security,
or an effortless workflows.
 MX Master 4
Supported Devices
 Actions Ring
You will be able to play with these devices
(and more). Come and Talk to us and also MX creative
use your imagination. console
 MX Keys
 MX Brio
You have ideas ?
Come and join the logitech session and
learn more about what can be done…
```

---

## Track 8: Optiver

- Sponsor: Optiver
- Title on page: "Dual Listing & News Feed Processing: Twice the Trade"
- URL: https://hack.tum.de/challenges/ (anchor: Optiver)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_optiver_challenge.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
Optiver
Dual Listing & News Feed Processing: Twice the Trade
Join Optiver’s challenge to harness the power of AI in trading and master the intricacies of dual-listing trading. Through the analysis of simulated social media messages and real-time competition on Optibook, you’ll explore AI’s potential to predict stock movements, enhance market efficiency, and capitalize on temporary price discrepancies between dual-listed stocks (stocks traded in two different exchanges) Note: We don’t look at PnL (profit & loss) alone to decide the winner, but it is obviously a factor. The challenge is a very realistic but simplified version of our core business at Optiver. By participating, you’ll discover how trading really works, and you’ll walk away with a greater understanding of life at a trading company and the ability to build your own Python trading algorithm. If you don’t know anything about trading, don’t worry! Then you fall exactly into our target audience. In our challenge presentation sessions at HTB on November 1st, we explain the basics of finance and trading, and of course we are here to help. So please do come ask us! We are here all weekend only for you, to answer your questions and help you along the way.
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
 Dual Listing & News Feed Processing
 Twice the Trade
HackaTUM 2025
 Andrea Parmeggiani
 • Based in Amsterdan
 • Studied at TUM, master in Mathematics
 • Has been working at Optiver full-time for 2 years
 • Won Optiver’s HackaTUM 2 years ago
 • Quantitative Researcher focusing on semi systematic
 strategies in the equity option space
HackaTUM 2025
 What do we do at Optiver?
 • We are very good at establishing a fair price for a
 range of financial products
 • We then provide prices at which market participants
 can buy or sell these products
HackaTUM 2025
4
5
 6
Source: Bloomberg
 Our challenge this weekend
 • Become a market maker for the next 48 hours
 • Trade algorithmically using our simulated exchange
 • Live results on how your team is doing
HackaTUM 2025
IChack 2023
 Some more details
 • Analyse sentiment of simulated social media
 messages
 • Capitalize on stock moves following
 headlines and social media messages
 • Identify arbitrage opportunities on dual-listed
 stocks
 • Compete against other teams
HackaTUM 2025
 Sounds interesting?
 Come to our workshop to get an in-depth explanation of the
 challenge !
HackaTUM 2025
```

---

## Track 9: SAP

- Sponsor: SAP
- Title on page: "Build anything you can imagine"
- URL: https://hack.tum.de/challenges/ (anchor: SAP)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_sap_challenge.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
SAP
Build anything you can imagine
Join the SAP challenge for hackaTUM 2025 and build anything you can imagine— automation, visualization, AI-powered assistants, DevTools, or workflow magic. The only rule: put SAP Build Process Automation at the heart of your solution, whether you extend it or build on top of it. Supercharge your project with AI for reasoning, summarization, or even agentic flows. The goal is simple: experiment, explore, and be wildly creative.
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
 SAP Build
 Anything Challenge
hackaTUM x SAP
November 21, 2025
Non-Business
What does SAP?
 Every company has its own The
 differentiation
 requirements, its own way of Unique processes,
 running things – its own applications,
 identity. secret recipes
SAP’s standard software SAP standard
helps companies to run Recruit to Retire
Enterprise Resource Lead to Cash
Planning end to end. Source to Pay
 Design to Operate
Non-Business 2
Non-Business 3
Non-Business 4
 SAP Build
 A turnkey, unified environment for AI-driven
 application development and process automation
 Low-code | Pro-code | Generative AI | AI agents
Non-Business 5
SAP Build
giving superpower to anyone who wants to create something
 SAP Build
 Generative AI
 Prebuilt content
 Low-code + Pro-code AI agents and Joule
 application development technology skills
 Development
 Runtime on SAP Business models
 Technology Platform Low-code agents Workflows and automations
 SAP Cloud Application
 Programming Model
 Integrations to SAP ERP ABAP Cloud development Digital workspaces
 and SAP SaaS solutions
 SAPUI5 and SAP Fiori
 Mobile
 Templates
Non-Business 6
Build Anything Challenge
Non-Business 7
Your challenge - Build Anything!
The key is creativity and intelligent automation
 Smart Process Your idea
 Analyzer
 Conversational Calendar Conflict
 Smart Home Task Resolver
 Orchestrator
 Houseplant Challenge of a
 Care Automation hackaTUM X
Non-Business Sponsor 8
Develop anything you want based on SAP Build
Experiment, explore, be creative, tell a story while we support you with
 Development Automation Intelligence Live Support
 SAP Build Code SAP Build SAP AI Core SAP
 SAP Build Apps Process Automation SAP Document AI Development
 Cloud Foundry Consultants*
 Runtime
 The challenge is open to everyone:
 pro engineers, curious beginners, and even vibe coders
 *Here for you almost 16/3 — powered by caffeine!
Non-Business 9
 Your challenge starts here
 Room 00.13.009A
Detailed Information at
Slot 1: 8:15 pm – 8:45 pm
Slot 2: 8:45 pm – 9:15 pm
© 2025 SAP SE or an SAP affiliate company. All rights reserved. See Legal Notice on www.sap.com/legal-notic e for use terms, disclaimers, disclosures, or restrictions related to this material.
```

---

## Track 10: Siemens

- Sponsor: Siemens
- Title on page: "Container Siege: Capture & Secure"
- URL: https://hack.tum.de/challenges/ (anchor: Siemens)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_siemens_challenge.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
Siemens
Container Siege: Capture & Secure
Modern enterprises rely heavily on containerized environments, often deployed across complex, distributed cloud infrastructures. Misconfigurations and other security issues in these environments can create critical security gaps, exposing systems to attacks. This challenge invites participants to detect and analyze security issues in containerized environments and design a scalable solution to address them. The goal is to develop a tool (proof-of-concept) that can identify the security issues, provide actionable remediation steps, and improve resilience across large, diverse environments. A Capture-the-Flag (CTF) side quest will give participants the chance to test their offensive skills. In this challenge, Participants will experience both perspectives: Red Team (attacker) to uncover weaknesses and Blue Team (defender) to secure them.
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
HackaTUM
Container Siege:
Capture & Secure
 Our purpose has guided us
 for more than 175 years:
 We create technology
 to transform the everyday,
 for everyone.
Unrestricted | © Siemens 2025 | Cybersecurity
Siemens: ONE Tech Company
Operating worldwide:
Together with customers, partners
and around 320.000 employees
in more than 190 countries in
various business & expert areas.
Unrestricted | © Siemens 2025 | Cybersecurity
Siemens: ONE Cybersecurity
This translates to:
Lots of assets, software, servers,
clients, vast networks & diverse
products to attract threat actors
with more than 100.000 attack
attempts yearly.
Unrestricted | © Siemens 2025 | Cybersecurity
 Last year…
 you solved our
 security incident!
Unrestricted | © Siemens 2025 | Cybersecurity
How to prevent incidents?
➢ preventive measures
➢ detect and fix security issues
➢ be faster than attackers
 Unrestricted | © Siemens 2025 | Cybersecurity
Our Challenge
You will get access to a containerized environment.
Develop a tool, which:
 Detects security Suggests or applies Scales across diverse,
 issues remediations distributed environments
 Unrestricted | © Siemens 2025 | Cybersecurity
Our Challenge
You will get access to a containerized environment.
Develop a tool, which:
 Detects security Suggests or applies Scales across diverse,
 issues remediations distributed environments
 Yes, it´s a
 CTF!
 Unrestricted | © Siemens 2025 | Cybersecurity
 Join our challenge:
 Dive into Containerization &
 Cybersecurity
 Be creative - think like an
 Attacker and a Defender
 Present your ideas to Siemens’
 Cybersecurity Leaders
Unrestricted | © Siemens 2025 | Cybersecurity
 Let’s Hack for Security!
 Be creative, think like attackers & defenders!
 See more details in room 00.08.059
Unrestricted | © Siemens 2025 | Cybersecurity
```

---

## Track 11: SIXT

- Sponsor: SIXT
- Title on page: "Digital Rent"
- URL: https://hack.tum.de/challenges/ (anchor: SIXT)
- Slides (2025 PDF): https://hack.tum.de/wp-content/uploads/2025/11/hackaTUM2025_sixt_challenge.pdf
- Year: 2025 (page and deck carry no 2026 label). Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN). See the 2025 deck below.

**Challenges page block, 2025 content (verbatim):**

```text
SIXT
Digital Rent
Sixt is accelerating the digitalization of its core rental product. While our booking flow has been fully digital for decades, the checkout and counter experience—historically delivered by rental sales agents—remains the most impactful part of the customer journey. The central challenge is upselling: matching the effectiveness, personalization, and situational nuance of in-person agents in a seamless digital flow.
Your task is to design and prototype an outstanding digital upsell experience that rivals the counter. Focus on core revenue-drivers such as vehicle upgrades, protection products, and optional add-ons. Leverage the latest possibilities of generative AI to deliver personalized recommendations, contextual sales guidance, dynamic storytelling, or entirely new interaction patterns that a human agent could never scale. The goal is to redefine how customers discover value—intuitively, transparently, and with delight—before they start their journey with Sixt.
Slides
```

**Slides PDF text, 2025 (pdftotext -layout, spaces squeezed; full text):**

```text
SIXT CHALLENGE
 DIGITAL RENT
 HACKATUM X, NOVEMBER 2025
SIXT.DE
 PRESENTATION TITLE | MONTH 20XX
 1999
 2
 CHECKOUT PROCESS
 01 02 03 04
 FINDING YOUR DATA ENRICHMENT DRIVER LICENSE VEHICLE SELECTION /
 RESERVATOIN VALIDATION UPSELL
 05 06 07 08
PROTECTION UPSELL ADD-ONS UPSELL PAYMENT KEY HANDOVER +
 DIRECTIONS
PRESENTATION TITLE | MONTH 20XX 4
 RENTAL SALES AGENTS
 OUR TRUE FRONTLINE HEROS
PRESENTATION TITLE | MONTH 20XX 7
 CHECKOUT PROCESS
 01 02 03 04
 FINDING YOUR DATA ENRICHMENT DRIVER LICENSE VEHICLE SELECTION /
 RESERVATION VALIDATION UPSELL
 05 06 07 08
PROTECTION UPSELL ADD-ONS UPSELL PAYMENT KEY HANDOVER +
 DIRECTIONS
PRESENTATION TITLE | MONTH 20XX 11
 CHECKOUT PROCESS
 04
 VEHICLE SELECTION /
 UPSELL
 05 06
PROTECTION UPSELL ADD-ONS UPSELL
PRESENTATION TITLE | MONTH 20XX 12
 BUILD A FULLY DIGITAL
 SALES EXPERIENCE
 ON PAR WITH RENTAL SALES AGENT
PRESENTATION TITLE | MONTH 20XX 13
WE CAN’T WAIT TO SEE
 WHAT YOU BUILD
```

---

## Track 12: Wild Track (not a partner track)

- Year: 2025 content (no 2026 label on the page).
- Title on page: "Time to Get Creative"
- URL: https://hack.tum.de/challenges/ (anchor: Wild Track). No slides PDF.
- Prizes, tech requirements, judging criteria, mentors/contacts: not published (UNKNOWN).

**Challenges page block, 2025 content (verbatim):**

```text
Wild Track
Time to Get Creative
Do you have an amazing idea, but it just doesn’t fit right in any of the sponsor challenges? Then the wild track is for you! Show us your best and brightest ideas. In the wild track, anything goes. We are look forward to see what you got for us!
```

---

## Workshops (https://hack.tum.de/workshops/), 2025 content, verbatim

```text
Workshops
Huawei
Getting Started with HarmonyOS NEXT / OpenHarmony / Oniro Wearable Apps
Before you dive into our challenge, our hands-on session will make you familiar with how to build apps for smartwatches running HarmonyOS NEXT / OpenHarmony / Oniro.
In this workshop, you will learn:
Tooling & setupHow to install the required programming tools, create a project, and run it on the target device or emulator.
Programming basics with the OpenHarmony SDKHow to work with ArkTS (a TypeScript-based language) and ArkUI (UI framework), including project structure and core programming concepts.
Designing for the wristHow to design interfaces for wearable devices, including gesture interactions, limited screen space workflows, and integration with sensors such as GPS, motion, and heart-rate.
Where to go nextHow to continue learning through documentation, codelabs, video tutorials, and open-source examples.
By the end of the workshop, you’ll have a running sample app and all the knowledge you need to start building your own AI-powered smartwatch experience for the hackathon.
QNX
Intro to QNX: Foundational Software for Mission Critical Systems
Come learn about the QNX real-time operating system widely embedded in mission critical systems from cars to rail systems to medical robots! This workshop will present features of QNX like its microkernel design and low-latency, real-time scheduling. This should clarify why all 10 of the top 10 automakers use QNX somewhere in their cars! It will also show how you can get started building with QNX on a Raspberry Pi 4 or 5 for free any time with QNX Everywhere.
```

## Rules, judging, submission, agenda (verbatim from hack.tum.de)

Judging criteria and submission requirements: **not published** on the 2025 challenges page, the workshops page, the FAQ or the homepage
(UNKNOWN). The FAQ page's only related lines are the ones quoted below.

**FAQ page (https://hack.tum.de/faq/), verbatim, status 200. Labeled 2026 (the only page that says so):**

```text
When will hackaTUM take place?
hackaTUM 2026 will take place on November 27-29 on-site in Garching (near Munich).
What is the topic of the hackathon?
There is no overall theme of hackaTUM. There will be 11 different tracks (challenges) on different topics provided by the partners of the event. Among these 11 challenges, participants will be able to choose which challenge they want to work on.
Are there participation fees?
There are no participation fees.
Who can attend?
hackaTUM is open for everyone. You do not need to be a TUM student or a student at all to participate.
How can I apply for the event?
You can apply for the event via our application form starting in october. Please note that everyone has to apply individually, even if you already have formed a team.
Do I need to have a team in advance?
You do not need to have a team in advance. There will be a possibility to build a team on the first day of the event.
What should I bring to the event?
Your laptop, charger, optionally sleeping bag/mat, and a lot of energy!
Do you provide accommodation?
We do not provide accommodation, but there will be sleeping rooms at the venue, where you can sleep in/on your sleeping bags/mats.
What size can the team be?
A team must have between 2 and 4 members.
How do we register as a team?
Teams will be registered during the event, the details will be communicated during the opening ceremony on Friday.
When will the challenges be announced?
The challenges will be announced during the opening ceremony on Friday.
What is the language of the event?
The language of the event is English.
When will I know if my application has been accepted?
You will get a notification latest on November 14, 2025.
Will there be food?
There will be plenty of free food and drinks during the event!
Do you provide travel reimbursements?
Unfortunately, we cannot provide travel reimbursements.
```

Year notes: "hackaTUM 2026 will take place on November 27-29" is labeled 2026. "notification latest on November 14, 2025"
is a 2025 date carried over.

**Homepage agenda (https://hack.tum.de/), verbatim. Labeled "hackaTUM 2025", so possibly carried over:**

```text
Friday
15:00 - 17:00 - Check-in
17:00 - 18:30 - Opening Ceremony
18:45 - 20:00 - Dinner & Networking
20:15 - 21:15 - Challenge Presentations
21:15 - Team Building & More
Saturday
10:00 - Project Registration Deadline
10:30 - 11:30 - Workshop (Jane Street)
14:00 - 15:00 - Workshop (CHECK24)
15:30 - 16:30 - Slideshow Karaoke
17:00 - 18:00 - (To be announced)
20:00 - 21:00 - Pub Quiz
Sunday
10:00 - Project Submission Deadline
10:15 - 12:30 - Project Pitches
14:00 - 16:30 - Final Pitches & Awards Ceremony
```

Homepage text: "27-29 November 2026", "Amazing things in the works…", "Applications closed!". The homepage's "2026 Sponsors"
section has logos only, with no text (UNKNOWN which sponsors; the 11 tracks above are the partners the challenges page
lists).

## Sources
- https://hack.tum.de/challenges/ (Playwright dump, status 200)
- https://hack.tum.de/ (Playwright dump, status 200)
- https://hack.tum.de/faq/ (Playwright dump, status 200)
- https://hack.tum.de/workshops/ (Playwright dump, status 200)
- 2025 slide PDFs, all under https://hack.tum.de/wp-content/uploads/2025/11/:
  hackaTUM2025_huawei_challenge.pdf, hackaTUM2025_reply_challenge.pdf.pdf, hackaTUM2025_city_of_munich_challenge.pdf,
  hackaTUM2025_imc_challenge.pdf.pdf, hackaTUM2025_interhyp_challenge.pdf, hackaTUM2025_jetbrains_challenge.pdf,
  hackaTUM2025_logitech_challenge.pdf.pdf, hackaTUM2025_optiver_challenge.pdf, hackaTUM2025_sap_challenge.pdf,
  hackaTUM2025_siemens_challenge.pdf, hackaTUM2025_sixt_challenge.pdf

## Open questions / could not verify
- The 2026 briefs are not published. The organisers say they are revealed at the Friday opening ceremony (FAQ), so the 2025 pages and decks are the only preview.
- No prizes, judging criteria, tech stack, device list, mentor names or submission rules for 2026 are on any public
  page checked. Ask the organisers or wait for the Friday opening ceremony.
- Is the Huawei 2026 track hardware the same (12 Watch 5 devices, first come first served)? Unknown.
- The page's "See challenges before the event" video is a placeholder-looking link. Not verified as a real source.
- No 2026 slide PDF was found; no `2026/` upload path was checked.
- Workshops: the 2025 pages give no schedule, room or date for the workshops (UNKNOWN for 2026).
