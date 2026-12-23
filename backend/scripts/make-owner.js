// Create or reset an account:  node --env-file=.env scripts/make-owner.js owner@example.org  (password read from ADMIN_PASSWORD)
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connect } from "../lib/db.js";
import { User } from "../models/index.js";
const email = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? "").toLowerCase().trim(), pw = process.env.ADMIN_PASSWORD;
if (!email || !pw) throw new Error("Give an email (argument or ADMIN_EMAIL) and set ADMIN_PASSWORD.");
await connect();
await User.findOneAndUpdate({ email }, { email, name: "Owner", role: "OWNER", active: true, passwordHash: await bcrypt.hash(pw, 12) }, { upsert: true });
console.log("owner ready:", email);
await mongoose.disconnect();
