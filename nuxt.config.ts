// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: ["@nuxt/ui", "@nuxtjs/turnstile"],
  css: ["~/assets/css/main.css"],

  app: {
    head: {
      title: "Lamar",
      htmlAttrs: { lang: "en" },
      meta: [
        {
          name: "description",
          content:
            "Lamar — a security-focused job application tracker with TOTP two-factor authentication.",
        },
      ],
    },
  },

  experimental: {
    // Progressive enhancement: uses the View Transitions API when supported
    viewTransition: true,
  },

  fonts: {
    families: [
      { name: "Geist", provider: "google", weights: [400, 500, 600, 700] },
      { name: "Geist Mono", provider: "google", weights: [400, 500] },
    ],
  },

  runtimeConfig: {
    appUrl: "",
    // Set NUXT_TRUST_PROXY=true when deployed behind Nginx / Cloudflare
    trustProxy: false,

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

    totp: {
      // 32 random bytes, base64 encoded (openssl rand -base64 32)
      encryptionKey: "",
      issuer: "Lamar",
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
