/**
 * SkillEvaluator - Implements E(τ; g,c) for trajectory evaluation
 */

import type {
  Trajectory,
  IntentSchema,
  SkillContext,
  EvaluationResult,
} from "../core/types";

/**
 * Evaluation criteria for trajectories
 */
export interface EvaluationCriteria {
  /** Weight for success criterion */
  successWeight: number;
  /** Weight for efficiency criterion */
  efficiencyWeight: number;
  /** Weight for smoothness criterion */
  smoothnessWeight: number;
  /** Custom criteria */
  customCriteria?: Record<string, number>;
}

/**
 * Default evaluation criteria
 */
const DEFAULT_CRITERIA: EvaluationCriteria = {
  successWeight: 0.5,
  efficiencyWeight: 0.3,
  smoothnessWeight: 0.2,
};

/**
 * Skill evaluator E(τ; g,c)
 */
export class SkillEvaluator {
  private criteria: EvaluationCriteria;

  constructor(criteria: Partial<EvaluationCriteria> = {}) {
    this.criteria = { ...DEFAULT_CRITERIA, ...criteria };
  }

  /**
   * Evaluate trajectory given intent and context: E(τ; g,c)
   */
  async evaluate(
    trajectory: Trajectory,
    intent: IntentSchema,
    context: SkillContext
  ): Promise<EvaluationResult> {
    // Evaluate different aspects
    const successScore = this.evaluateSuccess(trajectory, intent, context);
    const efficiencyScore = this.evaluateEfficiency(trajectory, intent, context);
    const smoothnessScore = this.evaluateSmoothness(trajectory, intent, context);

    // Weighted combination
    const score =
      successScore * this.criteria.successWeight +
      efficiencyScore * this.criteria.efficiencyWeight +
      smoothnessScore * this.criteria.smoothnessWeight;

    // Additional metrics
    const metrics = {
      success: successScore,
      efficiency: efficiencyScore,
      smoothness: smoothnessScore,
      steps: trajectory.steps.length,
      duration: this.calculateDuration(trajectory),
    };

    // Determine success
    const success = score >= 0.7; // Threshold for success

    // Generate feedback
    const feedback = this.generateFeedback(metrics, success);

    return {
      score: Math.max(0, Math.min(1, score)), // Clamp to [0, 1]
      metrics,
      success,
      feedback,
    };
  }

  /**
   * Evaluate success: did the trajectory achieve the intent?
   */
  private evaluateSuccess(
    trajectory: Trajectory,
    intent: IntentSchema,
    context: SkillContext
  ): number {
    // Check if final state matches intent parameters
    if (trajectory.steps.length === 0) return 0;

    const finalStep = trajectory.steps[trajectory.steps.length - 1];
    const finalState = finalStep.state;

    // Simple heuristic: check if state values are close to intent targets
    let matchScore = 0;
    let criteriaCount = 0;

    for (const key in intent.parameters) {
      if (finalState && key in finalState) {
        const target = intent.parameters[key];
        const actual = finalState[key];

        if (typeof target === "number" && typeof actual === "number") {
          // Distance-based matching
          const distance = Math.abs(target - actual);
          const match = Math.exp(-distance / 5); // Exponential decay
          matchScore += match;
          criteriaCount++;
        }
      }
    }

    return criteriaCount > 0 ? matchScore / criteriaCount : 0.5;
  }

  /**
   * Evaluate efficiency: is the trajectory optimal in length/resources?
   */
  private evaluateEfficiency(
    trajectory: Trajectory,
    intent: IntentSchema,
    context: SkillContext
  ): number {
    // Penalize overly long trajectories
    const optimalLength = this.estimateOptimalLength(intent);
    const actualLength = trajectory.steps.length;

    // Efficiency score based on length ratio
    const lengthRatio = optimalLength / actualLength;
    const efficiencyScore = Math.min(1, lengthRatio);

    return efficiencyScore;
  }

  /**
   * Evaluate smoothness: is the trajectory smooth and stable?
   */
  private evaluateSmoothness(
    trajectory: Trajectory,
    intent: IntentSchema,
    context: SkillContext
  ): number {
    if (trajectory.steps.length < 2) return 1.0;

    let totalVariation = 0;
    let comparisons = 0;

    // Calculate variation between consecutive steps
    for (let i = 1; i < trajectory.steps.length; i++) {
      const prevState = trajectory.steps[i - 1].state;
      const currState = trajectory.steps[i].state;

      const variation = this.calculateStateVariation(prevState, currState);
      totalVariation += variation;
      comparisons++;
    }

    const avgVariation = comparisons > 0 ? totalVariation / comparisons : 0;

    // Smoothness decreases with high variation
    const smoothness = Math.exp(-avgVariation / 2);

    return smoothness;
  }

  /**
   * Calculate variation between two states
   */
  private calculateStateVariation(state1: any, state2: any): number {
    let variation = 0;
    const keys = new Set([
      ...Object.keys(state1 || {}),
      ...Object.keys(state2 || {}),
    ]);

    for (const key of keys) {
      const v1 = state1?.[key] || 0;
      const v2 = state2?.[key] || 0;

      if (typeof v1 === "number" && typeof v2 === "number") {
        variation += Math.abs(v2 - v1);
      }
    }

    return variation;
  }

  /**
   * Estimate optimal trajectory length for an intent
   */
  private estimateOptimalLength(intent: IntentSchema): number {
    // Simple heuristic based on parameter count
    const baseLength = 5;
    const complexity = Object.keys(intent.parameters).length;
    return baseLength + complexity;
  }

  /**
   * Calculate trajectory duration
   */
  private calculateDuration(trajectory: Trajectory): number {
    if (trajectory.metadata.endTime) {
      return trajectory.metadata.endTime - trajectory.metadata.startTime;
    }
    
    if (trajectory.steps.length > 0) {
      const lastStep = trajectory.steps[trajectory.steps.length - 1];
      const firstStep = trajectory.steps[0];
      return lastStep.timestamp - firstStep.timestamp;
    }

    return 0;
  }

  /**
   * Generate feedback based on evaluation metrics
   */
  private generateFeedback(
    metrics: Record<string, number>,
    success: boolean
  ): string {
    const feedback: string[] = [];

    if (success) {
      feedback.push("Trajectory successfully achieved the intent.");
    } else {
      feedback.push("Trajectory did not fully achieve the intent.");
    }

    if (metrics.efficiency < 0.7) {
      feedback.push("Consider optimizing trajectory length.");
    }

    if (metrics.smoothness < 0.7) {
      feedback.push("Trajectory could be smoother with less variation.");
    }

    if (metrics.success < 0.6) {
      feedback.push("Final state does not closely match intent parameters.");
    }

    return feedback.join(" ");
  }

  /**
   * Update evaluation criteria
   */
  updateCriteria(criteria: Partial<EvaluationCriteria>): void {
    this.criteria = { ...this.criteria, ...criteria };
  }

  /**
   * Get current criteria
   */
  getCriteria(): EvaluationCriteria {
    return { ...this.criteria };
  }
}
