/**
 * SkillLibrary - Manages a collection of learnable skills with composition support
 */

import type { Skill, IntentSchema, SkillContext, Trajectory } from "../core/types";

/**
 * Skill composition strategy
 */
export type CompositionStrategy = "sequential" | "parallel" | "conditional";

/**
 * Composed skill definition
 */
export interface ComposedSkill {
  id: string;
  name: string;
  description?: string;
  baseSkills: string[]; // IDs of component skills
  strategy: CompositionStrategy;
  conditions?: Record<string, any>;
}

/**
 * Library for managing skills with composition support
 */
export class SkillLibrary {
  private skills: Map<string, Skill>;
  private compositions: Map<string, ComposedSkill>;
  private tags: Map<string, Set<string>>; // tag -> skill IDs

  constructor() {
    this.skills = new Map();
    this.compositions = new Map();
    this.tags = new Map();
  }

  /**
   * Add a skill to the library
   */
  addSkill(skill: Skill, tags: string[] = []): void {
    this.skills.set(skill.id, skill);

    // Add tags
    for (const tag of tags) {
      if (!this.tags.has(tag)) {
        this.tags.set(tag, new Set());
      }
      this.tags.get(tag)!.add(skill.id);
    }
  }

  /**
   * Get a skill by ID
   */
  getSkill(id: string): Skill | undefined {
    return this.skills.get(id);
  }

  /**
   * Remove a skill from the library
   */
  removeSkill(id: string): boolean {
    // Remove from tags
    for (const tagSet of this.tags.values()) {
      tagSet.delete(id);
    }

    // Remove from compositions that use this skill
    for (const [compId, comp] of this.compositions.entries()) {
      if (comp.baseSkills.includes(id)) {
        this.compositions.delete(compId);
      }
    }

    return this.skills.delete(id);
  }

  /**
   * List all skills
   */
  listSkills(): Skill[] {
    return Array.from(this.skills.values());
  }

  /**
   * Search skills by tag
   */
  searchByTag(tag: string): Skill[] {
    const skillIds = this.tags.get(tag);
    if (!skillIds) return [];

    return Array.from(skillIds)
      .map(id => this.skills.get(id))
      .filter((skill): skill is Skill => skill !== undefined);
  }

  /**
   * Search skills by intent type
   */
  searchByIntentType(type: string): Skill[] {
    return Array.from(this.skills.values()).filter(
      skill => skill.intentSchema.type === type
    );
  }

  /**
   * Compose multiple skills into a new skill
   */
  composeSkills(
    id: string,
    name: string,
    skillIds: string[],
    strategy: CompositionStrategy,
    description?: string
  ): ComposedSkill {
    // Validate that all skills exist
    for (const skillId of skillIds) {
      if (!this.skills.has(skillId)) {
        throw new Error(`Skill ${skillId} not found in library`);
      }
    }

    const composition: ComposedSkill = {
      id,
      name,
      description,
      baseSkills: skillIds,
      strategy,
    };

    this.compositions.set(id, composition);
    return composition;
  }

  /**
   * Get a composed skill
   */
  getComposition(id: string): ComposedSkill | undefined {
    return this.compositions.get(id);
  }

  /**
   * Execute a composed skill
   */
  async executeComposed(
    compositionId: string,
    intent: IntentSchema,
    context: SkillContext
  ): Promise<Trajectory[]> {
    const composition = this.compositions.get(compositionId);
    if (!composition) {
      throw new Error(`Composition ${compositionId} not found`);
    }

    const skills = composition.baseSkills
      .map(id => this.skills.get(id))
      .filter((skill): skill is Skill => skill !== undefined);

    switch (composition.strategy) {
      case "sequential":
        return await this.executeSequential(skills, intent, context);
      case "parallel":
        return await this.executeParallel(skills, intent, context);
      case "conditional":
        return await this.executeConditional(skills, intent, context, composition.conditions);
      default:
        throw new Error(`Unknown composition strategy: ${composition.strategy}`);
    }
  }

