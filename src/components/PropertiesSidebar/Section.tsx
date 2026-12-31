import React, { useId } from "react";

/** A labelled part of a properties panel; thin lines separate them. */
export const Section: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="grid gap-2 border-t px-4 pb-4 pt-3 first:border-t-0 first:pt-0"
    >
      <h3
        id={id}
        className="text-xs font-medium leading-4 text-muted-foreground touch:text-[0.8125rem]"
      >
        {label}
      </h3>
      {children}
    </section>
  );
};

/** Two fields side by side. */
export const FieldPair: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <div className="grid grid-cols-2 gap-2">{children}</div>;

/** A short explanation under a field. */
export const Hint: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-xs text-muted-foreground">{children}</p>
);
