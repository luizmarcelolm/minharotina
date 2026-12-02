export async function onRequestError(
  error: unknown,
  request: { path: string },
  context: { routePath: string },
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logError } = await import("./server/errors");
  const err = error instanceof Error ? error : new Error(String(error));
  await logError({
    source: "server",
    route: context.routePath || request.path,
    message: err.message,
    stack: err.stack,
  });
}
