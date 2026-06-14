import prisma from "@/lib/prisma";
import { route, notFound, badRequest } from "@/lib/http";
import { planScenes } from "@/lib/planning/engine";
import { chargeCredits, costFor } from "@/lib/credits";
import { createNotification } from "@/lib/notifications";
import { createLogger } from "@/lib/logger";
import type { Prisma } from "@prisma/client";

const logger = createLogger("api:plan");


export const POST = route(async ({ user, params }) => {
  const { id } = params;

  const project = await prisma.project.findFirst({ where: { id, userId: user.id } });
  if (!project) throw notFound("Project not found");
  if (!project.script) throw badRequest("Project has no script");

  const { story, scenes: scenePlans } = await planScenes(project.title, project.script);
  if (scenePlans.length === 0) throw badRequest("Script produced no scenes");

  
  await chargeCredits({
    userId: user.id,
    amount: costFor("script.generate"),
    reason: "script.generate",
    projectId: id,
    idempotencyKey: `plan:${id}:${project.updatedAt.getTime()}`,
  });

  
  const createdScenes = await prisma.$transaction(
    async (tx) => {
      await tx.scene.deleteMany({ where: { projectId: id } });
      const scenes = [];
      for (const plan of scenePlans) {
        scenes.push(
          await tx.scene.create({
            data: {
              projectId: id,
              sceneNumber: plan.scene,
              text: plan.text,
              startWord: plan.startWord,
              endWord: plan.endWord,
              visualType: plan.visualType,
              entities: plan.entities as unknown as Prisma.InputJsonValue,
              locations: plan.locations as unknown as Prisma.InputJsonValue,
              mood: plan.mood,
              metadata: {
                searchQueries: plan.searchQueries,
                brief: plan.brief,
              } as unknown as Prisma.InputJsonValue,
            },
          })
        );
      }
      // Persist the whole-video understanding model so every downstream stage
      // (shot planning, retrieval, ranking, validation) shares the same context.
      const existingMeta = (project.metadata as Record<string, unknown>) || {};
      await tx.project.update({
        where: { id },
        data: {
          status: "PLANNING",
          metadata: { ...existingMeta, story } as unknown as Prisma.InputJsonValue,
        },
      });
      return scenes;
    },
    
    
    { timeout: 30_000, maxWait: 10_000 }
  );

  logger.info("planned scenes", { projectId: id, count: createdScenes.length });

  await createNotification(
    user.id,
    "Scene Planning Completed",
    `Your script for "${project.title}" was segmented into ${createdScenes.length} scenes.`,
    "success"
  );

  return { scenes: createdScenes, count: createdScenes.length };
});
