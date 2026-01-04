/**
 * AdaptiveNicheConstruction - Environment shaping based on skill execution
 * Implements Stable Diffusion-inspired environment generation
 * Bidirectional mapping: generate plan <-> change inference
 */

import type {
  SkillContext,
  Trajectory,
  IntentSchema,
  EvaluationResult,
} from "../core/types";

/**
 * Environment state representation
 */
export interface EnvironmentState {
  id: string;
  properties: Record<string, any>;
  affordances: string[]; // Available actions/skills
  constraints: Record<string, any>;
  timestamp: number;
}

/**
 * Niche construction parameters
 */
export interface NicheParameters {
  /** Adaptation rate for environment changes */
  adaptationRate: number;
  /** Stability threshold to resist change */
  stabilityThreshold: number;
  /** Diffusion steps for environment generation */
  diffusionSteps: number;
}

/**
 * Planning-inference mapping
 */
export interface PlanInferenceMap {
  /** Forward: plan → expected outcome */
  forward: (plan: Trajectory, context: SkillContext) => Promise<EnvironmentState>;
  /** Backward: desired outcome → required plan */
  backward: (desired: EnvironmentState, context: SkillContext) => Promise<Trajectory>;
}

/**
 * Adaptive niche construction system
 */
export class AdaptiveNicheConstruction {
  private environmentHistory: EnvironmentState[] = [];
  private parameters: NicheParameters;
  private planInferenceMap: PlanInferenceMap;

  constructor(
    parameters: Partial<NicheParameters> = {},
    customMapping?: PlanInferenceMap
  ) {
    this.parameters = {
      adaptationRate: 0.1,
      stabilityThreshold: 0.7,
      diffusionSteps: 5,
      ...parameters,
    };

    this.planInferenceMap = customMapping || this.createDefaultMapping();
  }

  /**
   * Shape environment based on skill execution outcomes
   */
  async shapeEnvironment(
    currentEnv: EnvironmentState,
    trajectory: Trajectory,
    evaluation: EvaluationResult,
    intent: IntentSchema
  ): Promise<EnvironmentState> {
    // Determine how much to adapt based on evaluation
    const adaptationStrength = this.calculateAdaptationStrength(
      evaluation,
      currentEnv
    );

    // Generate new environment through diffusion process
    const shapedEnv = await this.diffuseEnvironment(
      currentEnv,
      trajectory,
      adaptationStrength
    );

    // Store in history
    this.environmentHistory.push(shapedEnv);

    return shapedEnv;
  }

  /**
   * Calculate adaptation strength based on evaluation
   */
  private calculateAdaptationStrength(
    evaluation: EvaluationResult,
    currentEnv: EnvironmentState
  ): number {
    // Higher adaptation for failed attempts
    const baseStrength = evaluation.success ? 0.2 : 0.8;
    
    // Reduce adaptation if environment is stable
    const stability = this.measureStability(currentEnv);
    const stabilityFactor = stability > this.parameters.stabilityThreshold ? 0.5 : 1.0;

    return baseStrength * stabilityFactor * this.parameters.adaptationRate;
  }

  /**
   * Measure environment stability
   */
  private measureStability(env: EnvironmentState): number {
    if (this.environmentHistory.length < 2) return 1.0;

    // Compare with recent history
    const recentEnvs = this.environmentHistory.slice(-3);
    let stability = 1.0;

    for (const historyEnv of recentEnvs) {
      const similarity = this.calculateEnvironmentSimilarity(env, historyEnv);
      stability = Math.min(stability, similarity);
    }

    return stability;
  }

  /**
   * Calculate similarity between environments
   */
  private calculateEnvironmentSimilarity(
    env1: EnvironmentState,
    env2: EnvironmentState
  ): number {
    let similarity = 0;
    let comparisons = 0;

    // Compare properties
    const allKeys = new Set([
      ...Object.keys(env1.properties),
      ...Object.keys(env2.properties),
    ]);

    for (const key of allKeys) {
      const v1 = env1.properties[key];
      const v2 = env2.properties[key];

      if (typeof v1 === "number" && typeof v2 === "number") {
        const diff = Math.abs(v1 - v2);
        similarity += Math.exp(-diff);
        comparisons++;
      } else if (v1 === v2) {
        similarity += 1;
        comparisons++;
      }
    }

    return comparisons > 0 ? similarity / comparisons : 0;
  }

