import { cp, mkdir, rm } from "node:fs/promises";

const files = ["index.html", "styles.css", "app.js"];
await rm("dist", { recursive: true, force: true });
await mkdir("dist/data", { recursive: true });

for (const file of files) {
  await cp(file, "dist/" + file);
}

await cp("data/records.json", "dist/data/records.json");
await cp("data/example-import.csv", "dist/data/example-import.csv");
console.log("VERZU CHECKER build completed: dist/");
