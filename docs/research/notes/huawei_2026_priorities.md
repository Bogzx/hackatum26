# Huawei's 2026 priorities: what to line a hackaTUM pitch up with

Compiled 2026-11-27. VERIFIED = the linked source says so (vendor numbers are Huawei's own claims). "Snippet" = seen only
in a search result, page not opened. INFERRED = my reasoning. UNKNOWN = not found.
Setup how-tos, the Munich Research Center and past challenges are covered in other notes.

## Key findings
1. Huawei's 2026 headline is **agents**. HDC (12 June): "HarmonyOS enters the Agent era". Connect (17-19 Sept): "Advancing the Agentic World".
2. HarmonyOS side: **HarmonyOS 7** developer beta, **Intelligent Agent Framework 2.0 (HMAF)** with "intent as a service", apps becoming agent- and Skill-based, 20+ system AI capabilities including GUI control, **Xiaoyi** assistant (Celia in English) [S1].
3. Cloud side: **AgentArts** (commercial) + **openJiuwen** (open source, Python), 5,000+ general MCP assets, **Agentic MaaS**. AgentArts goes on sale outside China only on **30 Dec 2026**, so a team can use openJiuwen now, not AgentArts [S3].
4. openJiuwen is the easiest Huawei tech for a Python team: `pip install -U openjiuwen`, Python >=3.11,<3.14, release 0.1.21 dated 2026-11-20 [S8, S9].
5. **DevEco Code** (HDC 2026) is Huawei's coding agent for HarmonyOS, built on OpenCode, with MCP/Skill/Plugin support [S6]. Huawei Cloud MaaS docs list Claude Code and OpenCode as compatible tools [S10].
6. Silicon: Ascend 960DT Q1 2027, 960PR Q3 2027, 970 in 2028, 980 in 2029; Ascend is an official PyTorch backend; CANN is open source; works with vLLM, veRL, Triton [S2].
7. Pangu: openPangu 2.0 (June-July), then 2.0 pulled from Huawei Cloud MaaS (offline 30 Nov); **2.1-Pro** seen only in Xiaoyi Work, no published specs (5 Nov) [S12]. Don't build a demo on openPangu-2.0 via MaaS.
8. **HarmonyOS is still China-only on phones.** Global pilots were announced (Aug 2026) with no countries or dates [S13]. A Europe pitch should not claim European users have HarmonyOS today.
9. Europe message (Florence, 15 Oct): "In Europe, for Europe", "Intelligent & Green Europe", 5,000+ partners, SCALE partner framework [S4].
10. Germany is politically sensitive: Huawei/ZTE must be out of 5G core networks by end-2026; EU high-risk-vendor rules are proposed [S14]. Keep the pitch technical.
11. Munich recruiting hook: Munich Tech Arena 2026 (EUR 18,000 pool, internships, PhD/Master's thesis, jury pitch) [S7].
12. INFERRED winning shape: an on-device or cross-device agent with explicit skills/MCP tools, privacy and efficiency numbers, a human checkpoint, and a stated path to HarmonyOS/openJiuwen/Ascend. The actual challenge text overrides all of this.

## 1. HarmonyOS and agents (HDC 2026, 12 June, Dongguan)

### Takeaway
The OS is being repositioned as an "Agent OS": apps expose abilities as intents and skills that a system agent (Xiaoyi/Celia) orchestrates across devices.

### Cited Findings
- HarmonyOS 7 developer beta launched 12 June 2026. Five headline releases: HarmonyOS 7, HarmonyOS intelligence moving to an agent architecture, Agent Framework 2.0, first HarmonyOS Spatial Computing, openPangu 2.0. VERIFIED [S1].
- Agent Framework 2.0: "intent as a service", complex-task success rate raised to over 90% (Huawei figure), more flexible integration, 20+ system-level AI capabilities, GUI control opened to developers for the first time. The OS pushes apps to become intelligent, agentic and Skill-based, with device and cloud models combined. VERIFIED [S1].
- Xiaoyi uses 200+ kinds of system sensing data plus long memory and context understanding, positioned as a "private AI assistant". VERIFIED [S1].
- Scale: 66M+ HarmonyOS 6 devices, 11M+ registered developers, 400k+ apps and services, 23,000+ partners using 100+ features (e.g. tap-to-share, Live View). OpenHarmony: 100+ commercial releases, 13,000 contributors. VERIFIED [S1].
- Also: HarmonyOS Shield security (device-cloud AI privacy certification, six anti-fraud features), Ark Engine (claimed performance gains), "Galaxy Interconnect" cross-device/cross-ecosystem links. VERIFIED [S1].
- DevEco Code: writes code, builds, runs on emulator/device, reads docs, runtime debugging, ArkTS fixes; extends OpenCode and keeps Provider/MCP/Skill/Plugin; tools include build_project, start_app, hdc_log, verify_ui, check_ets_files, arkts_knowledge_search (13 June). VERIFIED [S6].
- Connect (17 Sept): HarmonyOS "as an Agent OS" will be redefined from the ground up (architecture, operation, interaction logic) for human-agent collaboration; Celia is the system agent; four on-device compute platforms planned: AI phones, AI PCs, vehicles, homes; "distributed swarm intelligence". On-device phone models went from 3B parameters (2024) to 30B. VERIFIED [S2].
- HarmonyOS PC: a first HarmonyOS desktop (HM650) was shown at Connect 2026. Snippet [S15].
- Xiaoyi Work: office/coding/creative agent on HarmonyOS phones, tablets, PCs plus a Windows client; goal -> steps -> tool calls, user reviews key checkpoints; phone can monitor a PC task; built with the openJiuwen community (per InfoQ China, via Pandaily); paid beta (5 Nov). VERIFIED [S12].
- Distribution outside China: at the HarmonyOS Ecosystem Conference 2026, Xu Zhijun said pilots in select countries come first; no date; release currently limited to China (31 Aug). VERIFIED (trade press) [S13].

### Inferences (36-hour showcase)
- Build a small ArkTS app (or an emulator demo) that exposes 2-3 intents/skills, with one agent chaining them: "intent as a service" made visible.
- Cross-device handoff (phone starts, PC/tablet continues, user approves a step) mirrors Huawei's own Xiaoyi Work story.
- No HarmonyOS device or SDK access: expose the same skills as MCP servers, orchestrate with openJiuwen, and show the mapping to HMAF intents on one slide. Say plainly that it is not running on HarmonyOS.
- Report a measured task success rate on a fixed test set; Huawei advertises ">90%", so a number lands better than an adjective.

### Gaps
- HMAF 2.0 API names, A2A support, and which HMAF features work in an international developer account: not found.
- Consumer release date of HarmonyOS 7: announced for autumn; actual date not confirmed from a primary source.

## 2. Huawei Cloud agent stack (HDC June; Connect 18 Sept)

### Takeaway
"Agentic cloud": open models as a token service plus an agent platform sold commercially (AgentArts) and open-sourced (openJiuwen).

### Cited Findings
- AgentArts serves 100+ enterprises; with openJiuwen it opens 5,000+ general and 1,000+ industry MCP assets; openJiuwen: 50,000+ stars, 3.29M downloads (vendor figures). AgentArts commercially available outside China 30 Dec. VERIFIED [S3].
- "Agentic Infra" themes: token efficiency, enhanced memory, unified general+AI scheduling, secure autonomy; Context Memory Storage for long-running agents; AI Cluster Service outside China 30 Nov. VERIFIED [S3].
- Agentic MaaS: one-click calls to third-party SOTA models, no deployment (MiniMax demoed). VERIFIED [S3].
- Industry AI Foundry zones: Smart Healthcare, Embodied AI, AI4Science, Smart Manufacturing, Smart Finance, plus new Smart Government and AI Hardware (AI glasses, toys, recording cards; 110+ scenario skills). VERIFIED [S3].
- Finance: Fintelligent AI Solution, "Own Your AI, Own Your Intelligence", with an Agent Factory built on openJiuwen (multi-agent collaboration, long-running stability) (18 Sept). VERIFIED [S5].
- openJiuwen Core: Python agent runtime, workflow orchestration, tool calling, interrupt/resume with checkpoints, prompt optimisation, observability; ships WorkflowAgent examples; takes your own API base/key/model. VERIFIED [S8]. Latest PyPI 0.1.21, uploaded 2026-11-20 [S9].
- MaaS docs (updated 26 Oct): GLM and DeepSeek families; compatible with CodeArts Agent, Claude Code, OpenClaw, OpenCode, Cherry Studio. VERIFIED [S10].
- MaaS international expansion 13 April: Singapore, Thailand, Indonesia, Brazil, Mexico, Saudi Arabia, UAE, South Africa, Türkiye. No EU country listed. VERIFIED [S11]. Search snippets say current GLM/DeepSeek models are served from CN-Hong Kong, base URL `https://api-ap-southeast-1.modelarts-maas.com/v1` (snippet, check in console) [S16].

### Inferences
- Showcase: an openJiuwen multi-agent workflow with MCP tools, a checkpoint/resume moment (kill it mid-task, resume) and a trace view. Use whatever model endpoint the sponsor provides; keep the provider swappable ("own your AI").
- Time risk: openJiuwen is 0.x and its import paths include `legacy`; smoke-test the quickstart in hour 1.
- Hong Kong-hosted inference is a bad story for a German privacy pitch; ask the booth what endpoint/credits they give, and offer a local-model fallback.

### Gaps
- EU-region MaaS availability, pricing and hackathon credits: UNKNOWN.

## 3. Models, silicon and open source

### Takeaway
Huawei wants to show a self-reliant stack (Ascend, CANN, openPangu, openEuler) that is open to mainstream frameworks, plus on-device AI.

### Cited Findings
- Ascend roadmap: 960DT Q1 2027, 960PR Q3 2027, yearly cadence, 970 (2028), 980 (2029). Atlas 960E SuperPoD: 4,096 NPUs, 8 EFLOPS FP8, near-packaged optics saving 550+ kW; SuperCluster up to 1M NPUs (17 Sept). VERIFIED [S2].
- Ascend supports 90+ third-party projects including PyTorch (official accelerator backend), Triton, vLLM, veRL; CANN is community open source, 61% external developers, 5,200+ monthly active; 40+ models pre-trained on Ascend. Kunpeng: 4.16M developers; openEuler: 20M+ installs. VERIFIED [S2].
- Connect computing keynote: open-sourced agent tools for Ascend (CANNBot operator generation, Model Agent, MindStudio Agent, Solution Agent). Snippet [S17].
- openPangu 2.0: Pro ~505B total, Flash ~92B total / 6B active, 512K context; Flash weights 30 June, Pro 31 July; training code followed. Snippet [S18]. Pro active parameters conflict: search coverage says 18B, Pandaily says "180 billion" (likely a translation error of 180亿 = 18B, INFERRED).
- Huawei Cloud announced on 1 Nov that openPangu-2.0 Flash/Pro stop selling 6 Nov and go offline 30 Nov; 2.1-Pro appeared in Xiaoyi Work, unreleased, no specs. VERIFIED [S12].
- Kirin + Ascend for on-device compute; Pangu and third-party models together on device. VERIFIED [S2].
- Cangjie: open-sourced 30 July 2025, has an embedded agent DSL (background, no 2026 event news found). Snippet [S19].

### Inferences
- Showcase for an AI team: run an open model with vLLM and state "same serving path targets Ascend"; only claim Ascend if it actually ran on an NPU.
- On-device angle: a small local model handles private data, a cloud model handles hard steps, with latency, tokens and cost shown. This matches "device-cloud synergy" and the token-efficiency theme.
- Cangjie only if the challenge asks for it; learning cost is too high for 36 h.

### Gaps
- No 2026 MindSpore announcement found. No new openEuler release news collected. Ascend access for hackathon teams: UNKNOWN.

## 4. Europe: developer programmes and news that could shape a Munich challenge

### Takeaway
Europe messaging is partners, digital plus green transition; the developer hook visible in Munich is research recruiting. No consumer-HarmonyOS push in Europe yet.

### Cited Findings
- Huawei Connect Europe, Florence, 15 Oct: "Advancing Intelligent & Green Europe"; "in Europe, for Europe"; 5,000+ partners; SCALE framework (scenario solutions, co-innovation, marketing, local service, quality, collaboration). VERIFIED [S4].
- Munich Tech Arena 2026: Media Technology topic (extracting ear/pinna landmarks for personalised spatial audio), teams of 3-6, EU/UK students, submissions 4 May-15 Sept, finalists pitch to a Huawei jury Oct-Nov (date TBC on the page); EUR 6,000 / 2x3,000 / 3x2,000; six teams get internship, PhD, thesis and China visit opportunities; jobs link: huaweiresearchcentergermanyaustria.teamtailor.com. VERIFIED [S7].
- Consumer launch "Chase the Wild" in Munich, Sept 2026 (watches incl. WATCH D3 with CE-MDR medical certification, tablets, phones). Snippet [S20].
- Germany: all critical Huawei/ZTE parts out of 5G core by 31 Dec 2026, management-system functions by end-2029; Huawei ~60% of German radio access; EU Cybersecurity Act proposal (Jan 2026) would phase out high-risk suppliers, committee vote ~Feb 2027 (article 12 Nov). VERIFIED (secondary) [S14].
- Huawei Cloud has a separate Europe site, https://www.huaweicloud.com/eu/ (banner on [S10]). VERIFIED that it is linked; its model offering was not checked.

### Inferences
- Green/efficiency numbers (energy, tokens, bandwidth saved) fit both the Florence theme and the SuperPoD power story.
- Safe challenge guesses, from strategy only: agent on HarmonyOS/cross-device; on-device AI; media/audio/imaging research problem (Munich lab style); efficient inference; industry agent (health, manufacturing, finance). These are guesses, not a leaked topic.
- Avoid 5G-infrastructure or surveillance themes and any geopolitics in the pitch. Stress on-device privacy and user control.
- Treat the jury as potential hirers: show measured, reproducible engineering.

### Gaps
- No 2026 Huawei Developer Groups chapter in Germany or Europe-wide student developer programme found.
- Automotive (Qiankun/HIMA) in Europe 2026, Wi-Fi 7/5.5G campus launches, Munich data-centre or sustainability news: nothing usable found.

## Sources
- [S1] Huawei, HarmonyOS 7 beta (Chinese), 2026-06-12: https://www.huawei.com/cn/news/2026/6/harmonyos7-hdc
- [S2] Huawei, David Wang keynote, 2026-09-17: https://www.huawei.com/en/news/2026/9/hc-wang-keynote
- [S3] Huawei Cloud at Connect, 2026-09-18: https://www.huawei.com/en/news/2026/9/hc-agentic-infra-industry-ai
- [S4] Huawei Connect Europe, 2026-10-15: https://www.huawei.com/en/news/2026/10/huaweiconnect-europe
- [S5] Huawei Fintelligent, 2026-09-18: https://www.huawei.com/en/news/2026/9/hc-agenticai-openjiuwen-fab2
- [S6] IT Home, DevEco Code, 2026-06-13: https://www.ithome.com/0/963/943.htm
- [S7] Munich Tech Arena 2026: https://huawei.agorize.com/en/challenges/2026-munich-tech-arena
- [S8] openJiuwen agent-core README: https://raw.githubusercontent.com/openJiuwen-ai/agent-core/develop/README.md
- [S9] PyPI: https://pypi.org/project/openjiuwen/
- [S10] Huawei Cloud MaaS overview, updated 2026-10-26: https://support.huaweicloud.com/intl/en-us/productdesc-maas/productdesc_maas_0002.html
- [S11] MaaS in 9 more countries, 2026-04-10: https://www.huaweicloud.com/intl/en-us/news/20260410163301123.html
- [S12] Pandaily, Xiaoyi Work / openPangu-2.1-Pro, 2026-11-05: https://pandaily.com/huawei-xiaoyi-work-openpangu-2-1-pro-harmonyos-task-enhancement-agent
- [S13] Android Headlines, HarmonyOS global pilots, 2026-08-31: https://www.androidheadlines.com/2026/08/huawei-take-harmonyos-global-pilot-markets.html
- [S14] Technology.org, 2026-11-12: https://www.technology.org/2026/11/12/huawei-germany-5g-core-deadline-eu-cybersecurity-act/
- [S15] Huawei Central, HarmonyOS desktop at Connect: https://www.huaweicentral.com/first-harmonyos-desktop-pc-appears-at-2026-huawei-connect-event/
- [S16] MaaS API docs: https://support.huaweicloud.com/intl/en-us/model-call-maas/model-call-021.html
- [S17] StorageNewsletter, computing at Connect: https://www.storagenewsletter.com/2026/09/25/huawei-connect-2026-huawei-advances-agentic-computing-on-multiple-dimensions-for-superpods-and-superclusters/
- [S18] openPangu 2.0 coverage: https://www.opensourceforu.com/2026/08/huawei-open-sources-505b-openpangu-ai-drops-weights-and-code/ and https://www.huawei.com/cn/news/2026/9/open-pangu
- [S19] Cangjie: https://en.wikipedia.org/wiki/Cangjie_(programming_language)
- [S20] Developing Telecoms, Munich launch: https://developingtelecoms.com/telecom-business/vendor-news/20780-huawei-unveils-next-gen-flagship-products-at-chase-the-wild-global-innovative-product-launch-event-in-munich.html

## Open questions / could not verify
- What the hackaTUM 2026 Huawei challenge actually is, and which Huawei tech (if any) it requires.
- Ask at the booth: HarmonyOS devices/emulator access for non-China accounts, HMAF availability, cloud credits and endpoint region, Ascend access.
- Whether the Munich Tech Arena 2026 ceremony has happened and who won.
- HMAF 2.0 technical docs, A2A support, MindSpore news, European student programmes, automotive and Wi-Fi news.
- S15-S20 were read only as search snippets.
