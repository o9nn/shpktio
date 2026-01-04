/**
 * Tests for core skill types and closed-loop execution
 */

import { describe, it, expect, beforeEach } from "vitest";
import { SkillExecutor } from "~/skills/core/skill-executor";
import { DiffusionGenerator } from "~/skills/core/diffusion-generator";
import { SkillEvaluator } from "~/skills/evaluation/skill-evaluator";
import { DefaultGlyphCodec } from "~/skills/codec/glyph-codec";
import type { Skill, IntentSchema, SkillContext } from "~/skills/core/types";

describe("Skill Core System", () => {
  let testSkill: Skill;
  let testIntent: IntentSchema;
  let testContext: SkillContext;

  beforeEach(async () => {
    // Create test intent
    testIntent = {
      type: "grasp",
      parameters: {
        targetX: 5,
        targetY: 10,
        force: 0.8,
      },
    };

    // Create test context
    testContext = {
      environment: {
        objectPosition: [5, 10],
        obstacles: [],
      },
      beliefs: {
        distributions: new Map(),
        parameters: {},
        confidence: {},
        lastUpdate: Date.now(),
      },
    };

    // Create test skill
    const generator = new DiffusionGenerator();
    const evaluator = new SkillEvaluator();
    const codec = new DefaultGlyphCodec();

    testSkill = {
      id: "test-skill-1",
      name: "Test Grasp Skill",
      description: "A test skill for grasping objects",
      intentSchema: testIntent,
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
  });

  describe("SkillExecutor - Closed-Loop Transform", () => {
    it("should execute complete closed-loop: intent → plan → execute → outcome → belief", async () => {
      const executor = new SkillExecutor(testSkill);

      const result = await executor.executeClosedLoop(testIntent, testContext);

      // Verify all stages completed
      expect(result.intent).toBeDefined();
      expect(result.intent.type).toBe("grasp");
      
      expect(result.plan).toBeDefined();
      expect(result.plan.steps).toBeDefined();
      expect(result.plan.steps.length).toBeGreaterThan(0);
      
      expect(result.outcome).toBeDefined();
      expect(result.outcome.trajectory).toBeDefined();
      expect(result.outcome.evaluation).toBeDefined();
      
      expect(result.updatedBeliefs).toBeDefined();
      expect(result.updatedBeliefs.lastUpdate).toBeGreaterThan(0);
      
      expect(result.timestamp).toBeGreaterThan(0);
    });

    it("should update beliefs based on execution outcome", async () => {
      const executor = new SkillExecutor(testSkill);

      const initialConfidence = testSkill.beliefs.confidence;
      const result = await executor.executeClosedLoop(testIntent, testContext);

      // Beliefs should be updated
      expect(result.updatedBeliefs).not.toEqual(initialConfidence);
      expect(result.updatedBeliefs.parameters.totalExecutions).toBe(1);
    });

    it("should handle multiple sequential executions", async () => {
      const executor = new SkillExecutor(testSkill);

      const result1 = await executor.executeClosedLoop(testIntent, testContext);
      
      // Add small delay to ensure timestamp difference
      await new Promise(resolve => setTimeout(resolve, 10));
      
      const result2 = await executor.executeClosedLoop(testIntent, testContext);

      expect(result2.updatedBeliefs.parameters.totalExecutions).toBe(2);
      expect(result2.timestamp).toBeGreaterThan(result1.timestamp);
    });
  });

  describe("Intent Schema", () => {
    it("should properly structure typed intents", () => {
      expect(testIntent.type).toBe("grasp");
      expect(testIntent.parameters).toHaveProperty("targetX");
      expect(testIntent.parameters).toHaveProperty("targetY");
      expect(testIntent.parameters).toHaveProperty("force");
    });

    it("should support context information", () => {
      const intentWithContext: IntentSchema = {
        type: "navigate",
        parameters: { destination: [10, 20] },
        context: { urgency: "high", obstacles: [] },
      };

      expect(intentWithContext.context).toBeDefined();
      expect(intentWithContext.context?.urgency).toBe("high");
    });
  });

  describe("Trajectory Generation", () => {
    it("should generate valid trajectories", async () => {
      const trajectory = await testSkill.generator(testIntent, testContext);

      expect(trajectory).toBeDefined();
      expect(trajectory.steps).toBeDefined();
      expect(Array.isArray(trajectory.steps)).toBe(true);
      expect(trajectory.steps.length).toBeGreaterThan(0);
      
      expect(trajectory.metadata).toBeDefined();
      expect(trajectory.metadata.startTime).toBeGreaterThan(0);
      expect(trajectory.metadata.generatedBy).toBeDefined();
    });

    it("should generate trajectories with proper step structure", async () => {
      const trajectory = await testSkill.generator(testIntent, testContext);

      for (const step of trajectory.steps) {
        expect(step.state).toBeDefined();
        expect(step.timestamp).toBeGreaterThan(0);
      }
    });
  });

  describe("Trajectory Evaluation", () => {
    it("should evaluate trajectories and return valid results", async () => {
      const trajectory = await testSkill.generator(testIntent, testContext);
      const evaluation = await testSkill.evaluator(trajectory, testIntent, testContext);

      expect(evaluation).toBeDefined();
      expect(evaluation.score).toBeGreaterThanOrEqual(0);
      expect(evaluation.score).toBeLessThanOrEqual(1);
      expect(typeof evaluation.success).toBe("boolean");
      expect(evaluation.metrics).toBeDefined();
    });

    it("should provide detailed metrics", async () => {
      const trajectory = await testSkill.generator(testIntent, testContext);
      const evaluation = await testSkill.evaluator(trajectory, testIntent, testContext);

      expect(evaluation.metrics).toHaveProperty("success");
      expect(evaluation.metrics).toHaveProperty("efficiency");
      expect(evaluation.metrics).toHaveProperty("smoothness");
    });

    it("should provide feedback", async () => {
      const trajectory = await testSkill.generator(testIntent, testContext);
      const evaluation = await testSkill.evaluator(trajectory, testIntent, testContext);

      expect(evaluation.feedback).toBeDefined();
      expect(typeof evaluation.feedback).toBe("string");
      expect(evaluation.feedback!.length).toBeGreaterThan(0);
    });
  });

  describe("Belief State Updates", () => {
    it("should maintain belief state structure", () => {
      expect(testSkill.beliefs).toBeDefined();
      expect(testSkill.beliefs.distributions).toBeInstanceOf(Map);
      expect(testSkill.beliefs.parameters).toBeDefined();
      expect(testSkill.beliefs.confidence).toBeDefined();
      expect(testSkill.beliefs.lastUpdate).toBeGreaterThan(0);
    });

    it("should update confidence after execution", async () => {
      const executor = new SkillExecutor(testSkill);
      const result = await executor.executeClosedLoop(testIntent, testContext);

      const outcomeKey = result.outcome.evaluation.success ? "success" : "failure";
      expect(result.updatedBeliefs.confidence[outcomeKey]).toBeDefined();
      expect(typeof result.updatedBeliefs.confidence[outcomeKey]).toBe("number");
    });
  });
});
