# User flow

All the diagrams from the [README](../README.md) on one page. Orange = HR, blue = manager, green = employee.

## One review cycle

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

## Where each role works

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

  R -->|Employee| ME["My performance<br/>one next step, goals,<br/>one-to-ones, results"]:::emp
  ME --- SR["Self review"]:::emp
  ME --- PR["Peer reviews"]:::emp
  ME --- UR["Review my manager"]:::emp
```

## Sample company

```mermaid
flowchart TB
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  N["Nattaya Srisuk<br/>Head of People (HR)"]:::hr
  K["Krit Wongsakul<br/>Engineering Manager"]:::mgr
  A["Anan Rattanakul<br/>Sales Manager"]:::mgr
  K --> T["Thanakorn"]:::emp
  K --> C["Chanin"]:::emp
  K --> S["Supansa"]:::emp
  K --> P["Pongsakorn"]:::emp
  A --> W["Wanida"]:::emp
  A --> KO["Korn"]:::emp
  A --> B["Benjamas"]:::emp
  A --> O["Orawan"]:::emp
```

## 1. Start a review cycle

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  D["Dashboard:<br/>No review cycle yet"]:::hr --> F["New cycle form<br/>dates + scoring rules"]:::hr
  F --> DR(["Draft<br/>8 people added"]) --> G["Open goal setting"]:::hr --> GS(["Goal setting"]):::ok
```

## 2. Goals

```mermaid
flowchart LR
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  A["Employee adds a goal<br/>what, measure, due date, priority"]:::emp --> P(["Proposed"])
  P --> M{"Manager"}:::mgr
  M -->|Agree| G(["Agreed: counts in the review"]):::ok
  M -->|Ask for a change, with a note| C(["Changes requested"])
  C --> E["Employee edits"]:::emp --> P
  G -->|Employee changes what was agreed| P
  G --> U["Progress and status through the year<br/>late or blocked needs a reason"]:::emp
```

## 3. Open reviews

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  A["Demo: add goals<br/>for everyone else"]:::hr --> B["Start reviews"]:::hr --> C["Peers picked<br/>automatically"]:::hr --> D(["Reviews open"]):::ok
```

## 4. Reviews

```mermaid
flowchart TB
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  S["HR: Start reviews"]:::hr --> A["Peers picked automatically<br/>up to 3 teammates each"]:::hr
  A --> SR["Self review<br/>one question per screen"]:::emp
  A --> PR["Peer reviews<br/>competencies only, anonymous"]:::emp
  A --> UR["Review your manager<br/>5 questions, anonymous"]:::emp
  SR --> MR["Manager review<br/>each goal and competency 1-5,<br/>potential Low / Medium / High"]:::mgr
  PR -. "average, once 2+ answered" .-> MR
  MR --> SC["Score = goals 70% + competencies 30%<br/>(manager review only)"]:::hr
  UR -. "averages, once 3+ answered,<br/>after results are out" .-> MV["Manager sees how the team sees them"]:::mgr
```

## 5. Collect reviews

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  W(["Waiting for manager"]) -->|Manager left, or no manager| AS["HR: assign a reviewer"]:::hr
  W -->|Late| RE["HR: remind, or extend<br/>the deadline with a reason"]:::hr
  W -->|Won't come in| CL["HR: close without a review<br/>no rating this cycle, can undo"]:::hr
  W -->|Manager submits| R(["Ready"]):::ok
```

## 6. Fairness check

```mermaid
flowchart TB
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  A["Each manager's average score<br/>vs the company average"] --> B{"Gap over 0.5<br/>and 4+ people?"}
  B -->|No| C(["In line: nothing to do"])
  B -->|Yes| D["Flagged: rates high or low<br/>suggested score = score − gap × n / (n + 2)"]
  D --> E["HR checks facts the manager didn't score:<br/>team's goals done, peers' average,<br/>how the manager's reports rate them"]:::hr
  E --> F{"Strict / generous manager,<br/>or a really stronger / weaker team?"}:::hr
  F -->|Manager| G["Correct the scores<br/>for the whole team, with a reason"]:::hr
  F -->|Team| H["Keep the manager's scores,<br/>with a reason"]:::hr
  G --> I["Exceptions one by one<br/>(moved teams, special cases)"]:::hr
  H --> I
  I --> J(["Every change decided:<br/>ready for calibration"]):::ok
```

## 7. Calibrate and publish

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  S["HR: Start calibration<br/>(all reviews in)"]:::hr --> M["Each manager compares<br/>ratings across teams<br/>and signs off"]:::mgr
  M --> L{{"HR: Lock<br/>(all signed, nothing<br/>left to decide)"}}:::ok --> P["HR: Publish results"]:::hr
  M -. "a mistake found" .-> R["Reopen reviews"]:::hr
```

## 8. Results

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  P["HR publishes"]:::hr --> E["Employee: own rating word and reasons,<br/>per competency, learning suggestions,<br/>ask HR to explain; no ranking vs colleagues"]:::emp
  P --> M["Manager: team's view of them<br/>(upward averages)"]:::mgr
  P --> H["HR dashboard: 9-box (performance × potential),<br/>high and low performers, rating spread,<br/>profiles with growth across years"]:::hr
```

## How a cycle moves

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Draft: HR creates the cycle
  Draft --> GoalSetting: Open goal setting
  GoalSetting --> Reviewing: Start reviews
  Reviewing --> Calibrating: Start calibration (all reviews in)
  Calibrating --> Reviewing: Reopen reviews
  Calibrating --> Locked: Lock (every manager signed off, no HR decision left)
  Locked --> Calibrating: Unlock
  Locked --> Published: Publish results
  Published --> [*]
  GoalSetting: Goal setting
```
