/**
 * DiffusionGenerator - Implements diffusion/norm flow for trajectory generation
 * q_θ(τ|g,c) - sample generation model with denoising trajectories
 */

import type {
  IntentSchema,
  SkillContext,
  Trajectory,
  TrajectoryStep,
  GeneratorParameters,
} from "./types";

/**
 * Diffusion-based trajectory generator
 * Generates trajectories through iterative denoising process
 */
export class DiffusionGenerator {
  private modelParameters: Map<string, number[]>;

  constructor(initialParameters?: Map<string, number[]>) {
    this.modelParameters = initialParameters || new Map();
  }

  /**
   * Generate trajectory using diffusion process: q_θ(τ|g,c)
   */
  async generate(
    intent: IntentSchema,
    context: SkillContext,
    parameters: GeneratorParameters = {}
  ): Promise<Trajectory> {
    const {
      diffusionSteps = 10,
      temperature = 1.0,
      seed = Date.now(),
    } = parameters;

    // Initialize noisy trajectory
    let trajectory = this.initializeNoisyTrajectory(intent, context, seed);

    // Iterative denoising process
    for (let step = diffusionSteps; step > 0; step--) {
      const noiseLevel = step / diffusionSteps;
      trajectory = await this.denoisingStep(
        trajectory,
        intent,
        context,
        noiseLevel,
        temperature
      );
    }

    // Final normalization
    trajectory = await this.normalize(trajectory, intent, context);

    return trajectory;
  }

  /**
   * Initialize a noisy trajectory
   */
  private initializeNoisyTrajectory(
    intent: IntentSchema,
    context: SkillContext,
    seed: number
  ): Trajectory {
    // Determine trajectory length based on intent complexity
    const trajectoryLength = this.estimateTrajectoryLength(intent);
    
    const steps: TrajectoryStep[] = [];
    let rng = this.seededRandom(seed);

    for (let i = 0; i < trajectoryLength; i++) {
      steps.push({
        state: this.generateNoisyState(intent, rng),
        action: this.generateNoisyAction(intent, rng),
        timestamp: Date.now() + i * 100,
        noiseLevel: 1.0,
      });
    }

    return {
      steps,
      metadata: {
        startTime: Date.now(),
        generatedBy: "diffusion-generator",
      },
    };
  }

  /**
   * Single denoising step in the diffusion process
   */
  private async denoisingStep(
    trajectory: Trajectory,
    intent: IntentSchema,
    context: SkillContext,
    noiseLevel: number,
    temperature: number
  ): Promise<Trajectory> {
    const denoisedSteps: TrajectoryStep[] = [];

    for (let i = 0; i < trajectory.steps.length; i++) {
      const step = trajectory.steps[i];
      
      // Apply denoising based on learned model and context
      const denoisedState = this.denoiseState(
        step.state,
        intent,
        context,
        noiseLevel,
        temperature
      );

      const denoisedAction = this.denoiseAction(
        step.action,
        intent,
        context,
        noiseLevel,
        temperature
      );

      denoisedSteps.push({
        state: denoisedState,
        action: denoisedAction,
        timestamp: step.timestamp,
        noiseLevel,
      });
    }

    return {
      steps: denoisedSteps,
      metadata: trajectory.metadata,
    };
  }

  /**
   * Denoise a state using learned model
   */
  private denoiseState(
    state: any,
    intent: IntentSchema,
    context: SkillContext,
    noiseLevel: number,
    temperature: number
  ): any {
    // Get model parameters for this intent type
    const modelKey = `state_${intent.type}`;
    const modelParams = this.modelParameters.get(modelKey) || [0, 1];

    // Simple denoising: move state towards expected distribution
    const denoisedState: Record<string, any> = {};
    
    for (const key in state) {
      if (typeof state[key] === "number") {
        // Apply denoising with temperature scaling
        const noise = (Math.random() - 0.5) * noiseLevel * temperature;
        denoisedState[key] = state[key] * (1 - noiseLevel) + noise;
      } else {
        denoisedState[key] = state[key];
      }
    }

    return denoisedState;
  }

  /**
   * Denoise an action using learned model
   */
  private denoiseAction(
    action: any,
    intent: IntentSchema,
    context: SkillContext,
    noiseLevel: number,
    temperature: number
  ): any {
    if (!action) return action;

    // Similar denoising process for actions
    const modelKey = `action_${intent.type}`;
    const modelParams = this.modelParameters.get(modelKey) || [0, 1];

    const denoisedAction: Record<string, any> = {};
    
    for (const key in action) {
      if (typeof action[key] === "number") {
        const noise = (Math.random() - 0.5) * noiseLevel * temperature;
        denoisedAction[key] = action[key] * (1 - noiseLevel) + noise;
      } else {
        denoisedAction[key] = action[key];
      }
    }

    return denoisedAction;
  }

  /**
   * Normalize trajectory using norm flow
   */
  private async normalize(
    trajectory: Trajectory,
    intent: IntentSchema,
    context: SkillContext
  ): Promise<Trajectory> {
    // Apply normalization flow to ensure trajectory validity
    const normalizedSteps = trajectory.steps.map(step => ({
      ...step,
      noiseLevel: 0,
    }));

    // Ensure endTime is after startTime by adding at least 1ms
    const endTime = Math.max(Date.now(), trajectory.metadata.startTime + 1);

    return {
      steps: normalizedSteps,
      metadata: {
        ...trajectory.metadata,
        endTime,
      },
    };
  }

  /**
   * Estimate trajectory length based on intent
   */
  private estimateTrajectoryLength(intent: IntentSchema): number {
    // Simple heuristic based on intent type
    const baseLength = 5;
    const complexityFactor = Object.keys(intent.parameters).length;
    return baseLength + complexityFactor;
  }

  /**
   * Generate noisy state
   */
  private generateNoisyState(intent: IntentSchema, rng: () => number): any {
    const state: Record<string, any> = {};
    
    // Generate state based on intent parameters
    for (const key in intent.parameters) {
      state[key] = rng() * 10 - 5; // Random value in [-5, 5]
    }

    return state;
  }

  /**
   * Generate noisy action
   */
  private generateNoisyAction(intent: IntentSchema, rng: () => number): any {
    return {
      type: intent.type,
      magnitude: rng(),
      direction: rng() * Math.PI * 2,
    };
  }

  /**
   * Seeded random number generator
   */
  private seededRandom(seed: number): () => number {
    let state = seed;
    return () => {
      state = (state * 9301 + 49297) % 233280;
      return state / 233280;
    };
  }

  /**
   * Update model parameters (for learning)
   */
  updateParameters(key: string, values: number[]): void {
    this.modelParameters.set(key, values);
  }

  /**
   * Get model parameters
   */
  getParameters(): Map<string, number[]> {
    return new Map(this.modelParameters);
  }
}
