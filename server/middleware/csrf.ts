export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname;
  const method = getMethod(event);

  if (!path.startsWith("/api/")) {
    return;
  }

  const safeMethods = ["GET", "HEAD", "OPTIONS"];

  if (safeMethods.includes(method)) {
    return;
  }

  const config = useRuntimeConfig(event);
  const trustedOrigin = new URL(config.appUrl).origin;
  const origin = getRequestHeader(event, "origin");

  if (!origin || origin !== trustedOrigin) {
    throw createError({
      statusCode: 403,
      statusMessage: "Invalid request origin",
    });
  }
});
