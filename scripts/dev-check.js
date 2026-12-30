#!/usr/bin/env node

/**
 * Checks to run before development
 * Checks that the required JSON files exist and generates them if needed
 * Uses the same date logic as build.js (Europe/Paris)
 */

import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { todayParisYMD, addDaysYMD } from "./lib/dates.js";

const dataDir = path.join("public", "data");

// Check the required JSON files
async function checkDataFiles() {
  console.log(" Checking the data files...");

  try {
    // Create the data folder if it does not exist
    await fs.mkdir(dataDir, { recursive: true });

    // List the existing JSON files
    const files = await fs.readdir(dataDir);
    const jsonFiles = files
      .filter((f) => f.startsWith("progs_") && f.endsWith(".json"))
      .map((f) => f.replace("progs_", "").replace(".json", ""))
      .sort();

    console.log(` JSON files found: ${jsonFiles.length}`);

    // Same logic as build.js: today + 7 days
    const start = todayParisYMD();
    console.log(` Start date (Europe/Paris): ${start}`);
    
    const neededDays = [];
    let currentYmd = start;
    
    // Generate 8 days (today + the next 7 days)
    for (let i = 0; i < 8; i++) {
      if (!jsonFiles.includes(currentYmd)) {
        neededDays.push(currentYmd);
      }
      currentYmd = addDaysYMD(currentYmd, 1);
    }

    if (neededDays.length > 0) {
      console.log(` Missing files: ${neededDays.join(", ")}`);
      console.log(" Generating the missing data...");

      // Run the build pipeline for the missing days
      await new Promise((resolve, reject) => {
        const buildProcess = spawn(
          "node",
          ["scripts/build.js", ...neededDays],
          {
            stdio: "inherit",
            cwd: process.cwd(),
          }
        );

        buildProcess.on("close", (code) => {
          if (code === 0) {
            console.log(" Data generated!");
            resolve();
          } else {
            console.error(" Data generation failed");
            reject(new Error(`Build failed with code ${code}`));
          }
        });
      });
    } else {
      console.log(" All data files are there");
    }
  } catch (error) {
    console.error(" Check failed:", error.message);
    process.exit(1);
  }
}

// Check the configuration files
async function checkConfigFiles() {
  console.log(" Checking the configuration files...");

  const configFiles = [
    "public/config/userSettings.json",
    "public/config/icsSources.json",
  ];

  for (const file of configFiles) {
    try {
      await fs.access(file);
      console.log(` ${file} found`);
    } catch {
      console.log(` ${file} missing`);
      // The config files should be copied by the build
    }
  }
}

// Main run
async function main() {
  console.log(" === Pre-development check ===\n");

  await checkConfigFiles();
  console.log();
  await checkDataFiles();

  console.log("\n Checks done - Ready for development!");
}

main().catch(console.error);
