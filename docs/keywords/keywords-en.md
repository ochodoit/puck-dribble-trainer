# English keyword research — USA and Canada (puck-trainer.com /en/columns/)

Research date: 2026-12-04. Researcher: site team (desk research, free signals only).

## Method and how to read "relative demand"

No paid tool was used, so there are **no absolute volumes** here. Demand is relative and comes from four free signals:

1. **Search Console** (given in the brief): the site already gets impressions for "stick handling trainer game", "stick handling game", "stick handling video game", "puck handling game", "hockey stick handling game". People write "stick handling" as two words about as often as "stickhandling".
2. **Google autocomplete** (`suggestqueries.google.com`, `client=firefox`, `hl=en`, `gl=us` and `gl=ca`), pulled 2026-12-04:
   - *Suggested for the stem*: whether the phrase appears in the top 10 suggestions for its shorter stem (e.g. "stickhandling" → "stickhandling drills at home").
   - *Prefix depth (US/CA)*: the shortest prefix (tested every 2 characters from 3) at which Google already suggests the full phrase. A smaller number relative to the phrase length means the phrase dominates completions, which is a good proxy for relative popularity. Example: "off ice hockey training" is suggested after typing "off i" in Canada (5 chars) and "off ice" in the US (7). Raw data: `scratchpad/ac/depth.txt`, `ac/ac.txt`, `ac/ac2.txt`.
3. **What ranks now** (web search results pages checked on 2026-12-04).
4. **Google Trends**: the Trends API returned HTTP 429 (rate-limited) from this machine, so no Trends numbers are used. Re-check in the browser before final prioritisation.

Demand labels: **high** = suggested for a 1–2 word stem at prefix ≤ 9 chars; **medium** = suggested for its stem, prefix 11–17; **low** = only appears late (≥ 19) or only as a long-tail completion. US vs CA are scored separately; where `gl=us` and `gl=ca` returned the same list, the phrase is marked "both".

Fit with our game (Puck Dribble Trainer, free camera stickhandling game): **3** = the game directly answers the query, **2** = a strong supporting tool for the activity, **1** = adjacent topic, game is a minor mention.

## Keyword table (42 keywords)

