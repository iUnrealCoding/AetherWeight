import {execFileSync} from "node:child_process";
import {openSync, readSync, closeSync} from "node:fs";

const tracked = execFileSync("git", ["ls-files", "-z"], {encoding: "utf8"})
  .split("\0")
  .filter(Boolean);

const sensitivePath = /(^|\/)(apple_health_export|health_exports?|personal-data|private-data)(\/|$)|(^|\/)(export(_cda)?|apple_health_export|health[-_]export)\.(xml|zip)$|\.(gpx|fit|tcx|healthdata)$/i;
const suspiciousCsvName = /(^|\/)(weight-history|body-mass|measurements-private|health-export)[^/]*\.csv$/i;
const signatureChecks = [
  /<!DOCTYPE\s+HealthData\b/i,
  /<HealthData\b/i,
  /<gpx\b/i,
  /HKQuantityTypeIdentifierBodyMass/i
];

let blocked = false;
for (const path of tracked) {
  if (sensitivePath.test(path) || suspiciousCsvName.test(path)) {
    blocked = true;
    continue;
  }

  // Inspect only a small prefix of ordinary-sized candidate files. Never print
  // file contents or names to CI logs; this is a privacy guard, not a data dump.
  if (!/\.(xml|json|csv|txt)$/i.test(path)) continue;
  let fd;
  try {
    fd = openSync(path, "r");
    const buffer = Buffer.alloc(256 * 1024);
    const bytes = readSync(fd, buffer, 0, buffer.length, 0);
    const prefix = buffer.subarray(0, bytes).toString("utf8");
    if (signatureChecks.some((pattern) => pattern.test(prefix))) blocked = true;
    if (/\.csv$/i.test(path)) {
      const header = prefix.split(/\r?\n/, 1)[0] ?? "";
      if (/\b(date|timestamp)\b/i.test(header) && /\b(weight|body.?mass)\b/i.test(header)) {
        // CSV fixtures should be synthetic and explicitly named as fixtures.
        if (!/(^|\/)(fixtures?|__fixtures__|testdata)(\/|$)/i.test(path)) blocked = true;
      }
    }
  } catch {
    // A file that cannot be inspected is not assumed to contain personal data.
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

if (blocked) {
  console.error("Privacy check failed: a tracked file looks like a personal health or activity export. Keep real exports outside the repository and use synthetic fixtures for tests.");
  process.exitCode = 1;
} else {
  console.log("Privacy check passed: no tracked personal health or activity exports detected.");
}
