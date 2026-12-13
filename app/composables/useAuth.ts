import type { AuthUser, CurrentUserResponse } from "#shared/types/auth";
import type { FetchError } from "ofetch";

export const useAuth = () => {
  const user = useState<AuthUser | null>("auth:user", () => null);

  const isInitialized = useState<boolean>("auth:initialized", () => false);

  const isLoggingOut = useState<boolean>("auth:logging-out", () => false);

  const isAuthenticated = computed(() => user.value !== null);

  const requestFetch = useRequestFetch();

  const fetchUser = async () => {
    try {
      const response = await requestFetch<CurrentUserResponse>("/api/auth/me");

      user.value = response.user;
      isInitialized.value = true;

      return user.value;
    } catch (error) {
      const fetchError = error as FetchError;

      user.value = null;

      if (fetchError.statusCode === 401) {
        isInitialized.value = true;

        return null;
      }

      isInitialized.value = false;

      throw error;
    }
  };

  const logout = async () => {
    if (isLoggingOut.value) return;

    isLoggingOut.value = true;

    try {
      await $fetch("/api/auth/logout", {
        method: "POST",
      });

      user.value = null;
      isInitialized.value = true;

      await navigateTo("/", {
        replace: true,
      });
    } finally {
      isLoggingOut.value = false;
    }
  };

  return {
    user,
    isInitialized,
    isAuthenticated,
    isLoggingOut,
    fetchUser,
    logout,
  };
};
