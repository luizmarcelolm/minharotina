export async function onRequestError(
  error: unknown,
  request: { path: string },
  context: { routePath: string },
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logError } = await import("./server/errors");
  const err = error instanceof Error ? error : new Error(String(error));
  const cause = err.cause instanceof Error ? err.cause.message : "";
  await logError({
    source: "server",
    route: context.routePath || request.path,
    message: cause ? `${err.message} | causa: ${cause}` : err.message,
    stack: err.stack,
  });
}
