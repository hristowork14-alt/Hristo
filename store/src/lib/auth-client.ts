"use client";
import { createAuthClient } from "@neon/auth/next";

/** Browser-side auth helper (used for "Continue with Google"). */
export const authClient = createAuthClient();
