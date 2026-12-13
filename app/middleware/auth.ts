export default defineNuxtRouteMiddleware(async () => {
  const { fetchUser } = useAuth();

  const user = await fetchUser();

  if (!user) {
    return navigateTo("/");
  }

  if (!user.twoFactorEnabled) {
    return navigateTo("/2fa/setup");
  }
});
