"use client";

import { useActionState } from "react";

import { adminLogin, type AdminLoginState } from "@/actions/admin/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

export function AdminLoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AdminLoginState, FormData>(adminLogin, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.message && (
        <p role="alert" className="rounded-sm bg-[#fbeceb] px-3.5 py-2.5 text-sm text-danger">
          {state.message}
        </p>
      )}
      <Input label="Email" name="email" type="email" autoComplete="username" required defaultValue={state.email} autoFocus />
      <Input label="Password" name="password" type="password" autoComplete="current-password" required />
      <Button type="submit" full disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
