// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: ["@nuxt/ui", "@nuxtjs/turnstile"],
  css: ["~/assets/css/main.css"],
  runtimeConfig: {
    appUrl: "",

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

    session: {
      cookieName: "lamar_session",
      maxAge: 7 * 24 * 60 * 60,
    },

    smtp: {
      host: "",
      port: 1025,
      secure: false,
      requireTls: false,
      user: "",
      password: "",
      from: "",
    },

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
