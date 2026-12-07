# User flow

How a review cycle moves through the app, and where each person does their part.
Colours: **orange = HR**, **blue = manager**, **green = employee**. The black step is the gate: nothing reaches employees until calibration is locked.

## 1. One review cycle, start to finish

```mermaid
flowchart TB
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  classDef gate fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF

  subgraph S1["1. Set up the year"]
    direction LR
    H1["HR: create the cycle<br/>dates + scoring rules"]:::hr --> H2["HR: open goal setting"]:::hr
  end
  subgraph S2["2. During the year"]
    direction LR
    E1["Employee: propose goals"]:::emp --> M1["Manager: agree, or<br/>ask for a change"]:::mgr --> E2["Both: monthly one-to-ones<br/>mood, blockers"]:::emp
  end
  subgraph S3["3. Reviews open"]
    direction LR
    H3["HR: start reviews<br/>peers picked automatically"]:::hr --> E3["Employee: self review,<br/>peer reviews, review of manager"]:::emp --> M2["Manager: review each person<br/>goals, competencies, potential"]:::mgr
  end
  subgraph S4["4. Make it fair"]
    direction LR
    H4["HR collects: remind, extend,<br/>assign reviewer, close,<br/>rank or leave out"]:::hr --> H5["HR fairness check:<br/>per manager, correct or<br/>keep scores, with a reason"]:::hr
  end
  subgraph S5["5. Calibrate and publish"]
    direction LR
    H6["HR: start calibration"]:::hr --> M3["Every manager: compare<br/>across teams, sign off"]:::mgr --> G1{{"HR: lock"}}:::gate --> H7["HR: publish"]:::hr
  end
  subgraph S6["6. Results, then next year's cycle"]
    direction LR
    E4["Employee: own rating<br/>and reasons, no ranking"]:::emp
    M4["Manager: how the team<br/>sees them, averages only"]:::mgr
    H8["HR: 9-box, high and low<br/>performers, growth by year"]:::hr
  end
  S1 --> S2 --> S3 --> S4 --> S5 --> S6
  style S1 fill:#FAFAF8,stroke:#D6D3D1
  style S2 fill:#FAFAF8,stroke:#D6D3D1
  style S3 fill:#FAFAF8,stroke:#D6D3D1
  style S4 fill:#FAFAF8,stroke:#D6D3D1
  style S5 fill:#FAFAF8,stroke:#D6D3D1
  style S6 fill:#FAFAF8,stroke:#D6D3D1
```

## 2. Where things are, by role

Everyone lands on their own home after signing in. Managers also have *My performance*, because they are reviewed too.

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  classDef start fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF

  L["Sign in<br/>(demo: pick a person)"]:::start --> R{"Role"}

  R -->|HR| D["Dashboard<br/>9-box, rating spread,<br/>check-in mood"]:::hr
  D --- RC["Review cycle<br/>1 Collect reviews<br/>2 Fairness check<br/>3 Calibrate and publish"]:::hr
  D --- P["People<br/>directory → profile:<br/>growth, scores compared,<br/>what stands out, team's view"]:::hr
  RC --- NC["New cycle form"]:::hr

  R -->|Manager| T["My team<br/>goals to agree, reviews to write,<br/>remind, one-to-ones"]:::mgr
  T --- TR["Review a person<br/>scores, comments, potential"]:::mgr
  T --- TC["Calibrate<br/>compare teams, sign off"]:::mgr
  R -->|"Manager (also)"| ME

  R -->|Employee| ME["My performance<br/>one next step, goals,<br/>one-to-ones, results"]:::emp
  ME --- SR["Self review"]:::emp
  ME --- PR["Peer reviews"]:::emp
  ME --- UR["Review my manager"]:::emp
```

## 3. Try it as

| Role | Person | Starts on | Good first thing to try |
|---|---|---|---|
| HR | Nattaya Srisuk | Dashboard | Review cycle → follow the Next bar through the 3 steps |
| Manager | Krit Wongsakul | My team | Agree a goal, write a review, sign off in calibration |
| Employee | Thanakorn Jaidee | My performance | See the next step, goals and one-to-ones |
| Employee | Chanin Siriwat | My performance | Self review, peer reviews, review Krit |

Switch person with **View as** (bottom left). Details for every scenario: [demo-script.md](demo-script.md).
