export const useRateLimitCountdown = (storageKey: string) => {
  const expiresAt = ref(0);
  const remainingSeconds = ref(0);

  let intervalId: ReturnType<typeof setInterval> | null = null;

  const isRateLimited = computed(() => {
    return remainingSeconds.value > 0;
  });

  const formattedTime = computed(() => {
    const minutes = Math.floor(remainingSeconds.value / 60);
    const seconds = remainingSeconds.value % 60;

    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  });

  const stopCountdown = () => {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };

  const updateCountdown = () => {
    remainingSeconds.value = Math.max(
      0,
      Math.ceil((expiresAt.value - Date.now()) / 1000),
    );

    if (remainingSeconds.value === 0) {
      stopCountdown();
      expiresAt.value = 0;

      if (import.meta.client) {
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // Storage may be unavailable
        }
      }
    }
  };

  const startCountdown = (seconds: number) => {
    if (!import.meta.client) return;
    if (!Number.isFinite(seconds) || seconds <= 0) return;

    stopCountdown();

    expiresAt.value = Date.now() + seconds * 1000;

    try {
      localStorage.setItem(storageKey, String(expiresAt.value));
    } catch {
      // Countdown still works without persistence
    }

    updateCountdown();

    if (remainingSeconds.value > 0) {
      intervalId = setInterval(updateCountdown, 1000);
    }
  };

  const restoreCountdown = () => {
    if (!import.meta.client) return;

    let storedValue: string | null;

    try {
      storedValue = localStorage.getItem(storageKey);
    } catch {
      return;
    }

    if (!storedValue) return;

    const storedExpiresAt = Number(storedValue);

    if (!Number.isFinite(storedExpiresAt)) return;

    stopCountdown();

    expiresAt.value = storedExpiresAt;

    updateCountdown();

    if (remainingSeconds.value > 0) {
      intervalId = setInterval(updateCountdown, 1000);
    }
  };

  onMounted(restoreCountdown);
  onUnmounted(stopCountdown);

  return {
    remainingSeconds,
    isRateLimited,
    formattedTime,
    startCountdown,
  };
};
