import mongoose from "mongoose";
import { applyIdTransform } from "../utils/modelTransforms.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, minlength: 2, maxlength: 50, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

applyIdTransform(userSchema);

export const User = mongoose.model("User", userSchema);
