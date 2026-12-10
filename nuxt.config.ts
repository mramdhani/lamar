// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: ["@nuxt/ui", "@nuxtjs/turnstile"],
  css: ["~/assets/css/main.css"],
  runtimeConfig: {
    // MariaDB Configuration
    dbHost: "",
    dbPort: 3307,
    dbUser: "",
    dbPassword: "",
    dbName: "",

    // Redis Configuration
    redisHost: "",
    redisPort: 6379,
    redisPassword: "",

    turnstile: {
      secretKey: "",
      expectedHostname: "",
    },

    public: {
      turnstile: {
        siteKey: "",
      },
    },
  },
});
