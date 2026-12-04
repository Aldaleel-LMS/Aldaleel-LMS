import "server-only";

/**
 * Payment providers. Today only manual methods exist (bank transfer reported by
 * the trainee and confirmed by staff, or cash recorded by staff). An online
 * gateway plugs in here later by implementing `PaymentProvider` and returning a
 * redirect from `start`; its webhook then marks the payment approved.
 */
export type PaymentMethod = "bank_transfer" | "cash" | "online";

export type StartResult =
  { kind: "manual"; instructions: "bank_transfer" | "cash" } | { kind: "redirect"; url: string };

export interface PaymentProvider {
  readonly id: string;
  readonly methods: readonly PaymentMethod[];
  /** Whether the provider is configured and can be offered to trainees. */
  isEnabled(): boolean;
  start(input: { enrollmentId: string; amountLyd: number; method: PaymentMethod }): Promise<StartResult>;
}

export const manualProvider: PaymentProvider = {
  id: "manual",
  methods: ["bank_transfer", "cash"],
  isEnabled: () => true,
  async start({ method }) {
    return { kind: "manual", instructions: method === "cash" ? "cash" : "bank_transfer" };
  },
};

const providers: PaymentProvider[] = [manualProvider];

export function enabledProviders(): PaymentProvider[] {
  return providers.filter((p) => p.isEnabled());
}

export function providerFor(method: PaymentMethod): PaymentProvider | undefined {
  return enabledProviders().find((p) => p.methods.includes(method));
}
