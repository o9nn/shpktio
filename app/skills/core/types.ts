/**
 * Core types for the skill-based learning system
 * Implements closed-loop transform: intent → plan → execute → outcome → belief
 */

/**
 * Intent schema representing a typed goal or objective
 * @example { type: "grasp", target: "object1", parameters: {...} }
 */
export interface IntentSchema<T = any> {
  /** Type of the intent (e.g., "grasp", "navigate", "communicate") */
  type: string;
  /** Target of the intent */
  target?: string;
  /** Additional parameters for the intent */
  parameters: T;
  /** Context information */
  context?: Record<string, any>;
}

/**
 * Trajectory representing a sequence of actions or states
 * τ (tau) in the mathematical notation
 */
export interface Trajectory {
  /** Sequence of states/actions in the trajectory */
  steps: TrajectoryStep[];
  /** Metadata about the trajectory */
  metadata: {
    startTime: number;
    endTime?: number;
    generatedBy: string;
  };
}

/**
 * A single step in a trajectory
 */
export interface TrajectoryStep {
  /** State or action at this step */
  state: any;
  /** Action taken at this step */
  action?: any;
  /** Timestamp */
  timestamp: number;
  /** Noise level (for diffusion process) */
  noiseLevel?: number;
}

/**
 * Context for trajectory generation and evaluation
 */
export interface SkillContext {
  /** Environmental state */
  environment: Record<string, any>;
  /** Historical trajectories */
  history?: Trajectory[];
  /** Current belief state */
  beliefs?: BeliefState;
  /** Additional context data */
  [key: string]: any;
}

/**
 * Belief state representing learned knowledge
 */
export interface BeliefState {
  /** Probability distributions over outcomes */
  distributions: Map<string, number[]>;
  /** Learned parameters */
  parameters: Record<string, any>;
  /** Confidence levels */
  confidence: Record<string, number>;
  /** Last update timestamp */
  lastUpdate: number;
}

/**
 * Evaluation result for a trajectory
 */
export interface EvaluationResult {
  /** Overall score */
  score: number;
  /** Detailed metrics */
  metrics: Record<string, number>;
  /** Success indicator */
  success: boolean;
  /** Feedback for learning */
  feedback?: string;
}

/**
 * Outcome of skill execution
 */
export interface SkillOutcome {
  /** Executed trajectory */
  trajectory: Trajectory;
  /** Evaluation result */
  evaluation: EvaluationResult;
  /** Observed state changes */
  stateChanges: Record<string, any>;
  /** Timestamp */
  timestamp: number;
}

/**
 * Generator function type q_θ(τ|g,c)
 * Generates trajectories given intent and context
 */
export type TrajectoryGenerator = (
  intent: IntentSchema,
  context: SkillContext,
  parameters?: GeneratorParameters
) => Promise<Trajectory>;

/**
 * Parameters for trajectory generation
 */
export interface GeneratorParameters {
  /** Diffusion steps for denoising */
  diffusionSteps?: number;
  /** Temperature for sampling */
  temperature?: number;
  /** Random seed */
  seed?: number;
  /** Additional parameters */
  [key: string]: any;
}

/**
 * Evaluator function type E(τ; g,c)
 * Evaluates trajectory given intent and context
 */
export type TrajectoryEvaluator = (
  trajectory: Trajectory,
  intent: IntentSchema,
  context: SkillContext
) => Promise<EvaluationResult>;

/**
 * Glyph codec for encoding/decoding skills
 */
export interface GlyphCodec<T = any> {
  /** Encode skill to representation R */
  encode: (skill: Skill) => Promise<T>;
  /** Decode representation to skill R^-1 */
  decode: (representation: T) => Promise<Skill>;
}

/**
 * Complete skill object with all components
 */
export interface Skill {
  /** Unique identifier */
  id: string;
  /** Name of the skill */
  name: string;
  /** Description */
  description?: string;
  /** Intent schema definition */
  intentSchema: IntentSchema;
  /** Trajectory generator */
  generator: TrajectoryGenerator;
  /** Trajectory evaluator */
  evaluator: TrajectoryEvaluator;
  /** Glyph codec for this skill */
  codec: GlyphCodec;
  /** Learned belief state */
  beliefs: BeliefState;
  /** Metadata */
  metadata: {
    createdAt: number;
    updatedAt: number;
    version: string;
  };
}

/**
 * Closed-loop execution result
 */
export interface ClosedLoopResult {
  /** Original intent */
  intent: IntentSchema;
  /** Generated plan (trajectory) */
  plan: Trajectory;
  /** Execution outcome */
  outcome: SkillOutcome;
  /** Updated belief state */
  updatedBeliefs: BeliefState;
  /** Complete loop timestamp */
  timestamp: number;
}
