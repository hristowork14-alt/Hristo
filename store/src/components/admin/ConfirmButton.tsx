"use client";

/** A submit button that asks for confirmation first; nothing is sent if you cancel. */
export function ConfirmButton({ message, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { message: string }) {
  return (
    <button
      type="submit"
      {...rest}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
        rest.onClick?.(e);
      }}
    >
      {children}
    </button>
  );
}
