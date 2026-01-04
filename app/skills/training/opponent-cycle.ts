/**
 * OpponentCycle - Implements opponent cycle training
 * Alternates between propose and normalize phases for skill learning
 */

import type {
  Skill,
  Trajectory,
  IntentSchema,
  SkillContext,
  EvaluationResult,
} from "../core/types";

/**
 * Training sample for opponent cycle
 */
export interface TrainingSample {
  intent: IntentSchema;
  context: SkillContext;
  trajectory: Trajectory;
  evaluation: EvaluationResult;
}

/**
 * Training statistics
 */
export interface TrainingStats {
  proposePhase: {
    samplesGenerated: number;
    averageScore: number;
    diversity: number;
  };
  normalizePhase: {
    samplesNormalized: number;
    averageImprovement: number;
    convergence: number;
  };
  totalIterations: number;
  elapsedTime: number;
}

/**
 * Opponent cycle trainer
 * Implements alternating propose and normalize phases
 */
export class OpponentCycle {
  private skill: Skill;
  private trainingHistory: TrainingSample[] = [];
  private stats: TrainingStats;

  constructor(skill: Skill) {
    this.skill = skill;
    this.stats = {
      proposePhase: {
        samplesGenerated: 0,
        averageScore: 0,
        diversity: 0,
      },
      normalizePhase: {
        samplesNormalized: 0,
        averageImprovement: 0,
        convergence: 0,
      },
      totalIterations: 0,
      elapsedTime: 0,
    };
  }

  /**
   * Run opponent cycle training for specified iterations
   */
  async train(
    trainingIntents: IntentSchema[],
    context: SkillContext,
    iterations: number = 10
  ): Promise<TrainingStats> {
    const startTime = Date.now();

    for (let i = 0; i < iterations; i++) {
      // Phase 1: Propose - Generate diverse trajectory candidates
      const proposals = await this.proposePhase(trainingIntents, context);

      // Phase 2: Normalize - Refine and normalize proposed trajectories
      const normalized = await this.normalizePhase(proposals, trainingIntents, context);

      // Evaluate and update
      await this.evaluateAndUpdate(normalized, trainingIntents, context);

      this.stats.totalIterations++;
    }

    this.stats.elapsedTime = Date.now() - startTime;
    return this.stats;
  }

  /**
   * Propose phase: Generate diverse trajectory candidates
   */
  private async proposePhase(
    intents: IntentSchema[],
    context: SkillContext
  ): Promise<Trajectory[]> {
    const proposals: Trajectory[] = [];
    const diversityScores: number[] = [];

    for (const intent of intents) {
      // Generate multiple proposals with different parameters
      const numProposals = 3;
      for (let i = 0; i < numProposals; i++) {
        const trajectory = await this.skill.generator(intent, context, {
          temperature: 1.0 + i * 0.5, // Increase diversity
          seed: Date.now() + i,
        });

        proposals.push(trajectory);
        this.stats.proposePhase.samplesGenerated++;
      }
    }

    // Calculate diversity
    this.stats.proposePhase.diversity = this.calculateDiversity(proposals);

    return proposals;
  }

  /**
   * Normalize phase: Refine and normalize proposed trajectories
   */
  private async normalizePhase(
    proposals: Trajectory[],
    intents: IntentSchema[],
    context: SkillContext
  ): Promise<Trajectory[]> {
    const normalized: Trajectory[] = [];

    for (let i = 0; i < proposals.length; i++) {
      const proposal = proposals[i];
      const intent = intents[i % intents.length];

      // Normalize trajectory to improve quality
      const normalizedTrajectory = await this.normalizeTrajectory(
        proposal,
        intent,
        context
      );

      normalized.push(normalizedTrajectory);
      this.stats.normalizePhase.samplesNormalized++;
    }

    return normalized;
  }

  /**
   * Normalize a single trajectory
   */
  private async normalizeTrajectory(
    trajectory: Trajectory,
    intent: IntentSchema,
    context: SkillContext
  ): Promise<Trajectory> {
    // Apply normalization constraints
    const normalizedSteps = trajectory.steps.map(step => {
      // Ensure state values are within reasonable bounds
      const normalizedState = this.normalizeState(step.state);
      
      // Ensure actions are valid
      const normalizedAction = this.normalizeAction(step.action);

      return {
        ...step,
        state: normalizedState,
        action: normalizedAction,
        noiseLevel: 0,
      };
    });

    return {
      steps: normalizedSteps,
      metadata: {
        ...trajectory.metadata,
        generatedBy: "opponent-cycle-normalize",
      },
    };
  }

