// A loopback cookie survives the random port used for each launch.
(() => {
  const system = matchMedia("(prefers-color-scheme: dark)");
  let choice = "system";
  try {
    choice =
      document.cookie.match(
        /(?:^|; *)kapital_theme=(light|dark|system)(?:;|$)/,
      )?.[1] || choice;
  } catch {
    /* Storage is optional. */
  }
  const apply = () => {
    document.documentElement.dataset.theme =
      choice === "system" ? (system.matches ? "dark" : "light") : choice;
  };
  apply();
  system.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    const picker = document.getElementById("theme");
    picker.value = choice;
    picker.onchange = () => {
      choice = picker.value;
      apply();
      try {
        document.cookie =
          "kapital_theme=" +
          choice +
          "; Path=/; Max-Age=31536000; SameSite=Strict";
      } catch {
        /* The selection still works in this tab. */
      }
    };
  });
})();
