/**
 * SkillExecutor - Implements closed-loop transform
 * intent → plan → execute → outcome → belief
 */

import type {
  Skill,
  IntentSchema,
  SkillContext,
  Trajectory,
  SkillOutcome,
  BeliefState,
  ClosedLoopResult,
  EvaluationResult,
} from "./types";

/**
 * Executes skills in a closed-loop manner with belief updates
 */
export class SkillExecutor {
  private skill: Skill;

  constructor(skill: Skill) {
    this.skill = skill;
  }

  /**
   * Execute the full closed-loop: intent → plan → execute → outcome → belief
   */
  async executeClosedLoop(
    intent: IntentSchema,
    context: SkillContext
  ): Promise<ClosedLoopResult> {
    // 1. Intent → Plan: Generate trajectory from intent
    const plan = await this.generatePlan(intent, context);

    // 2. Plan → Execute: Execute the planned trajectory
    const outcome = await this.executeTrajectory(plan, intent, context);

    // 3. Outcome → Belief: Update beliefs based on outcome
    // Use the skill's current beliefs (which may have been updated from previous runs)
    const updatedBeliefs = await this.updateBeliefs(
      outcome,
      this.skill.beliefs
    );

    // Update skill's belief state
    this.skill.beliefs = updatedBeliefs;
    this.skill.metadata.updatedAt = Date.now();

    return {
      intent,
      plan,
      outcome,
      updatedBeliefs,
      timestamp: Date.now(),
    };
  }

  /**
   * Generate a plan (trajectory) from intent
   */
  private async generatePlan(
    intent: IntentSchema,
    context: SkillContext
  ): Promise<Trajectory> {
    return await this.skill.generator(intent, context);
  }

  /**
   * Execute a planned trajectory and evaluate the outcome
   */
  private async executeTrajectory(
    trajectory: Trajectory,
    intent: IntentSchema,
    context: SkillContext
  ): Promise<SkillOutcome> {
    // Simulate execution (in practice, this would interact with environment)
    const execution = await this.simulateExecution(trajectory, context);

    // Evaluate the executed trajectory
    const evaluation = await this.skill.evaluator(trajectory, intent, context);

    return {
      trajectory,
      evaluation,
      stateChanges: execution.stateChanges,
      timestamp: Date.now(),
    };
  }

  /**
   * Simulate execution of a trajectory
   * In practice, this would interact with the actual environment
   */
  private async simulateExecution(
    trajectory: Trajectory,
    context: SkillContext
  ): Promise<{ stateChanges: Record<string, any> }> {
    // Simple simulation: collect state changes from trajectory
    const stateChanges: Record<string, any> = {};

    for (const step of trajectory.steps) {
      if (step.state) {
        Object.assign(stateChanges, step.state);
      }
    }

    return { stateChanges };
  }

  /**
   * Update belief state based on execution outcome
   */
  private async updateBeliefs(
    outcome: SkillOutcome,
    currentBeliefs: BeliefState
  ): Promise<BeliefState> {
    const updatedBeliefs: BeliefState = {
      distributions: new Map(currentBeliefs.distributions),
      parameters: { ...currentBeliefs.parameters },
      confidence: { ...currentBeliefs.confidence },
      lastUpdate: Date.now(),
    };

    // Update confidence based on evaluation score
    const outcomeKey = outcome.evaluation.success ? "success" : "failure";
    const currentConfidence = updatedBeliefs.confidence[outcomeKey] || 0.5;
    
    // Simple exponential moving average update
    const alpha = 0.1; // learning rate
    const newConfidence = currentConfidence * (1 - alpha) + outcome.evaluation.score * alpha;
    updatedBeliefs.confidence[outcomeKey] = newConfidence;

    // Update parameters based on trajectory characteristics
    if (outcome.trajectory.metadata.endTime) {
      const duration = outcome.trajectory.metadata.endTime - outcome.trajectory.metadata.startTime;
      updatedBeliefs.parameters.avgDuration = 
        (updatedBeliefs.parameters.avgDuration || duration) * 0.9 + duration * 0.1;
    }

    updatedBeliefs.parameters.totalExecutions = 
      (updatedBeliefs.parameters.totalExecutions || 0) + 1;

    return updatedBeliefs;
  }

  /**
   * Get the current skill
   */
  getSkill(): Skill {
    return this.skill;
  }

  /**
   * Update the skill
   */
  updateSkill(skill: Skill): void {
    this.skill = skill;
  }
}
