export default defineAppConfig({
  ui: {
    colors: {
      primary: "lime",
      secondary: "sky",
      success: "emerald",
      info: "sky",
      warning: "amber",
      error: "rose",
      neutral: "zinc",
    },
    button: {
      slots: {
        base: "transition-[background-color,color,box-shadow,translate] duration-200 active:translate-y-px",
      },
    },
    card: {
      slots: {
        root: "rounded-xl",
      },
    },
  },
});
