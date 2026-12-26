/** Waiting for payment until money is confirmed; paid only when the whole fee is in. */
export const paymentState = (fee: number, paid: number) => (paid <= 0 ? "waiting" : paid < fee ? "partly" : "paid");
