/**
 * Skills System - Main entry point
 * Closed-loop skill learning with diffusion-based trajectory generation
 */

// Core types
export type {
  IntentSchema,
  Trajectory,
  TrajectoryStep,
  SkillContext,
  BeliefState,
  EvaluationResult,
  SkillOutcome,
  TrajectoryGenerator,
  TrajectoryEvaluator,
  GeneratorParameters,
  GlyphCodec,
  Skill,
  ClosedLoopResult,
} from "./core/types";

// Core components
export { SkillExecutor } from "./core/skill-executor";
export { DiffusionGenerator } from "./core/diffusion-generator";
export {
  AdaptiveNicheConstruction,
  type EnvironmentState,
  type NicheParameters,
  type PlanInferenceMap,
} from "./core/adaptive-niche-construction";

// Training
export {
  OpponentCycle,
  type TrainingSample,
  type TrainingStats,
} from "./training/opponent-cycle";

// Evaluation
export {
  SkillEvaluator,
  type EvaluationCriteria,
} from "./evaluation/skill-evaluator";

// Codec
export {
  DefaultGlyphCodec,
  JsonGlyphCodec,
  BinaryGlyphCodec,
  CodecFactory,
  type SkillRepresentation,
} from "./codec/glyph-codec";

// Library
export {
  SkillLibrary,
  type ComposedSkill,
  type CompositionStrategy,
} from "./library/skill-library";

// Factory function for creating a complete skill
export async function createSkill(config: {
  id: string;
  name: string;
  description?: string;
  intentType: string;
  intentParameters: Record<string, any>;
  evaluationCriteria?: Partial<import("./evaluation/skill-evaluator").EvaluationCriteria>;
  codecFormat?: "default" | "json" | "binary";
}): Promise<import("./core/types").Skill> {
  const { DiffusionGenerator } = await import("./core/diffusion-generator");
  const { SkillEvaluator } = await import("./evaluation/skill-evaluator");
  const { CodecFactory } = await import("./codec/glyph-codec");

  const generator = new DiffusionGenerator();
  const evaluator = new SkillEvaluator(config.evaluationCriteria);
  const codec = CodecFactory.create(config.codecFormat || "default");

  return {
    id: config.id,
    name: config.name,
    description: config.description,
    intentSchema: {
      type: config.intentType,
      parameters: config.intentParameters,
    },
    generator: async (intent, context, params) => {
      return await generator.generate(intent, context, params);
    },
    evaluator: async (trajectory, intent, context) => {
      return await evaluator.evaluate(trajectory, intent, context);
    },
    codec,
    beliefs: {
      distributions: new Map(),
      parameters: {},
      confidence: {},
      lastUpdate: Date.now(),
    },
    metadata: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      version: "1.0.0",
    },
  };
}
