"use client";
import { useState } from "react";
import { toast } from "react-hot-toast";
import { displayLabel } from "@/lib/display";
export function useAction() {
  const [pending, setPending] = useState(0);
  const [error, setError] = useState("");
  async function run(action: () => Promise<void>, message?: string) {
    setPending((count) => count + 1);
    setError("");
    try {
      await action();
      if (message) toast.success(message);
    } catch (e) {
      const text = e instanceof Error ? e.message : "Request failed";
      setError(text);
      toast.error(text);
    } finally {
      setPending((count) => count - 1);
    }
  }
  return { busy: pending > 0, error, run };
}
export function Status({ children }: { children: string }) {
  return (
    <span className={`status status-${children.toLowerCase()}`}>
      {displayLabel(children)}
    </span>
  );
}
export function Empty({ text }: { text: string }) {
  return <div className="empty-state">{text}</div>;
}
