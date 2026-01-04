# Skill System Architecture

## Overview Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        Skill-Based Learning System                       │
│                     Closed-Loop Transform Architecture                   │
└─────────────────────────────────────────────────────────────────────────┘

                              ┌──────────────┐
                              │    Intent    │
                              │  (Typed Goal)│
                              └──────┬───────┘
                                     │
                                     ▼
                        ┌────────────────────────┐
                        │  Diffusion Generator   │
                        │   q_θ(τ|g,c)          │
                        │                        │
                        │  • Initialize noise    │
                        │  • Denoise (N steps)   │
                        │  • Normalize flow      │
                        └──────────┬─────────────┘
                                   │
                                   ▼
                              ┌────────┐
                              │  Plan  │
                              │   (τ)  │
                              └────┬───┘
                                   │
                                   ▼
                        ┌──────────────────────┐
                        │  Skill Executor      │
                        │  (Closed-Loop)       │
                        │                      │
                        │  • Execute           │
                        │  • Simulate          │
                        │  • Collect outcome   │
                        └──────────┬───────────┘
                                   │
                                   ▼
                              ┌─────────┐
                              │ Outcome │
                              └────┬────┘
                                   │
                                   ▼
                        ┌──────────────────────┐
                        │  Skill Evaluator     │
                        │   E(τ; g,c)         │
                        │                      │
                        │  • Success          │
                        │  • Efficiency       │
                        │  • Smoothness       │
                        └──────────┬───────────┘
                                   │
                                   ▼
                           ┌───────────────┐
                           │  Evaluation   │
                           │  (Score)      │
                           └───────┬───────┘
                                   │
                                   ▼
                        ┌──────────────────────┐
                        │  Belief Update       │
                        │                      │
                        │  • Distributions     │
                        │  • Parameters        │
                        │  • Confidence        │
                        └──────────┬───────────┘
                                   │
                                   ▼
                           ┌───────────────┐
                           │ Updated       │
                           │ Beliefs       │
                           └───────────────┘
```

## Component Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Core Components                           │
└─────────────────────────────────────────────────────────────────┘

┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│    Skill     │    │  Generator   │    │  Evaluator   │
│   Object     │◄───┤   q_θ(τ|g,c) │    │  E(τ; g,c)  │
│              │    └──────────────┘    └──────────────┘
│ • Intent     │            │                    │
│ • Generator  │◄───────────┘                    │
│ • Evaluator  │◄────────────────────────────────┘
│ • Codec      │
│ • Beliefs    │
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Glyph Codec  │
│   R / R^-1   │
│              │
│ • Encode     │
│ • Decode     │
└──────────────┘
```

## Training System

```
┌─────────────────────────────────────────────────────────────────┐
│                    Opponent Cycle Training                       │
└─────────────────────────────────────────────────────────────────┘

     Iteration Loop (N times)
     ┌─────────────────────────┐
     │                         │
     ▼                         │
┌──────────────┐              │
│   PROPOSE    │              │
│   Phase      │              │
│              │              │
│ • Generate   │              │
│   diverse    │              │
│   candidates │              │
│ • Multiple   │              │
│   samples    │              │
│ • Measure    │              │
│   diversity  │              │
└──────┬───────┘              │
       │                      │
       ▼                      │
┌──────────────┐              │
│  NORMALIZE   │              │
│   Phase      │              │
│              │              │
│ • Refine     │              │
│   proposals  │              │
│ • Apply      │              │
│   constraints│              │
│ • Validate   │              │
└──────┬───────┘              │
       │                      │
       ▼                      │
┌──────────────┐              │
│   EVALUATE   │              │
│   & UPDATE   │              │
│              │              │
│ • Score all  │              │
│ • Compute    │              │
│   metrics    │              │
│ • Update     │              │
│   model      │              │
└──────┬───────┘              │
       │                      │
       └──────────────────────┘
```

## Library & Composition

```
┌─────────────────────────────────────────────────────────────────┐
│                       Skill Library                              │
└─────────────────────────────────────────────────────────────────┘

    ┌──────────────────────────────────────────┐
    │           Skill Library                  │
    │                                          │
    │  ┌──────┐  ┌──────┐  ┌──────┐          │
    │  │Skill1│  │Skill2│  │Skill3│  ...     │
    │  └──┬───┘  └──┬───┘  └──┬───┘          │
    │     │         │         │               │
    │     └─────────┼─────────┘               │
    │               │                          │
    └───────────────┼──────────────────────────┘
                    │
                    ▼
        ┌───────────────────────┐
        │  Composition          │
        │  Strategies           │
        ├───────────────────────┤
        │  • Sequential         │
        │    Skill1→Skill2→...  │
        │                       │
        │  • Parallel           │
        │    Skill1 ║ Skill2    │
        │                       │
        │  • Conditional        │
        │    if(...) Skill1     │
        │    else Skill2        │
        └───────────────────────┘
```

## Adaptive Niche Construction

```
┌─────────────────────────────────────────────────────────────────┐
│              Adaptive Niche Construction                         │
│           (Environment Shaping & Planning)                       │
└─────────────────────────────────────────────────────────────────┘

     ┌────────────────┐
     │  Environment   │
     │   State (E)    │
     └────────┬───────┘
              │
              ▼
     ┌────────────────┐        ┌────────────────┐
     │  Execute Skill │───────►│   Evaluate     │
     └────────┬───────┘        └────────┬───────┘
              │                         │
              │                         ▼
              │                ┌────────────────┐
              │                │  Adaptation    │
              │                │   Strength     │
              │                └────────┬───────┘
              │                         │
              ▼                         ▼
     ┌────────────────┐        ┌────────────────┐
     │   Diffusion    │◄───────│  Shape         │
     │   Process      │        │  Environment   │
     └────────┬───────┘        └────────────────┘
              │
              ▼
     ┌────────────────┐
     │  New           │
     │  Environment   │
     │  State (E')    │
     └────────────────┘

Bidirectional Mapping:
  Forward:  Plan (τ) → Predicted Environment
  Backward: Desired Environment → Required Plan
```

## Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                      Complete Data Flow                          │
└─────────────────────────────────────────────────────────────────┘

User/System
    │
    ▼
[IntentSchema]
    │ type, parameters, context
    │
    ▼
[DiffusionGenerator]
    │ Generate via denoising
    │
    ▼
[Trajectory]
    │ Sequence of steps
    │
    ▼
[SkillExecutor]
    │ Simulate execution
    │
    ▼
[SkillOutcome]
    │ trajectory + state changes
    │
    ▼
[SkillEvaluator]
    │ Compute metrics
    │
    ▼
[EvaluationResult]
    │ score, success, metrics
    │
    ▼
[BeliefUpdate]
    │ Update distributions
    │ Update parameters
    │ Update confidence
    │
    ▼
[BeliefState]
    │ New knowledge
    │
    └──► [Feedback to Generator] (for learning)
```

## Type Hierarchy

```
┌─────────────────────────────────────────────────────────────────┐
│                        Type System                               │
└─────────────────────────────────────────────────────────────────┘

Skill
├── id: string
├── name: string
├── intentSchema: IntentSchema
│   ├── type: string
│   ├── parameters: Record<string, any>
│   └── context?: Record<string, any>
│
├── generator: TrajectoryGenerator
│   └── (intent, context, params?) => Promise<Trajectory>
│
├── evaluator: TrajectoryEvaluator
│   └── (trajectory, intent, context) => Promise<EvaluationResult>
│
├── codec: GlyphCodec
│   ├── encode: (skill) => Promise<Representation>
│   └── decode: (representation) => Promise<Skill>
│
├── beliefs: BeliefState
│   ├── distributions: Map<string, number[]>
│   ├── parameters: Record<string, any>
│   ├── confidence: Record<string, number>
│   └── lastUpdate: number
│
└── metadata
    ├── createdAt: number
    ├── updatedAt: number
    └── version: string
```

## Integration Points

```
┌─────────────────────────────────────────────────────────────────┐
│            Integration with Shopify App                          │
└─────────────────────────────────────────────────────────────────┘

Shopify Remix App
    │
    ├─► Vendor Onboarding Skill
    │   • Learn optimal onboarding paths
    │   • Adapt based on vendor responses
    │
    ├─► Product Recommendation Skill
    │   • Generate personalized recommendations
    │   • Learn from customer behavior
    │
    ├─► Order Fulfillment Skill
    │   • Optimize fulfillment strategies
    │   • Adapt to vendor capabilities
    │
    └─► Customer Support Skill
        • Learn effective support patterns
        • Adapt to customer satisfaction
```

## Performance Characteristics

```
┌─────────────────────────────────────────────────────────────────┐
│                   Performance Metrics                            │
└─────────────────────────────────────────────────────────────────┘

Generation Time:     ~10-50ms   (depends on diffusion steps)
Evaluation Time:     ~5-20ms    (depends on trajectory length)
Training Iteration:  ~100-500ms (depends on samples)
Belief Update:       ~1-5ms     (simple EMA)

Trajectory Length:   5-15 steps (typical)
Diffusion Steps:     10 (default), 5-20 (recommended)
Training Iterations: 10-50 (typical)
Learning Rate:       α=0.1 (belief updates)
```

## Key Algorithms

```
┌─────────────────────────────────────────────────────────────────┐
│                      Core Algorithms                             │
└─────────────────────────────────────────────────────────────────┘

1. Diffusion Generation (q_θ(τ|g,c)):
   ╔═══════════════════════════════════╗
   ║ 1. Initialize noisy trajectory    ║
   ║ 2. FOR step = N to 1:            ║
   ║      noise_level = step / N       ║
   ║      trajectory = denoise(        ║
   ║        trajectory,                ║
   ║        intent,                    ║
   ║        context,                   ║
   ║        noise_level                ║
   ║      )                            ║
   ║ 3. RETURN normalize(trajectory)   ║
   ╚═══════════════════════════════════╝

2. Opponent Cycle Training:
   ╔═══════════════════════════════════╗
   ║ FOR iteration = 1 to N:           ║
   ║   // Propose Phase                ║
   ║   proposals = []                  ║
   ║   FOR each intent:                ║
   ║     FOR i = 1 to samples:         ║
   ║       trajectory = generate(      ║
   ║         intent,                   ║
   ║         temperature=1+i*0.5       ║
   ║       )                           ║
   ║       proposals.add(trajectory)   ║
   ║                                   ║
   ║   // Normalize Phase              ║
   ║   normalized = []                 ║
   ║   FOR each proposal:              ║
   ║     traj = normalize(proposal)    ║
   ║     normalized.add(traj)          ║
   ║                                   ║
   ║   // Evaluate & Update            ║
   ║   FOR each normalized:            ║
   ║     score = evaluate(normalized)  ║
   ║     update_model(score)           ║
   ╚═══════════════════════════════════╝

3. Belief Update:
   ╔═══════════════════════════════════╗
   ║ outcome_key = success ? "s" : "f" ║
   ║ current = confidence[outcome_key] ║
   ║ new = current*(1-α) + score*α     ║
   ║ confidence[outcome_key] = new     ║
   ║                                   ║
   ║ duration = end_time - start_time  ║
   ║ avg = avg_duration*0.9 + dur*0.1  ║
   ║ parameters["avgDuration"] = avg   ║
   ╚═══════════════════════════════════╝
```
