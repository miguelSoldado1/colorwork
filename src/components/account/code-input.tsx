import { OTPInput, REGEXP_ONLY_DIGITS } from "input-otp";
import type { Ref } from "react";

export const CODE_LENGTH = 6;

interface CodeInputProps {
  onChange: (code: string) => void;
  ref: Ref<HTMLInputElement>;
  value: string;
}

export function CodeInput({ onChange, ref, value }: CodeInputProps) {
  return (
    <OTPInput
      aria-label="6-digit code"
      autoFocus
      maxLength={CODE_LENGTH}
      onChange={onChange}
      pasteTransformer={(pasted) => pasted.replace(/\D/g, "")}
      pattern={REGEXP_ONLY_DIGITS}
      ref={ref}
      render={({ slots }) => (
        <div className="flex gap-1.5">
          {slots.map(({ char, hasFakeCaret, isActive }, index) => (
            <div
              className={`grid aspect-square min-w-0 flex-1 place-items-center rounded-sm border text-2xl text-foreground leading-none transition ${char ? "bg-muted" : "bg-background"} ${isActive ? "border-ring ring-2 ring-ring/25" : "border-input"}`}
              // biome-ignore lint/suspicious/noArrayIndexKey: The boxes never change order.
              key={index}
            >
              {char}
              {hasFakeCaret ? (
                <div className="h-5.5 w-0.5 animate-pulse bg-foreground motion-reduce:animate-none" />
              ) : null}
            </div>
          ))}
        </div>
      )}
      value={value}
    />
  );
}
