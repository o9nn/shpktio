/**
 * Tests for skill library and composition
 */

import { describe, it, expect, beforeEach } from "vitest";
import { SkillLibrary } from "~/skills/library/skill-library";
import { createSkill } from "~/skills/index";
import type { IntentSchema, SkillContext } from "~/skills/core/types";

describe("SkillLibrary - Learnable Library with Composition", () => {
  let library: SkillLibrary;
  let testContext: SkillContext;

  beforeEach(() => {
    library = new SkillLibrary();
    testContext = {
      environment: { test: "value" },
    };
  });

  describe("Library Management", () => {
    it("should add skills to library", async () => {
      const skill = await createSkill({
        id: "skill-1",
        name: "Test Skill",
        intentType: "test",
        intentParameters: {},
      });

      library.addSkill(skill);

      const retrieved = library.getSkill("skill-1");
      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe("skill-1");
    });

    it("should list all skills", async () => {
      const skill1 = await createSkill({
        id: "skill-1",
        name: "Skill 1",
        intentType: "type1",
        intentParameters: {},
      });

      const skill2 = await createSkill({
        id: "skill-2",
        name: "Skill 2",
        intentType: "type2",
        intentParameters: {},
      });

      library.addSkill(skill1);
      library.addSkill(skill2);

      const skills = library.listSkills();
      expect(skills.length).toBe(2);
    });

    it("should remove skills from library", async () => {
      const skill = await createSkill({
        id: "skill-1",
        name: "Test Skill",
        intentType: "test",
        intentParameters: {},
      });

      library.addSkill(skill);
      const removed = library.removeSkill("skill-1");

      expect(removed).toBe(true);
      expect(library.getSkill("skill-1")).toBeUndefined();
    });
  });

  describe("Tagging System", () => {
    it("should add skills with tags", async () => {
      const skill = await createSkill({
        id: "skill-1",
        name: "Navigation Skill",
        intentType: "navigate",
        intentParameters: {},
      });

      library.addSkill(skill, ["movement", "navigation"]);

      const byTag = library.searchByTag("navigation");
      expect(byTag.length).toBe(1);
      expect(byTag[0].id).toBe("skill-1");
    });

    it("should search skills by multiple tags", async () => {
      const skill1 = await createSkill({
        id: "skill-1",
        name: "Skill 1",
        intentType: "type1",
        intentParameters: {},
      });

      const skill2 = await createSkill({
        id: "skill-2",
        name: "Skill 2",
        intentType: "type2",
        intentParameters: {},
      });

      library.addSkill(skill1, ["tag1", "common"]);
      library.addSkill(skill2, ["tag2", "common"]);

      const byCommon = library.searchByTag("common");
      expect(byCommon.length).toBe(2);
    });
  });

  describe("Intent-Based Search", () => {
    it("should search skills by intent type", async () => {
      const skill1 = await createSkill({
        id: "skill-1",
        name: "Grasp Skill",
        intentType: "grasp",
        intentParameters: {},
      });

      const skill2 = await createSkill({
        id: "skill-2",
        name: "Navigate Skill",
        intentType: "navigate",
        intentParameters: {},
      });

      library.addSkill(skill1);
      library.addSkill(skill2);

      const graspSkills = library.searchByIntentType("grasp");
      expect(graspSkills.length).toBe(1);
      expect(graspSkills[0].intentSchema.type).toBe("grasp");
    });
  });

  describe("Skill Composition", () => {
    it("should compose skills with sequential strategy", async () => {
      const skill1 = await createSkill({
        id: "skill-1",
        name: "Skill 1",
        intentType: "step1",
        intentParameters: {},
      });

      const skill2 = await createSkill({
        id: "skill-2",
        name: "Skill 2",
        intentType: "step2",
        intentParameters: {},
      });

      library.addSkill(skill1);
      library.addSkill(skill2);

      const composition = library.composeSkills(
        "comp-1",
        "Composed Skill",
        ["skill-1", "skill-2"],
        "sequential"
      );

      expect(composition).toBeDefined();
      expect(composition.id).toBe("comp-1");
      expect(composition.strategy).toBe("sequential");
      expect(composition.baseSkills).toEqual(["skill-1", "skill-2"]);
    });

    it("should compose skills with parallel strategy", async () => {
      const skill1 = await createSkill({
        id: "skill-1",
        name: "Skill 1",
        intentType: "type1",
        intentParameters: {},
      });

      const skill2 = await createSkill({
        id: "skill-2",
        name: "Skill 2",
        intentType: "type2",
        intentParameters: {},
      });

      library.addSkill(skill1);
      library.addSkill(skill2);

      const composition = library.composeSkills(
        "comp-parallel",
        "Parallel Composition",
        ["skill-1", "skill-2"],
        "parallel"
      );

      expect(composition.strategy).toBe("parallel");
    });

    it("should throw error when composing non-existent skills", () => {
      expect(() => {
        library.composeSkills(
          "comp-1",
          "Invalid Composition",
          ["non-existent-skill"],
          "sequential"
        );
      }).toThrow();
    });
  });

  describe("Composed Skill Execution", () => {
    it("should execute sequential composition", async () => {
      const skill1 = await createSkill({
        id: "skill-1",
        name: "Skill 1",
        intentType: "test",
        intentParameters: {},
      });

      const skill2 = await createSkill({
        id: "skill-2",
        name: "Skill 2",
        intentType: "test",
        intentParameters: {},
      });

      library.addSkill(skill1);
      library.addSkill(skill2);

      library.composeSkills(
        "comp-seq",
        "Sequential",
        ["skill-1", "skill-2"],
        "sequential"
      );

      const intent: IntentSchema = {
        type: "test",
        parameters: {},
      };

      const trajectories = await library.executeComposed("comp-seq", intent, testContext);

      expect(Array.isArray(trajectories)).toBe(true);
      expect(trajectories.length).toBe(2);
    });

    it("should execute parallel composition", async () => {
      const skill1 = await createSkill({
        id: "skill-1",
        name: "Skill 1",
        intentType: "test",
        intentParameters: {},
      });

      const skill2 = await createSkill({
        id: "skill-2",
        name: "Skill 2",
        intentType: "test",
        intentParameters: {},
      });

      library.addSkill(skill1);
      library.addSkill(skill2);

      library.composeSkills(
        "comp-par",
        "Parallel",
        ["skill-1", "skill-2"],
        "parallel"
      );

      const intent: IntentSchema = {
        type: "test",
        parameters: {},
      };

      const trajectories = await library.executeComposed("comp-par", intent, testContext);

      expect(trajectories.length).toBe(2);
    });
  });

  describe("Library Import/Export", () => {
    it("should export library to JSON", async () => {
      const skill = await createSkill({
        id: "skill-1",
        name: "Test Skill",
        intentType: "test",
        intentParameters: {},
      });

      library.addSkill(skill, ["tag1"]);

      const exported = await library.exportLibrary();

      expect(typeof exported).toBe("string");
      expect(exported.length).toBeGreaterThan(0);

      const parsed = JSON.parse(exported);
      expect(parsed).toHaveProperty("skills");
      expect(parsed).toHaveProperty("tags");
    });

    it("should import library from JSON", async () => {
      const skill = await createSkill({
        id: "skill-1",
        name: "Test Skill",
        intentType: "test",
        intentParameters: {},
      });

      library.addSkill(skill, ["tag1"]);

      const exported = await library.exportLibrary();

      // Create new library and import
      const newLibrary = new SkillLibrary();
      await newLibrary.importLibrary(exported);

      const imported = newLibrary.getSkill("skill-1");
      expect(imported).toBeDefined();
      expect(imported?.name).toBe("Test Skill");
    });
  });

  describe("Library Statistics", () => {
    it("should provide library statistics", async () => {
      const skill1 = await createSkill({
        id: "skill-1",
        name: "Skill 1",
        intentType: "type1",
        intentParameters: {},
      });

      const skill2 = await createSkill({
        id: "skill-2",
        name: "Skill 2",
        intentType: "type2",
        intentParameters: {},
      });

      library.addSkill(skill1, ["tag1"]);
      library.addSkill(skill2, ["tag2"]);

      library.composeSkills("comp-1", "Comp", ["skill-1", "skill-2"], "sequential");

      const stats = library.getStats();

      expect(stats.totalSkills).toBe(2);
      expect(stats.totalCompositions).toBe(1);
      expect(stats.totalTags).toBe(2);
    });

    it("should clear library", async () => {
      const skill = await createSkill({
        id: "skill-1",
        name: "Test",
        intentType: "test",
        intentParameters: {},
      });

      library.addSkill(skill);
      library.clear();

      const stats = library.getStats();
      expect(stats.totalSkills).toBe(0);
    });
  });
});