  /**
   * Normalize state values
   */
  private normalizeState(state: any): any {
    const normalized: Record<string, any> = {};

    for (const key in state) {
      if (typeof state[key] === "number") {
        // Clamp to [-10, 10] range and normalize to [-1, 1]
        const clamped = Math.max(-10, Math.min(10, state[key]));
        normalized[key] = clamped / 10;
      } else {
        normalized[key] = state[key];
      }
    }

    return normalized;
  }

  /**
   * Normalize action values
   */
  private normalizeAction(action: any): any {
    if (!action) return action;

    const normalized: Record<string, any> = {};

    for (const key in action) {
      if (typeof action[key] === "number") {
        // Normalize to [0, 1] range
        normalized[key] = Math.max(0, Math.min(1, action[key]));
      } else {
        normalized[key] = action[key];
      }
    }

    return normalized;
  }

  /**
   * Evaluate normalized trajectories and update skill
   */
  private async evaluateAndUpdate(
    trajectories: Trajectory[],
    intents: IntentSchema[],
    context: SkillContext
  ): Promise<void> {
    const scores: number[] = [];

    for (let i = 0; i < trajectories.length; i++) {
      const trajectory = trajectories[i];
      const intent = intents[i % intents.length];

      // Evaluate trajectory
      const evaluation = await this.skill.evaluator(trajectory, intent, context);
      scores.push(evaluation.score);

      // Store training sample
      this.trainingHistory.push({
        intent,
        context,
        trajectory,
        evaluation,
      });
    }

    // Update statistics
    this.stats.proposePhase.averageScore = 
      scores.reduce((sum, score) => sum + score, 0) / scores.length;

    // Calculate convergence (variance reduction)
    const variance = this.calculateVariance(scores);
    this.stats.normalizePhase.convergence = 1 / (1 + variance);
  }

  /**
   * Calculate diversity of trajectory set
   */
  private calculateDiversity(trajectories: Trajectory[]): number {
    if (trajectories.length < 2) return 0;

    let totalDistance = 0;
    let comparisons = 0;

    // Compare pairs of trajectories
    for (let i = 0; i < trajectories.length; i++) {
      for (let j = i + 1; j < trajectories.length; j++) {
        const distance = this.trajectoryDistance(trajectories[i], trajectories[j]);
        totalDistance += distance;
        comparisons++;
      }
    }

    return comparisons > 0 ? totalDistance / comparisons : 0;
  }

  /**
   * Calculate distance between two trajectories
   */
  private trajectoryDistance(t1: Trajectory, t2: Trajectory): number {
    const minLength = Math.min(t1.steps.length, t2.steps.length);
    let distance = Math.abs(t1.steps.length - t2.steps.length);

    for (let i = 0; i < minLength; i++) {
      const step1 = t1.steps[i];
      const step2 = t2.steps[i];

      // Simple distance based on state differences
      const stateDiff = this.stateDistance(step1.state, step2.state);
      distance += stateDiff;
    }

    return distance / (minLength + 1);
  }

  /**
   * Calculate distance between two states
   */
  private stateDistance(s1: any, s2: any): number {
    let distance = 0;
    const keys = new Set([...Object.keys(s1 || {}), ...Object.keys(s2 || {})]);

    for (const key of keys) {
      const v1 = s1?.[key] || 0;
      const v2 = s2?.[key] || 0;
      
      if (typeof v1 === "number" && typeof v2 === "number") {
        distance += Math.abs(v1 - v2);
      }
    }

    return distance;
  }

  /**
   * Calculate variance of scores
   */
  private calculateVariance(scores: number[]): number {
    if (scores.length === 0) return 0;

    const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const squaredDiffs = scores.map(score => Math.pow(score - mean, 2));
    return squaredDiffs.reduce((sum, diff) => sum + diff, 0) / scores.length;
  }

  /**
   * Get training history
   */
  getTrainingHistory(): TrainingSample[] {
    return [...this.trainingHistory];
  }

  /**
   * Get training statistics
   */
  getStats(): TrainingStats {
    return { ...this.stats };
  }

  /**
   * Reset training history and stats
   */
  reset(): void {
    this.trainingHistory = [];
    this.stats = {
      proposePhase: {
        samplesGenerated: 0,
        averageScore: 0,
        diversity: 0,
      },
      normalizePhase: {
        samplesNormalized: 0,
        averageImprovement: 0,
        convergence: 0,
      },
      totalIterations: 0,
      elapsedTime: 0,
    };
  }
}
