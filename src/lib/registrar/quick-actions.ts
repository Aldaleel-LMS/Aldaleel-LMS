/** The officer's daily tasks, as one row of buttons at the top of the registration overview. */
export const REGISTRAR_QUICK_ACTIONS = [
  { key: "reviewRequests", href: "/admin/registration/requests" },
  { key: "newTrainee", href: "/admin/registration/trainees#new-trainee" },
  { key: "recordPayment", href: "/admin/registration/payments" },
] as const;
