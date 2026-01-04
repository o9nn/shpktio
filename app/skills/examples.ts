/**
 * Example: Complete usage of the skill-based learning system
 * Demonstrates closed-loop learning, training, and composition
 */

import {
  createSkill,
  SkillExecutor,
  OpponentCycle,
  SkillLibrary,
  AdaptiveNicheConstruction,
  type IntentSchema,
  type SkillContext,
  type EnvironmentState,
} from "~/skills";

/**
 * Example 1: Basic Skill Creation and Execution
 */
async function basicSkillExample() {
  console.log("=== Example 1: Basic Skill ===\n");

  // Create a grasping skill
  const graspSkill = await createSkill({
    id: "grasp-v1",
    name: "Object Grasping Skill",
    description: "Learns to grasp objects at various positions",
    intentType: "grasp",
    intentParameters: {
      targetX: 0,
      targetY: 0,
      force: 0.5,
    },
    evaluationCriteria: {
      successWeight: 0.6,
      efficiencyWeight: 0.2,
      smoothnessWeight: 0.2,
    },
  });

  // Define an intent
  const intent: IntentSchema = {
    type: "grasp",
    parameters: {
      targetX: 10,
      targetY: 15,
      force: 0.7,
    },
  };

  // Define context
  const context: SkillContext = {
    environment: {
      workspace: { width: 100, height: 100 },
      object: { id: "obj-1", position: [10, 15], size: 5 },
    },
  };

  // Execute closed-loop
  const executor = new SkillExecutor(graspSkill);
  const result = await executor.executeClosedLoop(intent, context);

  console.log("Intent:", intent.type, intent.parameters);
  console.log("Trajectory steps:", result.plan.steps.length);
  console.log("Evaluation score:", result.outcome.evaluation.score.toFixed(3));
  console.log("Success:", result.outcome.evaluation.success);
  console.log("Feedback:", result.outcome.evaluation.feedback);
  console.log("Updated beliefs:", result.updatedBeliefs.parameters);
  console.log();
}

/**
 * Example 2: Training with Opponent Cycle
 */
async function trainingExample() {
  console.log("=== Example 2: Training with Opponent Cycle ===\n");

  // Create skill
  const navigationSkill = await createSkill({
    id: "navigate-v1",
    name: "Navigation Skill",
    intentType: "navigate",
    intentParameters: {
      targetX: 0,
      targetY: 0,
    },
  });

  // Define training intents
  const trainingIntents: IntentSchema[] = [
    { type: "navigate", parameters: { targetX: 10, targetY: 20 } },
    { type: "navigate", parameters: { targetX: 30, targetY: 40 } },
    { type: "navigate", parameters: { targetX: 50, targetY: 60 } },
    { type: "navigate", parameters: { targetX: 25, targetY: 35 } },
  ];

  const context: SkillContext = {
    environment: {
      boundaries: [100, 100],
      obstacles: [
        { position: [20, 20], radius: 5 },
        { position: [40, 40], radius: 3 },
      ],
    },
  };

  // Train with opponent cycle
  const cycle = new OpponentCycle(navigationSkill);
  console.log("Training for 5 iterations...");
  const stats = await cycle.train(trainingIntents, context, 5);

  console.log("\nTraining Results:");
  console.log("- Total iterations:", stats.totalIterations);
  console.log("- Samples generated:", stats.proposePhase.samplesGenerated);
  console.log("- Average score:", stats.proposePhase.averageScore.toFixed(3));
  console.log("- Diversity:", stats.proposePhase.diversity.toFixed(3));
  console.log("- Convergence:", stats.normalizePhase.convergence.toFixed(3));
  console.log("- Time elapsed:", stats.elapsedTime, "ms");
  console.log();
}

/**
 * Example 3: Skill Library and Composition
 */
async function compositionExample() {
  console.log("=== Example 3: Skill Composition ===\n");

  // Create multiple skills
  const approachSkill = await createSkill({
    id: "approach",
    name: "Approach Object",
    intentType: "approach",
    intentParameters: { objectId: "" },
  });

  const graspSkill = await createSkill({
    id: "grasp",
    name: "Grasp Object",
    intentType: "grasp",
    intentParameters: { objectId: "", force: 0.5 },
  });

  const liftSkill = await createSkill({
    id: "lift",
    name: "Lift Object",
    intentType: "lift",
    intentParameters: { height: 0 },
  });

  // Create library
  const library = new SkillLibrary();

  // Add skills with tags
  library.addSkill(approachSkill, ["movement", "basic"]);
  library.addSkill(graspSkill, ["manipulation", "basic"]);
  library.addSkill(liftSkill, ["manipulation", "basic"]);

  console.log("Library stats:", library.getStats());

  // Compose into complex skill
  const composition = library.composeSkills(
    "pick-object",
    "Pick Object Task",
    ["approach", "grasp", "lift"],
    "sequential",
    "Complete task to pick up an object"
  );

  console.log("\nComposed skill:", composition.name);
  console.log("- Strategy:", composition.strategy);
  console.log("- Component skills:", composition.baseSkills);

  // Execute composition
  const intent: IntentSchema = {
    type: "pick",
    parameters: { objectId: "obj-1" },
  };

  const context: SkillContext = {
    environment: { objects: [{ id: "obj-1", position: [10, 10] }] },
  };

  const trajectories = await library.executeComposed(
    "pick-object",
    intent,
    context
  );

  console.log("\nExecution results:");
  console.log("- Trajectories generated:", trajectories.length);
  for (let i = 0; i < trajectories.length; i++) {
    console.log(`  - Skill ${i + 1}: ${trajectories[i].steps.length} steps`);
  }
  console.log();
}

