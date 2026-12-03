# Robb Elementary After-Action Trainer

An interactive learning tool built on the U.S. Department of Justice report *Critical Incident Review: Active Shooter at Robb Elementary School* (Office of Community Oriented Policing Services, 2024). It is for patrol officers, SWAT and tactical teams, EMS, dispatch, school staff, commanders, public information officers, federal and military personnel, and citizens.

> **Content advisory.** This material describes the May 24, 2022 mass shooting at Robb Elementary School in Uvalde, Texas, in which 19 children and 2 teachers were killed. If this topic is hard for you, free and confidential support is available 24/7: call or text **988** (Suicide & Crisis Lifeline).

## What it does
- **Role-weighted training:** you pick from nine roles, and the questions and recommendations are weighted toward what each role will face.
- **Eight modules,** one per report chapter. Each has a brief, decision points (what would you do, before you see what happened), a check with confidence ratings, an apply step (rate your agency against the report's recommendations) and a reflect step.
- **Timeline replay:** the 77 minutes, rebuilt from the report's synchronized timeline (213 events) on a schematic of the West Building. It pauses at decision points. The Overview page has an interactive minute-by-minute explorer.
- **Practice and assessment:** spaced, mixed review, a 25-question final check with a calibration chart, and an action plan you can copy to your team.
- **The full report, built in:** all 610 pages as an interactive reader.
  - A contents outline with reading progress and bookmarks.
  - Full-text search.
  - Export of any page, section or chapter to PDF or PNG.
  - Every "CIR p. N" citation in the trainer opens the report at that page.
- **In memory:** a memorial page lists the 21 people killed, as the report does.

## Sources and evidence
- **Report content:** everything in the modules, decisions, questions, observations and recommendations comes from the DOJ report and carries its page number.
- **Outside material:** later trials, other reviews, Texas laws, prevention resources and training programs appear only on the "Beyond the report" page. Each is marked **Outside source** and linked.
- **Naming:** naming follows the report. The attacker is never named; only elected officials and agency chiefs are named.
- **Report text:** the reader's text was taken from the PDF's own text layer, page by page. An automated check compared every visible character on every line with the PDF: 610 pages, about 209,700 words, no differences.
- **Report images:** photographs, maps, diagrams and tables are images taken from the pages, with the words printed in them listed underneath.

## Use it
- **Online:** this repository is the site. It is static files with no build step, deployed on Vercel.
- **Offline:** [`download/Robb_Elementary_After-Action_Trainer.html`](download/Robb_Elementary_After-Action_Trainer.html) is the whole trainer and report in one file (about 20 MB). Open it in any browser; it needs no internet.

## Privacy
There are no accounts, cookies, analytics or third-party requests, and the fonts are self-hosted. Progress, bookmarks and your action plan stay in your own browser (`localStorage`).

## Notices
- **Not affiliated:** this is an independent study tool. It is not a U.S. Department of Justice product and is not affiliated with or endorsed by DOJ.
- **The report's terms:** the report states that it may be freely distributed and used for noncommercial and educational purposes. The full report is at [cops.usdoj.gov/uvalde](https://cops.usdoj.gov/uvalde).
- **Fonts:** Barlow Condensed, IBM Plex Sans and IBM Plex Mono, under the SIL Open Font License 1.1.
- **Training use:** training material only. It does not replace agency policy, protocol or medical direction.
