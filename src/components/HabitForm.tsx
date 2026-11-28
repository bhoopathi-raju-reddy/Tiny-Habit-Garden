import { useState, type FormEvent } from "react";
import type { HabitActionResult } from "../hooks/useHabits";

type HabitFormProps = {
  onAdd: (name: string) => HabitActionResult;
};

export default function HabitForm({ onAdd }: HabitFormProps) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = onAdd(name);

    if (result.error) {
      setError(result.error);
      setNotice("");
      return;
    }

    setName("");
    setError("");
    setNotice(result.warning ?? "A new little habit has been planted.");
  }

  return (
    <form className="habit-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="habit-name">What tiny habit would you like to grow?</label>
      <div className="habit-form-row">
        <input
          id="habit-name"
          name="habitName"
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError("");
            setNotice("");
          }}
          placeholder="e.g. Read for 10 minutes"
          aria-describedby={error ? "habit-name-error" : undefined}
        />
        <button className="button button-primary" type="submit">
          <span aria-hidden="true">＋</span> Add habit
        </button>
      </div>
      {error && (
        <p className="form-message form-message-error" id="habit-name-error" role="alert">
          {error}
        </p>
      )}
      {!error && notice && (
        <p className="form-message" role="status">
          {notice}
        </p>
      )}
    </form>
  );
}
