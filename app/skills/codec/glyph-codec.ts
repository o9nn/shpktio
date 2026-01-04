/**
 * GlyphCodec - Implements encoding/decoding for skills
 * R: skill → representation (encode)
 * R^-1: representation → skill (decode)
 */

import type { Skill, GlyphCodec } from "../core/types";

/**
 * Serializable representation of a skill
 */
export interface SkillRepresentation {
  id: string;
  name: string;
  description?: string;
  intentType: string;
  intentParameters: Record<string, any>;
  generatorConfig: {
    type: string;
    parameters: Record<string, any>;
  };
  evaluatorConfig: {
    type: string;
    criteria: Record<string, number>;
  };
  beliefs: {
    distributions: [string, number[]][];
    parameters: Record<string, any>;
    confidence: Record<string, number>;
    lastUpdate: number;
  };
  metadata: {
    createdAt: number;
    updatedAt: number;
    version: string;
  };
}

/**
 * Default glyph codec implementation
 */
export class DefaultGlyphCodec implements GlyphCodec<SkillRepresentation> {
  /**
   * Encode skill to serializable representation: R
   */
  async encode(skill: Skill): Promise<SkillRepresentation> {
    return {
      id: skill.id,
      name: skill.name,
      description: skill.description,
      intentType: skill.intentSchema.type,
      intentParameters: skill.intentSchema.parameters,
      generatorConfig: {
        type: "diffusion",
        parameters: {},
      },
      evaluatorConfig: {
        type: "default",
        criteria: {},
      },
      beliefs: {
        distributions: Array.from(skill.beliefs.distributions.entries()),
        parameters: skill.beliefs.parameters,
        confidence: skill.beliefs.confidence,
        lastUpdate: skill.beliefs.lastUpdate,
      },
      metadata: skill.metadata,
    };
  }

  /**
   * Decode representation to skill: R^-1
   */
  async decode(representation: SkillRepresentation): Promise<Skill> {
    // Import necessary components
    const { DiffusionGenerator } = await import("../core/diffusion-generator");
    const { SkillEvaluator } = await import("../evaluation/skill-evaluator");

    // Reconstruct generator
    const generator = new DiffusionGenerator();
    const generatorFn = async (intent: any, context: any, params?: any) => {
      return await generator.generate(intent, context, params);
    };

    // Reconstruct evaluator
    const evaluator = new SkillEvaluator(representation.evaluatorConfig.criteria);
    const evaluatorFn = async (trajectory: any, intent: any, context: any) => {
      return await evaluator.evaluate(trajectory, intent, context);
    };

    // Reconstruct beliefs
    const beliefs = {
      distributions: new Map(representation.beliefs.distributions),
      parameters: representation.beliefs.parameters,
      confidence: representation.beliefs.confidence,
      lastUpdate: representation.beliefs.lastUpdate,
    };

    // Create skill object
    const skill: Skill = {
      id: representation.id,
      name: representation.name,
      description: representation.description,
      intentSchema: {
        type: representation.intentType,
        parameters: representation.intentParameters,
      },
      generator: generatorFn,
      evaluator: evaluatorFn,
      codec: this,
      beliefs,
      metadata: representation.metadata,
    };

    return skill;
  }
}

/**
 * JSON-based glyph codec for easy serialization
 */
export class JsonGlyphCodec implements GlyphCodec<string> {
  private baseCodec: DefaultGlyphCodec;

  constructor() {
    this.baseCodec = new DefaultGlyphCodec();
  }

  /**
   * Encode skill to JSON string
   */
  async encode(skill: Skill): Promise<string> {
    const representation = await this.baseCodec.encode(skill);
    return JSON.stringify(representation, null, 2);
  }

  /**
   * Decode JSON string to skill
   */
  async decode(jsonString: string): Promise<Skill> {
    const representation = JSON.parse(jsonString) as SkillRepresentation;
    const skill = await this.baseCodec.decode(representation);
    
    // Update codec to use this JSON codec
    skill.codec = this;
    
    return skill;
  }
}

/**
 * Binary glyph codec for compact representation
 */
export class BinaryGlyphCodec implements GlyphCodec<Uint8Array> {
  private jsonCodec: JsonGlyphCodec;

  constructor() {
    this.jsonCodec = new JsonGlyphCodec();
  }

  /**
   * Encode skill to binary format
   */
  async encode(skill: Skill): Promise<Uint8Array> {
    const jsonString = await this.jsonCodec.encode(skill);
    const encoder = new TextEncoder();
    return encoder.encode(jsonString);
  }

  /**
   * Decode binary format to skill
   */
  async decode(binary: Uint8Array): Promise<Skill> {
    const decoder = new TextDecoder();
    const jsonString = decoder.decode(binary);
    const skill = await this.jsonCodec.decode(jsonString);
    
    // Update codec to use this binary codec
    skill.codec = this;
    
    return skill;
  }
}

/**
 * Codec factory for creating appropriate codecs
 */
export class CodecFactory {
  /**
   * Create a codec based on format type
   */
  static create(format: "default" | "json" | "binary"): GlyphCodec {
    switch (format) {
      case "json":
        return new JsonGlyphCodec();
      case "binary":
        return new BinaryGlyphCodec();
      case "default":
      default:
        return new DefaultGlyphCodec();
    }
  }
}
