import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

export function getAllowedAdminEmails(): string[] {
  const defaults = [
    "moviesclip808@gmail.com",
    "admin@admin.com",
    "sampat0529@gmail.com",
    "sampathwork888@gmail.com",
  ];
  const envList = process.env.NEXT_PUBLIC_ADMIN_EMAILS || process.env.VITE_ADMIN_EMAILS || "";
  if (envList) {
    for (const entry of envList.split(",")) {
      const clean = entry.trim().toLowerCase();
      if (clean) defaults.push(clean);
    }
  }
  return defaults.map((e) => e.toLowerCase());
}

function getFirebaseApiKey(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, "utf8"));
    return raw?.apiKey || null;
  } catch {
    return null;
  }
}

export async function verifyAdminRequest(request: NextRequest): Promise<boolean> {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return false;

  const allowedEmails = getAllowedAdminEmails();

  // 1. Verify Firebase ID Token via Identity Toolkit REST API
  const firebaseApiKey = getFirebaseApiKey();
  if (firebaseApiKey) {
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken: token }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const userRecord = data?.users?.[0];
        const email = userRecord?.email?.toLowerCase();
        if (email && allowedEmails.includes(email)) {
          return true;
        }
      }
    } catch {
      // Try Supabase auth below
    }
  }

  // 2. Verify Supabase JWT if configured (or default project)
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    "https://haeospomrrhjhkyxyfpq.supabase.co";
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhhZW9zcG9tcnJoamhreXh5ZnBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI3Mjg5MDgsImV4cCI6MjA5ODMwNDkwOH0.h_RbTvPwJNHQSXtF10gepz_rilykisKPdHgqnrzb2aU";

  if (supabaseUrl && supabaseKey) {
    try {
      const sb = createClient(supabaseUrl, supabaseKey);
      const { data, error } = await sb.auth.getUser(token);
      if (!error && data?.user) {
        const u = data.user;
        const email = u.email?.toLowerCase();
        if (
          u.app_metadata?.role === "admin" ||
          u.app_metadata?.is_admin === true ||
          u.user_metadata?.role === "admin" ||
          (email && allowedEmails.includes(email))
        ) {
          return true;
        }
      }
    } catch {
      // ignore
    }
  }

  return false;
}
