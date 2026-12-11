"use server";

import { z } from "zod";
import { confirmRequest, startRequest } from "@/server/data-requests";

const In = z.object({
  email: z.string().trim().max(200),
  role: z.enum(["BUYER", "SELLER"]),
  type: z.enum(["EXPORT", "CORRECT", "DELETE"]),
  reason: z.string().max(500).default(""),
});

export async function begin(input: unknown): Promise<{ id?: string; error?: string }> {
  const p = In.safeParse(input);
  if (!p.success) return { error: "Check the form." };
  return startRequest(p.data);
}

export async function confirm(id: string, code: string): Promise<{ reference?: string; error?: string }> {
  return confirmRequest(String(id).slice(0, 40), String(code).slice(0, 10));
}