  /**
   * Execute skills sequentially
   */
  private async executeSequential(
    skills: Skill[],
    intent: IntentSchema,
    context: SkillContext
  ): Promise<Trajectory[]> {
    const trajectories: Trajectory[] = [];
    let currentContext = context;

    for (const skill of skills) {
      const trajectory = await skill.generator(intent, currentContext);
      trajectories.push(trajectory);

      // Update context with trajectory results
      currentContext = {
        ...currentContext,
        history: [...(currentContext.history || []), trajectory],
      };
    }

    return trajectories;
  }

  /**
   * Execute skills in parallel
   */
  private async executeParallel(
    skills: Skill[],
    intent: IntentSchema,
    context: SkillContext
  ): Promise<Trajectory[]> {
    const promises = skills.map(skill => skill.generator(intent, context));
    return await Promise.all(promises);
  }

  /**
   * Execute skills conditionally
   */
  private async executeConditional(
    skills: Skill[],
    intent: IntentSchema,
    context: SkillContext,
    conditions?: Record<string, any>
  ): Promise<Trajectory[]> {
    const trajectories: Trajectory[] = [];

    for (let i = 0; i < skills.length; i++) {
      const skill = skills[i];
      
      // Check condition for this skill
      const conditionKey = `skill_${i}`;
      const shouldExecute = this.evaluateCondition(
        conditions?.[conditionKey],
        context
      );

      if (shouldExecute) {
        const trajectory = await skill.generator(intent, context);
        trajectories.push(trajectory);

        // Update context
        context = {
          ...context,
          history: [...(context.history || []), trajectory],
        };
      }
    }

    return trajectories;
  }

  /**
   * Evaluate a condition
   */
  private evaluateCondition(condition: any, context: SkillContext): boolean {
    if (!condition) return true;

    // Simple condition evaluation
    if (typeof condition === "boolean") return condition;
    
    if (typeof condition === "function") {
      return condition(context);
    }

    return true;
  }

  /**
   * Export library to JSON
   */
  async exportLibrary(): Promise<string> {
    const { JsonGlyphCodec } = await import("../codec/glyph-codec");
    const codec = new JsonGlyphCodec();

    const encodedSkills: Record<string, string> = {};
    
    for (const [id, skill] of this.skills.entries()) {
      encodedSkills[id] = await codec.encode(skill);
    }

    const libraryData = {
      skills: encodedSkills,
      compositions: Array.from(this.compositions.entries()),
      tags: Array.from(this.tags.entries()).map(([tag, ids]) => ({
        tag,
        skillIds: Array.from(ids),
      })),
    };

    return JSON.stringify(libraryData, null, 2);
  }

  /**
   * Import library from JSON
   */
  async importLibrary(jsonString: string): Promise<void> {
    const { JsonGlyphCodec } = await import("../codec/glyph-codec");
    const codec = new JsonGlyphCodec();

    const libraryData = JSON.parse(jsonString);

    // Import skills
    for (const [id, encodedSkill] of Object.entries(libraryData.skills)) {
      const skill = await codec.decode(encodedSkill as string);
      this.skills.set(id, skill);
    }

    // Import compositions
    for (const [id, composition] of libraryData.compositions) {
      this.compositions.set(id, composition);
    }

    // Import tags
    for (const { tag, skillIds } of libraryData.tags) {
      this.tags.set(tag, new Set(skillIds));
    }
  }

  /**
   * Get library statistics
   */
  getStats(): {
    totalSkills: number;
    totalCompositions: number;
    totalTags: number;
  } {
    return {
      totalSkills: this.skills.size,
      totalCompositions: this.compositions.size,
      totalTags: this.tags.size,
    };
  }

  /**
   * Clear the library
   */
  clear(): void {
    this.skills.clear();
    this.compositions.clear();
    this.tags.clear();
  }
}
