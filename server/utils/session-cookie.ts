import type { H3Event } from "h3";

export const setSessionCookie = (
  event: H3Event,
  token: string,
  maxAge: number,
) => {
  const config = useRuntimeConfig(event);

  setCookie(event, config.session.cookieName, token, {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
};

export const getSessionCookie = (event: H3Event) => {
  const config = useRuntimeConfig(event);

  return getCookie(event, config.session.cookieName);
};

export const deleteSessionCookie = (event: H3Event) => {
  const config = useRuntimeConfig(event);

  deleteCookie(event, config.session.cookieName, {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: "lax",
    path: "/",
  });
};
