import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "portfolio-content-policy",
      apply: "build",
      transformIndexHtml() {
        return [{
          tag: "meta",
          injectTo: "head-prepend",
          attrs: {
            "http-equiv": "Content-Security-Policy",
            content: [
              "default-src 'self'",
              "base-uri 'none'",
              "object-src 'none'",
              "form-action 'none'",
              "connect-src 'self' https://api.emailjs.com",
              "img-src 'self' data:",
              "style-src 'self' 'unsafe-inline'",
            ].join("; "),
          },
        }];
      },
    },
  ],
  build: {
    outDir: "build",
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: "react", test: /node_modules\/(react|react-dom|scheduler)\// }] },
      },
    },
  },
});