| # | Keyword | Market | Intent | Relative demand | Evidence (autocomplete, US/CA prefix depth) | Competition seen | Fit |
|---|---|---|---|---|---|---|---|
| 1 | stick handling trainer | both | commercial | high | #1 suggestion for "stick handling" in US and CA; depth 7/7 | Retail (HockeyShot, Amazon, Bauer, SuperDeker), product reviews | 2 |
| 2 | stickhandling drills | both | informational | high | Top suggestion for "stickhandling"; depth 7/7 | USA Hockey/ADM, How To Hockey, HockeyShot blog, YouTube | 2 |
| 3 | stickhandling drills at home | both | informational | high | Suggested for "stickhandling"; depth 9 US / 7 CA | Minnesota Hockey, Bauer blog, How To Hockey PDF, YouTube, affiliate "guide" sites (pwice.com) | 3 |
| 4 | stick handling drills at home | both | informational | medium | Two-word variant; depth 17/17; spawns "stick handling exercises at home", "best stick handling drills at home" | Same as #3 | 3 |
| 5 | stickhandling drills off ice | both | informational | high | Suggested for "stickhandling"; depth 7/7 | USA Hockey PVC drill, coach blogs, YouTube | 3 |
| 6 | stickhandling drills for kids | both (stronger CA) | informational | high (CA) / medium-high (US) | depth 9 US / 7 CA | ADM practice plans, TeamSnap, HockeyShare | 3 |
| 7 | stickhandling drills for beginners | both | informational | medium | depth 15/15 | How To Hockey, YouTube | 3 |
| 8 | stick handling ball | both | commercial | high | #3 suggestion for "stick handling"; depth 9 US / 7 CA | Retail (Smart ball, Swedish wooden ball, Green Biscuit) | 1 |
| 9 | stickhandling ball drills | both | informational | medium | depth 17/17 | YouTube, retail blogs | 2 |
| 10 | stick handling game | both (stronger CA) | navigational/commercial | high (CA) / medium (US) | In top 10 for "stick handling" in both; depth 11 US / 7 CA; **GSC impressions** | App Store camera apps (Quick Hands Hockey, SuperDeker app), Steam (Hotdangle), light-up boards | 3 |
| 11 | stick handling trainer game | both | navigational/commercial | medium | depth 15 US / 17 CA; **GSC impressions** | Light-up trainers, apps | 3 |
| 12 | stick handling video game | both | navigational | medium | depth 17/17; **GSC impressions** | NHL 26 controls pages, apps | 3 |
| 13 | stick handling game for kids | both | commercial | medium | depth 17/17 | Toys, apps | 3 |
| 14 | stick handling app game / stickhandling app | both | navigational | medium | depth 17/17; "stickhandling app", "hockey stickhandling app" both suggested | App Store listings (SuperDeker, Quick Hands Hockey, Kinetrio) | 3 |
| 15 | puck handling game | both | navigational | high-medium | depth 9 US / 7 CA; **GSC impressions** | Apps, NHL video game tips | 3 |
| 16 | hockey stickhandling game | both | navigational | medium | depth 13/13; **GSC impressions** | Same as #10 | 3 |
| 17 | puck handling drills at home | both | informational | medium | Suggested for "puck handling" (US, CA) | Same as #3 | 3 |
| 18 | hockey drills at home | both | informational | medium | depth 15/15 | TeamSnap, Bauer, Hockey Canada "Active with Adam" | 2 |
| 19 | hockey drills at home for kids | both | informational | medium | depth 15/15; #2 suggestion for "hockey drills at home" | TeamSnap, Active for Life, school PE pages | 2 |
| 20 | hockey training at home (for kids) | both | informational | medium | depth 17/17 | Bauer, Stack, TrainHeroic paid programs | 2 |
| 21 | off ice hockey training | both (stronger CA) | informational/local | high | depth 7 US / **5 CA** (strongest phrase in set); "near me" and "edmonton" variants show local intent | Local facilities, Bauer, Ice Hockey Systems, Skool groups | 2 |
| 22 | off ice hockey training for kids | both (stronger CA) | informational | high (CA) / medium (US) | depth 17 US / **9 CA** | Minnesota Hockey videos, Ice Hockey Systems 6-week plan, Active for Life | 3 |
| 23 | off ice hockey training at home | both | informational | medium | depth 17/17 | Bauer, TeamSnap | 3 |
| 24 | off ice hockey training for 10 year olds | both | informational | low | Long-tail completion only | Coach blogs | 2 |
| 25 | dryland hockey training | both | informational/local | high-medium | depth 9/9; "dryland hockey tiles" is #1 for "dryland hockey" in US (commercial) | USA Hockey dryland PDFs, local gyms | 2 |
| 26 | dryland stickhandling drills | both | informational | medium | depth 11 US / 9 CA | USA Hockey, coach blogs | 3 |
| 27 | how to get better at stickhandling | both | informational | medium | depth 25/25 but it is also the only suggestion for "stickhandling for beginners", "stickhandling exercises", "stickhandling with head up" (Google's canonical phrasing) | How To Hockey, Reddit r/hockeyplayers, YouTube | 3 |
| 28 | how to stickhandle faster | both | informational | medium | #1 for "how to stickhandle" (US); depth 13/13 | YouTube, How To Hockey | 3 |
| 29 | how to stick handle with your head up | both | informational | low-medium | depth 23/23; "heads up stickhandling" depth 15/15 | HockeyShare drills, coach blogs; thin, mostly drill-database pages | 3 |
| 30 | heads up stickhandling | both | informational | medium | depth 15/15 | Same as #29 | 3 |
| 31 | hockey training aids (for kids) | both | commercial | medium | depth 11/11; "for kids" 17/17; "hockey training aids canada" suggested | Retail (HockeyShot, Amazon), listicles | 2 |
| 32 | best stickhandling trainer | both | commercial | medium | depth 11/11 | Review/affiliate sites | 2 |
| 33 | green biscuit puck | both | commercial/navigational | high-medium | depth 9/9 | Retailers, How To Hockey review | 1 |
| 34 | stickhandling tiles / dryland hockey tiles | both | commercial | medium | "dryland hockey tiles" #1 for "dryland hockey" (US); "best stickhandling tiles" suggested | Retail | 1 |
| 35 | hockey tryouts tips | both | informational | medium | depth 15/15; seasonal (spring/late summer) | Minnesota Hockey, TeamSnap, OMHA, Hockey Canada "Getting ready for evaluations" | 1 |
| 36 | what do coaches look for in hockey tryouts | both | informational | low-medium | depth 19/19 | Same as #35 | 1 |
| 37 | is spring hockey worth it | CA (also US) | informational | medium | depth 13 US / 11 CA; "spring hockey calgary" in US list shows Canadian pull | Parent blogs, Active for Life, podcasts, program sites; no official Hockey Canada page ranks | 1 |
| 38 | spring hockey tryouts | CA | navigational/local | medium | depth 11/11; "spring hockey tryouts 2027" suggested in CA only | Local program sites | 1 |
| 39 | off season hockey training | both (CA local variants) | informational | medium | depth 15/15; "calgary" and "edmonton" variants | Local trainers, PDF programs | 2 |
| 40 | summer hockey training | both | informational/local | medium | depth 15/15; "mn" (US) and "edmonton" variants | Local camps | 2 |
| 41 | usa hockey adm / adm practice plans | US | navigational | medium | depth 13/13; "adm 8u", "adm 10u", "adm drills" suggested | USA Hockey / admkids.com own the SERP | 1 |
| 42 | hockey drills for 8 year olds | both | informational | medium | depth 15 US / 19 CA | ADM 8U plans, coach sites | 2 |

## Top 10 opportunities

Ranked by (demand × fit) ÷ competition we can beat with a better page.

1. **stickhandling drills at home / stick handling drills at home** (both): high demand, fit 3; ranking pages are blogs, PDFs and videos without a clear routine, so a timed routine page can win. → Column 1.
2. **off ice hockey training for kids** (CA strongest, US medium): Canadian autocomplete puts it after 9 characters; current results are scattered (Minnesota Hockey videos, paid programs). → Column 2.
3. **stick handling game / puck handling game / stick handling trainer game** (both; GSC already shows impressions): fit 3; competitors are app listings and hardware. Best handled by the existing /en/ and /en/games/ pages plus internal links from every column. A "camera stickhandling game vs light-up trainer" comparison column is a strong next topic.
4. **how to stickhandle with your head up / heads up stickhandling** (both): medium-low demand, but the SERP is weak (drill-database stubs), and it is the skill our game trains most directly. → Column 3.
5. **off season / summer hockey training at home + is spring hockey worth it** (CA): medium demand, strong Canadian local signals, official Hockey Canada advice exists but no single page puts it into a plan. → Column 4.
6. **stickhandling drills off ice / dryland stickhandling drills** (both): high and medium demand; served by Columns 1–2 as secondary terms.
7. **how to get better at stickhandling / how to stickhandle faster** (both): Google's canonical "how to" phrasing; a dedicated "stickhandle faster" page (hand speed, Quick Hands) is a natural next column.
8. **stickhandling drills for kids / hockey drills for 8 year olds** (both): medium-high; could support an ADM-age-specific page (8U/10U).
9. **best stickhandling ball / green biscuit vs ball** (both): high commercial demand but retail-dominated; an honest "ball vs puck vs Green Biscuit for home practice" page could rank and link to the game (it tracks any contrasting ball or puck).
10. **hockey tryouts tips / what coaches look for** (both, seasonal): medium demand; Hockey Canada and Minnesota Hockey material exists; low fit, publish before spring and August evaluation windows.

## US vs Canada differences seen

- Canada pulls harder on youth/off-ice phrases: "off ice hockey training" (5 vs 7 chars), "off ice hockey training for kids" (9 vs 17), "stickhandling drills for kids" (7 vs 9), "stick handling game" (7 vs 11), "is spring hockey worth it" (11 vs 13).
- Canadian local modifiers recur (Edmonton, Calgary) in "off ice", "off season" and "summer" training suggestions; even `gl=us` lists show "spring hockey calgary".
- US-only navigational demand: "usa hockey adm", "adm practice plans", "adm 8u/10u". Canadian equivalent searches go to Hockey Canada ("hockey canada skills academy", "skills development program").
- Canada says "evaluations" as much as "tryouts" (Hockey Canada's own article is "Getting ready for evaluations"); spring hockey is a distinctly Canadian topic (non-sanctioned/sanctioned debate).

## What AI answer engines tend to cite (notes)

Caveat: ChatGPT, Perplexity and Google AI Overviews were not queried directly from this machine (no logged-in access; that is out of scope). The notes below are based on the sources that search-grounded answers surfaced in this session for the same queries, which is how those engines retrieve.

- **Governing-body pages dominate "how to / for kids" answers**: USA Hockey and admkids.com (ADM articles, PVC pipe drill, 8U parent guide), Minnesota Hockey ("The Secret to Silky Mitts"), Hockey Canada news (Active with Adam, Staying active over the summer, Getting ready for evaluations). These are cited for numbers (e.g. 20.7 seconds of puck possession per game for 6–8 year olds; 15–20 minutes a day).
- **How To Hockey / HockeyShot** are cited for technique and equipment (Green Biscuit, stickhandling balls, tiles).
- **Drill databases** (HockeyShare, Ice Hockey Systems, TeamSnap, The Coaches Site) fill "heads up stickhandling" and "tryouts" answers — thin pages, easy to out-answer with a clear, sourced page.
- **App Store and Steam listings** are what answers cite for "stick handling game / app" (Quick Hands Hockey, SuperDeker app, Hotdangle, Kinetrio). Our site needs a clear, quotable product sentence on /en/ and in llms.txt so it can be included.
- **Spring hockey** answers lean on parent blogs and podcasts (Active for Life, Canadian Hockey Moms, Our Kids Play Hockey) because no official page answers "is it worth it". A page that cites Hockey Canada's LTAD wording and Hockey Canada's summer advice is more citable.
- Implication for our columns: every column has a one-sentence `answer`, question-style headings, a table, and named sources from governing bodies, which is the pattern these engines quote.

### Sources used for this research

- Google autocomplete endpoint (US and CA), 2026-12-04: https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=us&q=stickhandling
- USA Hockey, 8U parent guide (ADM): https://portal.usahockey.com/cx/vice-president/hockey-development/8u_parent_guide.pdf
- USA Hockey, 10U+: PVC Pipe Stickhandling: https://www.usahockey.com/news_article/show/791982
- USA Hockey ADM, 5 summer stickhandling drills for 14U/16U: https://www.admkids.com/news_article/show/806977
- USA Hockey ADM, 12U at Home: https://www.admkids.com/news_article/show/1099650
- USA Hockey, 10U/12U dryland training Phase 1: https://portal.usahockey.com/cx/hockey-development-coordinator/coaching-development/10u-12u_dryland_training_Phase_1-3.pdf
- Minnesota Hockey, The Secret to Silky Mitts and Sick Dangles: https://www.minnesotahockey.org/news_article/show/573473
- Hockey Canada, Staying active over the summer: https://video.hockeycanada.ca/en-ca/news/staying-active-over-the-summer-2022-hcsa
- Hockey Canada, Active with Adam – Skill Development: https://video.hockeycanada.ca/en-ca/news/2019-20-news-active-with-adam-skills
- Hockey Canada, Getting ready for evaluations: https://video.hockeycanada.ca/en-ca/news/getting-ready-for-player-evaluations
- Hockey Canada, Non-sanctioned leagues policy (2023): https://cdn.hockeycanada.ca/hockey-canada/Corporate/About/Downloads/2023-non-sanctioned-leagues-policy-e.pdf
- How To Hockey, Complete Guide to Stickhandling (PDF): https://cdn.thepond.howtohockey.com/2024/01/CompleteGuideToStickhandling.pdf
- NHL.com (Seattle Kraken), Sticking to It: https://www.nhl.com/kraken/news/how-the-pros-stickhandle-308489074
- University of Calgary SHRed, Partner bobbleheads with stick handling: https://ucalgary.ca/shred-injuries/all-sports/ice-hockey/partner-bobbleheads-stick-handling
- SERP checks (competition column): searches for "stick handling drills at home", "stick handling trainer game camera app hockey" (App Store: apps.apple.com/us/app/id1562871862, apps.apple.com/app/id6757571816; Steam: store.steampowered.com/app/3938480), "is spring hockey worth it" (activeforlife.com, canadianhockeymoms.ca), "how to stickhandle with your head up drills" (hockeyshare.com, icehockeysystems.com), "off ice hockey training for kids at home", "hockey tryouts tips", "best stickhandling ball vs green biscuit".
