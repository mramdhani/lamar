export type AuthFlow = "signin" | "signup";

declare module "#app" {
  interface PageMeta {
    /** Which security pipeline the auth layout should illustrate */
    authFlow?: AuthFlow;
    /** Zero-based index of the active pipeline step */
    authStep?: number;
  }
}

export {};
