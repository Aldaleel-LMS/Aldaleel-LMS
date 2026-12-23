type Tone = "error" | "success" | "info";

const tones: Record<Tone, string> = {
  error: "border-danger bg-danger-light text-[#7F1717]",
  success: "border-teal bg-teal-light text-[#0E5C32]",
  info: "border-brand-2 bg-brand-light text-brand-deep",
};

export function Alert({ tone = "info", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg border-s-4 px-4 py-3 text-sm ${tones[tone]}`}
    >
      {children}
    </div>
  );
}
