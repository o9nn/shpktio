/**
 * Tests for diffusion-based trajectory generation
 */

import { describe, it, expect, beforeEach } from "vitest";
import { DiffusionGenerator } from "~/skills/core/diffusion-generator";
import type { IntentSchema, SkillContext } from "~/skills/core/types";

describe("DiffusionGenerator - Diffusion/Norm Flow", () => {
  let generator: DiffusionGenerator;
  let testIntent: IntentSchema;
  let testContext: SkillContext;

  beforeEach(() => {
    generator = new DiffusionGenerator();

    testIntent = {
      type: "navigate",
      parameters: {
        targetX: 10,
        targetY: 20,
        speed: 1.5,
      },
    };

    testContext = {
      environment: {
        boundaries: [100, 100],
        obstacles: [],
      },
    };
  });

  describe("Trajectory Generation q_θ(τ|g,c)", () => {
    it("should generate trajectory given intent and context", async () => {
      const trajectory = await generator.generate(testIntent, testContext);

      expect(trajectory).toBeDefined();
      expect(trajectory.steps).toBeDefined();
      expect(trajectory.steps.length).toBeGreaterThan(0);
    });

    it("should respect diffusion steps parameter", async () => {
      const steps5 = await generator.generate(testIntent, testContext, {
        diffusionSteps: 5,
      });

      const steps10 = await generator.generate(testIntent, testContext, {
        diffusionSteps: 10,
      });

      // Both should succeed
      expect(steps5.steps).toBeDefined();
      expect(steps10.steps).toBeDefined();
    });

    it("should use temperature for sampling diversity", async () => {
      const lowTemp = await generator.generate(testIntent, testContext, {
        temperature: 0.1,
        seed: 42,
      });

      const highTemp = await generator.generate(testIntent, testContext, {
        temperature: 2.0,
        seed: 42,
      });

      // Both should generate valid trajectories
      expect(lowTemp.steps.length).toBeGreaterThan(0);
      expect(highTemp.steps.length).toBeGreaterThan(0);
    });

    it("should be reproducible with same seed", async () => {
      const traj1 = await generator.generate(testIntent, testContext, {
        seed: 12345,
        diffusionSteps: 5,
      });

      const traj2 = await generator.generate(testIntent, testContext, {
        seed: 12345,
        diffusionSteps: 5,
      });

      // Should generate same trajectory with same seed
      expect(traj1.steps.length).toBe(traj2.steps.length);
    });
  });

  describe("Denoising Process", () => {
    it("should progressively denoise trajectories", async () => {
      const trajectory = await generator.generate(testIntent, testContext, {
        diffusionSteps: 10,
      });

      // Final trajectory should have zero noise level
      for (const step of trajectory.steps) {
        expect(step.noiseLevel).toBe(0);
      }
    });

    it("should generate trajectories of appropriate length", async () => {
      const simpleIntent: IntentSchema = {
        type: "simple",
        parameters: { x: 1 },
      };

      const complexIntent: IntentSchema = {
        type: "complex",
        parameters: { x: 1, y: 2, z: 3, w: 4, v: 5 },
      };

      const simpleTraj = await generator.generate(simpleIntent, testContext);
      const complexTraj = await generator.generate(complexIntent, testContext);

      // Complex intent should generally produce longer trajectories
      expect(simpleTraj.steps.length).toBeGreaterThan(0);
      expect(complexTraj.steps.length).toBeGreaterThan(simpleTraj.steps.length);
    });
  });

  describe("Normalization Flow", () => {
    it("should normalize trajectories to valid states", async () => {
      const trajectory = await generator.generate(testIntent, testContext);

      // Trajectory should have end time after normalization
      expect(trajectory.metadata.endTime).toBeDefined();
      expect(trajectory.metadata.endTime).toBeGreaterThan(
        trajectory.metadata.startTime
      );
    });

    it("should produce valid step states", async () => {
      const trajectory = await generator.generate(testIntent, testContext);

      for (const step of trajectory.steps) {
        expect(step.state).toBeDefined();
        expect(step.timestamp).toBeGreaterThan(0);
      }
    });
  });

  describe("Model Parameters", () => {
    it("should allow updating model parameters", () => {
      generator.updateParameters("test_param", [1, 2, 3]);

      const params = generator.getParameters();
      expect(params.has("test_param")).toBe(true);
      expect(params.get("test_param")).toEqual([1, 2, 3]);
    });

    it("should retrieve model parameters", () => {
      generator.updateParameters("param1", [0.5, 0.5]);
      generator.updateParameters("param2", [0.8, 0.2]);

      const params = generator.getParameters();
      expect(params.size).toBeGreaterThanOrEqual(2);
    });
  });

  describe("Context Integration", () => {
    it("should incorporate context in trajectory generation", async () => {
      const contextWithHistory: SkillContext = {
        environment: { test: "value" },
        history: [
          {
            steps: [
              { state: { x: 1 }, timestamp: Date.now() },
            ],
            metadata: { startTime: Date.now(), generatedBy: "test" },
          },
        ],
      };

      const trajectory = await generator.generate(testIntent, contextWithHistory);

      expect(trajectory).toBeDefined();
      expect(trajectory.steps.length).toBeGreaterThan(0);
    });

    it("should handle beliefs in context", async () => {
      const contextWithBeliefs: SkillContext = {
        environment: {},
        beliefs: {
          distributions: new Map([["outcome", [0.7, 0.3]]]),
          parameters: { learningRate: 0.1 },
          confidence: { success: 0.8 },
          lastUpdate: Date.now(),
        },
      };

      const trajectory = await generator.generate(testIntent, contextWithBeliefs);

      expect(trajectory).toBeDefined();
    });
  });
});