/**
 * Example 4: Adaptive Niche Construction
 */
async function nicheConstructionExample() {
  console.log("=== Example 4: Adaptive Niche Construction ===\n");

  // Create skill
  const skill = await createSkill({
    id: "adapt-skill",
    name: "Adaptive Skill",
    intentType: "adapt",
    intentParameters: { goal: "" },
  });

  // Initialize environment
  let currentEnv: EnvironmentState = {
    id: "env-1",
    properties: {
      complexity: 0.5,
      stability: 0.8,
      resources: 0.6,
    },
    affordances: ["basic-actions"],
    constraints: {},
    timestamp: Date.now(),
  };

  // Create niche construction system
  const niche = new AdaptiveNicheConstruction({
    adaptationRate: 0.2,
    stabilityThreshold: 0.7,
    diffusionSteps: 5,
  });

  console.log("Initial environment:", currentEnv.properties);

  // Execute skill multiple times and adapt environment
  const executor = new SkillExecutor(skill);

  for (let i = 0; i < 3; i++) {
    const intent: IntentSchema = {
      type: "adapt",
      parameters: { goal: `step-${i}` },
    };

    const context: SkillContext = {
      environment: currentEnv.properties,
    };

    const result = await executor.executeClosedLoop(intent, context);

    // Shape environment based on outcome
    currentEnv = await niche.shapeEnvironment(
      currentEnv,
      result.plan,
      result.outcome.evaluation,
      intent
    );

    console.log(`\nAfter iteration ${i + 1}:`, currentEnv.properties);
    console.log("- Affordances:", currentEnv.affordances.length);
  }

  // Test bidirectional mapping
  console.log("\n--- Bidirectional Mapping ---");

  // Forward: plan → outcome
  const samplePlan = {
    steps: [
      { state: { complexity: 0.6 }, timestamp: Date.now() },
      { state: { complexity: 0.7 }, timestamp: Date.now() + 100 },
    ],
    metadata: { startTime: Date.now(), generatedBy: "test" },
  };

  const predictedEnv = await niche.planToOutcome(samplePlan, {
    environment: currentEnv.properties,
  });
  console.log("Predicted outcome:", predictedEnv.properties);

  // Backward: outcome → plan
  const desiredEnv: EnvironmentState = {
    id: "desired",
    properties: { complexity: 0.9, stability: 0.9 },
    affordances: [],
    constraints: {},
    timestamp: Date.now(),
  };

  const requiredPlan = await niche.outcomeToPlan(desiredEnv, {
    environment: currentEnv.properties,
  });
  console.log("Required plan steps:", requiredPlan.steps.length);
  console.log();
}

/**
 * Example 5: Complete Workflow
 */
async function completeWorkflowExample() {
  console.log("=== Example 5: Complete Workflow ===\n");

  // 1. Create skill
  const skill = await createSkill({
    id: "complete-skill",
    name: "Complete Task Skill",
    intentType: "task",
    intentParameters: { complexity: 1 },
    evaluationCriteria: {
      successWeight: 0.5,
      efficiencyWeight: 0.3,
      smoothnessWeight: 0.2,
    },
  });

  console.log("1. Created skill:", skill.name);

  // 2. Train skill
  const trainingIntents: IntentSchema[] = [
    { type: "task", parameters: { complexity: 1 } },
    { type: "task", parameters: { complexity: 2 } },
    { type: "task", parameters: { complexity: 3 } },
  ];

  const cycle = new OpponentCycle(skill);
  const stats = await cycle.train(
    trainingIntents,
    { environment: {} },
    3
  );

  console.log("2. Trained skill:", stats.totalIterations, "iterations");
  console.log("   - Average score:", stats.proposePhase.averageScore.toFixed(3));

  // 3. Add to library
  const library = new SkillLibrary();
  library.addSkill(skill, ["trained", "complete"]);

  console.log("3. Added to library");

  // 4. Export and re-import
  const exported = await library.exportLibrary();
  const newLibrary = new SkillLibrary();
  await newLibrary.importLibrary(exported);

  console.log("4. Exported and imported library");

  // 5. Execute skill
  const executor = new SkillExecutor(skill);
  const result = await executor.executeClosedLoop(
    { type: "task", parameters: { complexity: 2 } },
    { environment: {} }
  );

  console.log("5. Executed skill:");
  console.log("   - Success:", result.outcome.evaluation.success);
  console.log("   - Score:", result.outcome.evaluation.score.toFixed(3));
  console.log("   - Beliefs updated:", Object.keys(result.updatedBeliefs.parameters).length);
  console.log();
}

/**
 * Run all examples
 */
async function runAllExamples() {
  console.log("╔═══════════════════════════════════════════════╗");
  console.log("║  Skill-Based Learning System - Examples      ║");
  console.log("╚═══════════════════════════════════════════════╝\n");

  try {
    await basicSkillExample();
    await trainingExample();
    await compositionExample();
    await nicheConstructionExample();
    await completeWorkflowExample();

    console.log("✅ All examples completed successfully!");
  } catch (error) {
    console.error("❌ Error running examples:", error);
  }
}

// Export for use in other modules
export {
  basicSkillExample,
  trainingExample,
  compositionExample,
  nicheConstructionExample,
  completeWorkflowExample,
  runAllExamples,
};

// Run examples if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runAllExamples();
}
