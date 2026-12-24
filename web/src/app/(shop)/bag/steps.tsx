const step =
  "min-h-11 rounded-full px-4 font-semibold transition not-disabled:hover:bg-ink/9 active:scale-97 aria-[current=step]:bg-fill";

type Props = {
  now: "bag" | "pay" | "parcels";
  onBag?: () => void;
  onPay?: () => void;
};

/** Where the customer is on the way from the bag to the parcels. */
export function Steps({ now, onBag, onPay }: Props) {
  const steps = [
    { id: "bag", name: "Bag", go: onBag },
    { id: "pay", name: "Payment and address", go: onPay },
    { id: "parcels", name: "Parcels", go: undefined },
  ];
  return (
    <nav aria-label="Checkout steps" className="-ml-4 flex flex-wrap gap-x-2">
      {steps.map(({ id, name, go }) => (
        <button
          key={id}
          type="button"
          disabled={!go && id !== now}
          aria-current={id === now ? "step" : undefined}
          onClick={go}
          className={step}
        >
          {name}
        </button>
      ))}
    </nav>
  );
}
