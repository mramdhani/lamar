export default defineNuxtRouteMiddleware(async () => {
  const { fetchUser } = useAuth();

  const user = await fetchUser();

  if (user) {
    return navigateTo(user.twoFactorEnabled ? "/dashboard" : "/2fa/setup");
  }
});
