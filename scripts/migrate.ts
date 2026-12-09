import { db } from "../src/lib/db";
db();
console.log("Versioned migrations applied. WAL and foreign keys enabled.");
