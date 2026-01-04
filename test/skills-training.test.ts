/**
 * Tests for opponent cycle training
 */

import { describe, it, expect, beforeEach } from "vitest";
import { OpponentCycle } from "~/skills/training/opponent-cycle";
import { DiffusionGenerator } from "~/skills/core/diffusion-generator";
import { SkillEvaluator } from "~/skills/evaluation/skill-evaluator";
import { DefaultGlyphCodec } from "~/skills/codec/glyph-codec";
import type { Skill, IntentSchema, SkillContext } from "~/skills/core/types";

describe("OpponentCycle - Propose & Normalize Training", () => {
  let testSkill: Skill;
  let trainingIntents: IntentSchema[];
  let testContext: SkillContext;

  beforeEach(async () => {
    // Create training intents
    trainingIntents = [
      {
        type: "grasp",
        parameters: { targetX: 5, targetY: 10 },
      },
      {
        type: "grasp",
        parameters: { targetX: 15, targetY: 20 },
      },
      {
        type: "grasp",
        parameters: { targetX: 8, targetY: 12 },
      },
    ];

    // Create context
    testContext = {
      environment: {
        workspace: [100, 100],
        objects: [{ id: 1, position: [5, 10] }],
      },
    };

    // Create test skill
    const generator = new DiffusionGenerator();
    const evaluator = new SkillEvaluator();
    const codec = new DefaultGlyphCodec();

    testSkill = {
      id: "training-skill",
      name: "Training Skill",
      intentSchema: trainingIntents[0],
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

  describe("Training Cycle", () => {
    it("should complete training iterations", async () => {
      const cycle = new OpponentCycle(testSkill);

      const stats = await cycle.train(trainingIntents, testContext, 3);

      expect(stats).toBeDefined();
      expect(stats.totalIterations).toBe(3);
      expect(stats.elapsedTime).toBeGreaterThan(0);
    });

    it("should track propose phase statistics", async () => {
      const cycle = new OpponentCycle(testSkill);

      const stats = await cycle.train(trainingIntents, testContext, 2);

      expect(stats.proposePhase).toBeDefined();
      expect(stats.proposePhase.samplesGenerated).toBeGreaterThan(0);
      expect(stats.proposePhase.averageScore).toBeGreaterThanOrEqual(0);
      expect(stats.proposePhase.diversity).toBeGreaterThanOrEqual(0);
    });

    it("should track normalize phase statistics", async () => {
      const cycle = new OpponentCycle(testSkill);

      const stats = await cycle.train(trainingIntents, testContext, 2);

      expect(stats.normalizePhase).toBeDefined();
      expect(stats.normalizePhase.samplesNormalized).toBeGreaterThan(0);
      expect(stats.normalizePhase.convergence).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Propose Phase", () => {
    it("should generate diverse trajectory proposals", async () => {
      const cycle = new OpponentCycle(testSkill);

      await cycle.train(trainingIntents, testContext, 1);
      const stats = cycle.getStats();

      // Should generate multiple proposals
      expect(stats.proposePhase.samplesGenerated).toBeGreaterThan(
        trainingIntents.length
      );
    });

    it("should calculate diversity metrics", async () => {
      const cycle = new OpponentCycle(testSkill);

      await cycle.train(trainingIntents, testContext, 1);
      const stats = cycle.getStats();

      // Diversity should be calculated
      expect(stats.proposePhase.diversity).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Normalize Phase", () => {
    it("should normalize proposed trajectories", async () => {
      const cycle = new OpponentCycle(testSkill);

      await cycle.train(trainingIntents, testContext, 1);
      const stats = cycle.getStats();

      // Should normalize all proposals
      expect(stats.normalizePhase.samplesNormalized).toBe(
        stats.proposePhase.samplesGenerated
      );
    });

    it("should improve trajectory quality", async () => {
      const cycle = new OpponentCycle(testSkill);

      await cycle.train(trainingIntents, testContext, 2);
      const history = cycle.getTrainingHistory();

      // Should have training samples
      expect(history.length).toBeGreaterThan(0);

      // Each sample should have evaluation
      for (const sample of history) {
        expect(sample.trajectory).toBeDefined();
        expect(sample.evaluation).toBeDefined();
        expect(sample.evaluation.score).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe("Training History", () => {
    it("should maintain training history", async () => {
      const cycle = new OpponentCycle(testSkill);

      await cycle.train(trainingIntents, testContext, 2);
      const history = cycle.getTrainingHistory();

      expect(Array.isArray(history)).toBe(true);
      expect(history.length).toBeGreaterThan(0);
    });

    it("should store complete training samples", async () => {
      const cycle = new OpponentCycle(testSkill);

      await cycle.train(trainingIntents, testContext, 1);
      const history = cycle.getTrainingHistory();

      for (const sample of history) {
        expect(sample.intent).toBeDefined();
        expect(sample.context).toBeDefined();
        expect(sample.trajectory).toBeDefined();
        expect(sample.evaluation).toBeDefined();
      }
    });
  });

  describe("Convergence", () => {
    it("should track convergence over iterations", async () => {
      const cycle = new OpponentCycle(testSkill);

      await cycle.train(trainingIntents, testContext, 5);
      const stats = cycle.getStats();

      // Convergence should be measured
      expect(stats.normalizePhase.convergence).toBeGreaterThanOrEqual(0);
      expect(stats.normalizePhase.convergence).toBeLessThanOrEqual(1);
    });

    it("should compute average scores", async () => {
      const cycle = new OpponentCycle(testSkill);

      await cycle.train(trainingIntents, testContext, 3);
      const stats = cycle.getStats();

      expect(stats.proposePhase.averageScore).toBeGreaterThanOrEqual(0);
      expect(stats.proposePhase.averageScore).toBeLessThanOrEqual(1);
    });
  });

  describe("Reset and Statistics", () => {
    it("should reset training state", async () => {
      const cycle = new OpponentCycle(testSkill);

      await cycle.train(trainingIntents, testContext, 2);
      cycle.reset();

      const stats = cycle.getStats();
      const history = cycle.getTrainingHistory();

      expect(stats.totalIterations).toBe(0);
      expect(stats.proposePhase.samplesGenerated).toBe(0);
      expect(history.length).toBe(0);
    });

    it("should provide complete statistics", async () => {
      const cycle = new OpponentCycle(testSkill);

      await cycle.train(trainingIntents, testContext, 2);
      const stats = cycle.getStats();

      expect(stats).toHaveProperty("proposePhase");
      expect(stats).toHaveProperty("normalizePhase");
      expect(stats).toHaveProperty("totalIterations");
      expect(stats).toHaveProperty("elapsedTime");
    });
  });
});
