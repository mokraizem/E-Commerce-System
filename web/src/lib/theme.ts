/** Where the browser keeps a theme the visitor picked. */
export const THEME_KEY = "theme";

/** Goes in the head as text. Storage can be blocked, then the system's theme is used. */
export const restoreTheme = `try{const t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`;
