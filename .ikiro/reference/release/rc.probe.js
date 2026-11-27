import { belt } from "@vivalence/typology";
for (const version of ["2026.11.4", "2026.11.4-rc.1", "v2026.11.4"]) {
  try {
    console.log(version, JSON.stringify(belt.release.parse(version)));
  } catch (error) {
    console.log(version, "throws:", error.message);
  }
}
