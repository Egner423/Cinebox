"use client";

/** Botão de envio que pede confirmação antes (ex.: excluir). */
export function ConfirmButton({
  message,
  className,
  name,
  value,
  children,
}: {
  message: string;
  className?: string;
  name?: string;
  value?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      name={name}
      value={value}
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