  /**
   * Diffuse environment through stable diffusion process
   */
  private async diffuseEnvironment(
    currentEnv: EnvironmentState,
    trajectory: Trajectory,
    adaptationStrength: number
  ): Promise<EnvironmentState> {
    let envState = { ...currentEnv };

    // Apply diffusion steps
    for (let step = 0; step < this.parameters.diffusionSteps; step++) {
      envState = await this.diffusionStep(
        envState,
        trajectory,
        adaptationStrength,
        step / this.parameters.diffusionSteps
      );
    }

    return {
      ...envState,
      timestamp: Date.now(),
    };
  }

  /**
   * Single diffusion step
   */
  private async diffusionStep(
    env: EnvironmentState,
    trajectory: Trajectory,
    adaptationStrength: number,
    progress: number
  ): Promise<EnvironmentState> {
    const newProperties: Record<string, any> = {};

    // Apply trajectory influence to environment
    for (const key in env.properties) {
      const currentValue = env.properties[key];
      
      if (typeof currentValue === "number") {
        // Extract influence from trajectory
        const influence = this.extractTrajectoryInfluence(trajectory, key);
        
        // Blend with current value based on adaptation strength
        const blend = (1 - adaptationStrength) * currentValue + 
                      adaptationStrength * influence;
        
        newProperties[key] = blend;
      } else {
        newProperties[key] = currentValue;
      }
    }

    // Update affordances based on new properties
    const newAffordances = this.updateAffordances(newProperties, env.affordances);

    return {
      ...env,
      properties: newProperties,
      affordances: newAffordances,
    };
  }

  /**
   * Extract influence from trajectory for a property
   */
  private extractTrajectoryInfluence(trajectory: Trajectory, key: string): number {
    let totalInfluence = 0;
    let count = 0;

    for (const step of trajectory.steps) {
      if (step.state && key in step.state) {
        totalInfluence += step.state[key];
        count++;
      }
    }

    return count > 0 ? totalInfluence / count : 0;
  }

  /**
   * Update environment affordances based on properties
   */
  private updateAffordances(
    properties: Record<string, any>,
    currentAffordances: string[]
  ): string[] {
    const affordances = new Set(currentAffordances);

    // Add affordances based on property thresholds
    for (const [key, value] of Object.entries(properties)) {
      if (typeof value === "number") {
        if (value > 0.8) {
          affordances.add(`high_${key}`);
        } else if (value < 0.2) {
          affordances.add(`low_${key}`);
        }
      }
    }

    return Array.from(affordances);
  }

  /**
   * Forward mapping: plan → expected outcome
   */
  async planToOutcome(
    plan: Trajectory,
    context: SkillContext
  ): Promise<EnvironmentState> {
    return await this.planInferenceMap.forward(plan, context);
  }

  /**
   * Backward mapping: desired outcome → required plan
   */
  async outcomeToPlan(
    desired: EnvironmentState,
    context: SkillContext
  ): Promise<Trajectory> {
    return await this.planInferenceMap.backward(desired, context);
  }

  /**
   * Create default planning-inference mapping
   */
  private createDefaultMapping(): PlanInferenceMap {
    return {
      forward: async (plan: Trajectory, context: SkillContext) => {
        // Predict outcome from plan
        const properties: Record<string, any> = {};

        for (const step of plan.steps) {
          Object.assign(properties, step.state);
        }

        return {
          id: `predicted_${Date.now()}`,
          properties,
          affordances: ["predicted"],
          constraints: {},
          timestamp: Date.now(),
        };
      },

      backward: async (desired: EnvironmentState, context: SkillContext) => {
        // Generate plan to reach desired state
        const steps = [];
        const currentProps = context.environment;
        
        // Simple interpolation between current and desired
        const numSteps = 5;
        for (let i = 0; i <= numSteps; i++) {
          const t = i / numSteps;
          const interpolatedState: Record<string, any> = {};

          for (const key in desired.properties) {
            const current = currentProps[key] || 0;
            const target = desired.properties[key];
            
            if (typeof target === "number") {
              interpolatedState[key] = current * (1 - t) + target * t;
            } else {
              interpolatedState[key] = i === numSteps ? target : current;
            }
          }

          steps.push({
            state: interpolatedState,
            timestamp: Date.now() + i * 100,
          });
        }

        return {
          steps,
          metadata: {
            startTime: Date.now(),
            generatedBy: "niche-construction-backward",
          },
        };
      },
    };
  }

  /**
   * Get environment history
   */
  getHistory(): EnvironmentState[] {
    return [...this.environmentHistory];
  }

  /**
   * Clear history
   */
  clearHistory(): void {
    this.environmentHistory = [];
  }

  /**
   * Update parameters
   */
  updateParameters(params: Partial<NicheParameters>): void {
    this.parameters = { ...this.parameters, ...params };
  }

  /**
   * Get current parameters
   */
  getParameters(): NicheParameters {
    return { ...this.parameters };
  }
}
