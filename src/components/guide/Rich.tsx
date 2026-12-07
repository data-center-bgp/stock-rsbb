import { Fragment } from "react";

/** Text with <b>bold</b> only: rendered as elements, never as raw HTML. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(<b>.*?<\/b>)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("<b>") ? (
          <strong key={i} className="font-semibold text-foreground">
            {p.slice(3, -4)}
          </strong>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}
