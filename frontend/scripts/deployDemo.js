// Publishes dist-demo/ to the gh-pages branch → https://utkarshdaga.github.io/medicoventry/
// Run via `npm run deploy:demo` (builds first).
import { writeFileSync } from "node:fs";
import ghpages from "gh-pages";

writeFileSync("dist-demo/.nojekyll", ""); // serve files as-is (no Jekyll processing)

ghpages.publish(
  "dist-demo",
  {
    dotfiles: true,
    message: "Deploy web demo",
    user: { name: "Utkarsh Daga", email: "33542771+utkarshdaga@users.noreply.github.com" },
  },
  (err) => {
    if (err) {
      console.error("Deploy failed:", err.message);
      process.exit(1);
    }
    console.log("Deployed to gh-pages → https://utkarshdaga.github.io/medicoventry/");
  }
);
