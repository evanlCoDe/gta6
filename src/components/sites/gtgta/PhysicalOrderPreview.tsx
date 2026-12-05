import { PackageCheck, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import styles from "./PreorderPreview.module.css";

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const fields = [
  { label: "First Name", columns: 3 },
  { label: "Last Name", columns: 3 },
  { label: "City", columns: 2 },
  { label: "Region / State", columns: 2 },
  { label: "Postal Code", columns: 2 },
  { label: "Street Address", columns: 4 },
  { label: "Apartment", columns: 2, optional: true },
  { label: "Phone", columns: 3, type: "tel" },
  { label: "Email", columns: 3, type: "email" },
];

type Step = { view: "age" | "shipping" } | { view: "complete"; placedAt: Date };

const titles = {
  age: "Verify your age",
  shipping: "Shipping Address",
};

const orderDateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short" });

export function PhysicalOrderPreview() {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>({ view: "age" });
  const [error, setError] = useState("");
  const yearNow = new Date().getFullYear();

  useEffect(() => {
    if (dialog.current?.open) {
      dialog.current.scrollTop = 0;
      heading.current?.focus({ preventScroll: true });
    }
  }, [step]);

  function verifyAge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const year = Number(values.get("year"));
    const month = Number(values.get("month"));
    const day = Number(values.get("day"));
    const birth = new Date(year, month - 1, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 ||
        birth.getDate() !== day || birth > today) {
      setError("Enter a valid date of birth.");
      return;
    }
    const birthdayPassed = month < today.getMonth() + 1 ||
      (month === today.getMonth() + 1 && day <= today.getDate());
    const age = today.getFullYear() - year - Number(!birthdayPassed);
    if (age < 18) {
      setError("You must be 18 or older to continue.");
      return;
    }
    setStep({ view: "shipping" });
  }

  return (
    <>
      <button type="button" className={styles.buy} onClick={() => {
        dialog.current?.showModal();
        heading.current?.focus();
      }}>
        Buy Now <span>$79.99</span>
      </button>
      <dialog
        ref={dialog}
        className={styles.orderDialog}
        aria-labelledby="physical-order-title"
        onCancel={(event) => event.stopPropagation()}
        onClose={(event) => {
          event.stopPropagation();
          setStep({ view: "age" });
          setError("");
          event.currentTarget.querySelector("form")?.reset();
        }}
      >
        <header className={styles.orderHeader}>
          <button type="button" className={styles.close} aria-label="Close order preview"
            onClick={() => dialog.current?.close()}>
            <X size={22} aria-hidden="true" />
          </button>
        </header>
        <div className={styles.orderContent}>
          <h2 id="physical-order-title" ref={heading} tabIndex={-1}>
            {step.view === "complete" ? (
              <>Order Placed On <time dateTime={step.placedAt.toISOString()}>{orderDateTime.format(step.placedAt)}</time></>
            ) : titles[step.view]}
          </h2>
          {step.view === "age" && (
            <form className={styles.orderForm} onSubmit={verifyAge} onChange={() => setError("")}>
              <p>Enter a sample date of birth to test the 18+ age check.</p>
              <div className={styles.dateFields}>
                <label>Month
                  <select name="month" defaultValue="" required>
                    <option value="" disabled>Month</option>
                    {months.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
                  </select>
                </label>
                <label>Day
                  <select name="day" defaultValue="" required>
                    <option value="" disabled>Day</option>
                    {Array.from({ length: 31 }, (_, index) => index + 1)
                      .map((day) => <option key={day}>{day}</option>)}
                  </select>
                </label>
                <label>Year
                  <select name="year" defaultValue="" required>
                    <option value="" disabled>Year</option>
                    {Array.from({ length: 126 }, (_, index) => yearNow - index)
                      .map((year) => <option key={year}>{year}</option>)}
                  </select>
                </label>
              </div>
              {error && <p role="alert" className={styles.orderError}>{error}</p>}
              <button type="submit" className={styles.buy}>OK</button>
            </form>
          )}
          {step.view === "shipping" && (
            <form className={styles.orderForm} autoComplete="off" onSubmit={(event) => {
              event.preventDefault();
              setStep({ view: "complete", placedAt: new Date() });
            }}>
              <p className={styles.orderNotice}>Use fictional shipping and contact details for this preview.</p>
              <div className={styles.addressFields}>
                <label data-columns="6">Country
                  <input value="USA" readOnly />
                </label>
                {fields.map(({ label, columns, optional, type }) => (
                  <label key={label} data-columns={columns}>{label}{optional && " (optional)"}
                    <input type={type ?? "text"} required={!optional} />
                  </label>
                ))}
              </div>
              <button type="submit" className={styles.buy}>Continue</button>
            </form>
          )}
          {step.view === "complete" && (
            <div className={styles.orderForm}>
              <PackageCheck className={styles.shipmentIcon} size={36} aria-hidden="true" />
              <p>Estimated shipping takes 1–7 days, depending on the shipping option selected.</p>
              <button type="button" className={styles.buy} onClick={() => dialog.current?.close()}>Done</button>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
