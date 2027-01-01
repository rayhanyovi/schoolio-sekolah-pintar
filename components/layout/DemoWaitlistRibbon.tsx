"use client";

import { type FormEvent, useId, useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { joinWaitlist } from "@/lib/handlers/waitlist";
import { getErrorMessage } from "@/lib/utils";

/** One line in the top bar of the demo, with a small form behind it. */
export function DemoWaitlistRibbon() {
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const id = useId();

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSending(true);
    setError("");
    try {
      const { status } = await joinWaitlist({
        email,
        source: "dashboard_demo_ribbon",
      });
      setMessage(
        status === "already_joined"
          ? "Email ini sudah terdaftar."
          : "Tercatat. Kabarnya dikirim lewat email.",
      );
    } catch (reason) {
      setError(getErrorMessage(reason, "Belum terkirim. Coba lagi sebentar."));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Popover>
      <PopoverTrigger className="demo">
        Mode demo<span>, minta kabar rilis</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="lp inbox">
        <h2>Versi lengkap menyusul</h2>
        <p>
          Ini sekolah contoh, jadi semuanya aman dicoba. Tinggalkan email untuk
          dikabari saat versi lengkapnya siap.
        </p>
        {message ? (
          <p role="status">
            <b>{message}</b>
          </p>
        ) : (
          <form onSubmit={send}>
            <label htmlFor={id}>Email</label>
            <input
              id={id}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            {error && (
              <p id={`${id}-error`} role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn" disabled={isSending}>
              {isSending ? "Sebentar..." : "Kabari nanti"}
            </button>
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}
