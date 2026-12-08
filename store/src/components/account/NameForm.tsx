"use client";

import { useActionState } from "react";
import { updateNameAction, type NameState } from "@/app/actions/account";

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<NameState, FormData>(updateNameAction, {});
  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="block flex-1">
        <span className="label">Name shown on your reviews</span>
        <input name="display_name" defaultValue={name} maxLength={60} className="field mt-2" />
      </label>
      <button type="submit" disabled={pending} className="btn btn-ghost">
        {pending ? "Saving…" : "Save"}
      </button>
      <span className="sr-only" role="status">
        {state.ok ? "Saved" : ""}
      </span>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : state.ok ? (
        <p className="text-sm text-success">Saved.</p>
      ) : null}
    </form>
  );
}
